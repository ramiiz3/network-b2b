import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApiServer } from './server.mjs';

const tempDir = mkdtempSync(join(tmpdir(), 'network-api-v24-'));
const app = createApiServer({ databasePath: join(tempDir, 'test.sqlite'), host: '127.0.0.1', port: 0 });
let baseUrl = '';
let tokenA = '';
let tokenB = '';
let userA = '';
let userB = '';
let requestId = '';

async function api(path, { method = 'GET', body, token, expected = 200 } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const payload = await response.json();
  assert.equal(response.status, expected, JSON.stringify(payload));
  return payload.data ?? payload.error;
}

test('V2.4 shared API: accounts, discovery, server-owned connections and privacy', async (t) => {
  const address = await app.listen();
  baseUrl = `http://127.0.0.1:${address.port}`;
  t.after(async () => {
    await app.close();
    rmSync(tempDir, { recursive: true, force: true });
  });

  const health = await api('/health/ready');
  assert.equal(health.status, 'ready');
  assert.equal(health.database, 'sqlite-local');

  const fallbackPortOrigin = await fetch(`${baseUrl}/health/ready`, { headers: { Origin: 'http://localhost:5184' } });
  assert.equal(fallbackPortOrigin.status, 200, 'Fallback frontend ports must be allowed by local development CORS.');
  assert.equal(fallbackPortOrigin.headers.get('access-control-allow-origin'), 'http://localhost:5184');
  const untrustedOrigin = await fetch(`${baseUrl}/health/ready`, { headers: { Origin: 'https://untrusted.example' } });
  assert.equal(untrustedOrigin.status, 403, 'Unlisted origins must remain blocked.');

  const accountA = await api('/v1/auth/register', { method: 'POST', body: { name: 'Avery Stone', email: 'avery@example.test', password: 'CorrectHorse1!', headline: 'Founder', company: 'Northstar', location: 'Dubai, UAE', industry: 'Technology' }, expected: 201 });
  tokenA = accountA.accessToken; userA = accountA.user.id;
  assert.equal(accountA.profile.name, 'Avery Stone');
  assert.ok(tokenA.length >= 32);

  const accountB = await api('/v1/auth/register', { method: 'POST', body: { name: 'Jordan Lee', email: 'jordan@example.test', password: 'AnotherStrong1!', headline: 'Product Director', company: 'Cloudline', location: 'Singapore', industry: 'Technology' }, expected: 201 });
  tokenB = accountB.accessToken; userB = accountB.user.id;

  const duplicate = await api('/v1/auth/register', { method: 'POST', body: { name: 'Avery Duplicate', email: 'AVERY@example.test', password: 'CorrectHorse1!' }, expected: 409 });
  assert.equal(duplicate.code, 'EMAIL_EXISTS');

  const me = await api('/v1/auth/me', { token: tokenA });
  assert.equal(me.user.id, userA);
  const directory = await api('/v1/members?q=Cloudline', { token: tokenA });
  assert.equal(directory.members.length, 1);
  assert.equal(directory.members[0].id, userB);
  assert.equal('email' in directory.members[0], false, 'Directory must not expose member email addresses');
  const publicSearchA = await api('/v1/search?q=Avery');
  assert.equal(publicSearchA.provider, 'shared-api');
  assert.equal(publicSearchA.counts.people, 1, 'Global search should find public profiles without a separate Shared Network screen');
  assert.equal(publicSearchA.people[0].id, userA, 'The shared directory should return the matching public profile');
  assert.equal('email' in publicSearchA.people[0], false, 'Global search must not expose member email addresses');
  const ownSearch = await api('/v1/search?q=Avery', { token: tokenA });
  assert.equal(ownSearch.people[0].id, userA, 'An authenticated member can find their own profile');

  const invalidAuth = await api('/v1/auth/me', { token: 'invalid-token-which-is-long-enough-for-format', expected: 401 });
  assert.equal(invalidAuth.code, 'SESSION_EXPIRED');

  const sent = await api('/v1/connection-requests', { method: 'POST', token: tokenA, body: { memberId: userB, message: 'Would love to connect.' }, expected: 201 });
  requestId = sent.id;
  const received = await api('/v1/connection-requests', { token: tokenB });
  assert.equal(received.received.length, 1);
  assert.equal(received.received[0].id, requestId);

  const accepted = await api(`/v1/connection-requests/${requestId}/accept`, { method: 'POST', token: tokenB });
  assert.equal(accepted.status, 'accepted');
  const aConnections = await api('/v1/connections', { token: tokenA });
  const bConnections = await api('/v1/connections', { token: tokenB });
  assert.equal(aConnections.count, 1);
  assert.equal(bConnections.count, 1);

  const updated = await api('/v1/members/me', { method: 'PATCH', token: tokenB, body: { visibility: 'connections', showInDiscovery: true } });
  assert.equal(updated.visibility, 'connections');
  const third = await api('/v1/auth/register', { method: 'POST', body: { name: 'Taylor Morgan', email: 'taylor@example.test', password: 'ThirdStrong1!' }, expected: 201 });
  const hidden = await api('/v1/members?q=Jordan', { token: third.accessToken });
  assert.equal(hidden.count, 0, 'Connections-only profiles should not appear to non-connections');
  const hiddenFromPublicSearch = await api('/v1/search?q=Jordan');
  assert.equal(hiddenFromPublicSearch.counts.people, 0, 'Global search must not leak connections-only profiles to signed-out visitors');
  const hiddenFromOtherAccount = await api('/v1/search?q=Jordan', { token: third.accessToken });
  assert.equal(hiddenFromOtherAccount.counts.people, 0, 'Global search must enforce connections-only visibility for signed-in non-connections');
  const visibleToConnection = await api('/v1/members?q=Jordan', { token: tokenA });
  assert.equal(visibleToConnection.count, 1, 'Accepted connections can discover a connections-only profile');
  const visibleInGlobalSearch = await api('/v1/search?q=Jordan', { token: tokenA });
  assert.equal(visibleInGlobalSearch.counts.people, 1, 'Accepted connections can find connections-only profiles through global search');

  await api(`/v1/members/${userB}/block`, { method: 'POST', token: tokenA });
  const hiddenAfterBlock = await api('/v1/members?q=Jordan', { token: tokenA });
  assert.equal(hiddenAfterBlock.count, 0, 'Blocked users must be hidden from discovery');

  await api('/v1/auth/logout', { method: 'POST', token: tokenA });
  await api('/v1/auth/me', { token: tokenA, expected: 401 });
});
