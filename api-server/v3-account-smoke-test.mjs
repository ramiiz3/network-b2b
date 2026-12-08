import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApiServer } from './server.mjs';

const tempDir = mkdtempSync(join(tmpdir(), 'network-v30-account-'));
const app = createApiServer({ databasePath: join(tempDir, 'network.sqlite'), host: '127.0.0.1', port: 0 });
let baseUrl = '';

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

test('V3.0: one registration creates the account and searchable profile automatically', async (t) => {
  const address = await app.listen();
  baseUrl = `http://127.0.0.1:${address.port}`;
  t.after(async () => {
    await app.close();
    rmSync(tempDir, { recursive: true, force: true });
  });

  const health = await api('/health/ready');
  assert.equal(health.version, '3.1.0');
  assert.equal(health.database, 'sqlite-local');
  assert.equal(health.singleInstance, true);

  // One registration operation creates both records and returns a usable session.
  const member = await api('/v1/auth/register', {
    method: 'POST', expected: 201,
    body: {
      name: 'Ramiiz Raza', email: 'ramiiz@example.test', password: 'NETWORKStrongPass1!',
      headline: 'Founder', company: 'NETWORK', location: 'Kishanganj, India', industry: 'Technology',
    },
  });
  assert.ok(member.user.id);
  assert.ok(member.accessToken.length >= 32);
  assert.equal(member.profile.name, 'Ramiiz Raza');
  assert.equal(member.profile.visibility, 'public');
  assert.equal(member.profile.showInDiscovery, true);

  const immediateSearch = await api('/v1/search?q=Ramiiz');
  assert.equal(immediateSearch.counts.people, 1);
  assert.equal(immediateSearch.people[0].id, member.user.id);

  // A second device/browser can sign in to the same identity and sees the same profile.
  const secondSession = await api('/v1/auth/login', {
    method: 'POST', expected: 200,
    body: { email: 'ramiiz@example.test', password: 'NETWORKStrongPass1!' },
  });
  assert.equal(secondSession.user.id, member.user.id);
  const identity = await api('/v1/auth/me', { token: secondSession.accessToken });
  assert.equal(identity.profile.name, 'Ramiiz Raza');

  // Profile edits are reflected in the global directory automatically through the shared record.
  await api('/v1/members/me', {
    method: 'PATCH', token: secondSession.accessToken,
    body: {
      name: 'Ramiiz Raza', headline: 'Founder & Product Lead', company: 'NETWORK B2B',
      location: 'India', industry: 'Technology', about: 'Building a global B2B business network.',
      website: 'https://example.test', visibility: 'public', showInDiscovery: true,
    },
  });
  const editedSearch = await api('/v1/search?q=NETWORK%20B2B');
  assert.equal(editedSearch.counts.people, 1);
  assert.match(editedSearch.people[0].about, /global B2B/i);

  // A private/non-discoverable profile is excluded from public search.
  await api('/v1/members/me', {
    method: 'PATCH', token: secondSession.accessToken,
    body: { visibility: 'connections', showInDiscovery: false },
  });
  const hiddenSearch = await api('/v1/search?q=Ramiiz');
  assert.equal(hiddenSearch.counts.people, 0);

  // The same email cannot create a second account.
  const duplicate = await api('/v1/auth/register', {
    method: 'POST', expected: 409,
    body: { name: 'Duplicate', email: 'RAMIIZ@example.test', password: 'NETWORKStrongPass1!' },
  });
  assert.equal(duplicate.code, 'EMAIL_EXISTS');
});
