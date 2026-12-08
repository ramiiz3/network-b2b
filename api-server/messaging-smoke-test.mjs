import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApiServer } from './server.mjs';

const tempDir = mkdtempSync(join(tmpdir(), 'network-messaging-v29-'));
const app = createApiServer({ databasePath: join(tempDir, 'test.sqlite'), host: '127.0.0.1', port: 0 });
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
  assert.equal(response.status, expected, `${method} ${path}: ${JSON.stringify(payload)}`);
  return payload.data ?? payload.error;
}

test('V2.9 shared messaging: accepted connections, shared threads, read state and privacy', async (t) => {
  const address = await app.listen();
  baseUrl = `http://127.0.0.1:${address.port}`;
  t.after(async () => {
    await app.close();
    rmSync(tempDir, { recursive: true, force: true });
  });

  const a = await api('/v1/auth/register', { method: 'POST', expected: 201, body: {
    name: 'Avery Buyer', email: 'avery-message@example.test', password: 'CorrectHorse1!',
    headline: 'Procurement Director', company: 'Northstar', location: 'Dubai, UAE', industry: 'Manufacturing',
  } });
  const b = await api('/v1/auth/register', { method: 'POST', expected: 201, body: {
    name: 'Jordan Supplier', email: 'jordan-message@example.test', password: 'AnotherStrong1!',
    headline: 'Commercial Director', company: 'Precision Components', location: 'Pune, India', industry: 'Manufacturing',
  } });
  const c = await api('/v1/auth/register', { method: 'POST', expected: 201, body: {
    name: 'Taylor Other', email: 'taylor-message@example.test', password: 'ThirdStrong1!',
    headline: 'Investor', company: 'Northstar Capital', location: 'Singapore', industry: 'Finance',
  } });

  await api('/v1/conversations', { method: 'POST', token: a.accessToken, expected: 403, body: { memberId: b.user.id } });
  const invitation = await api('/v1/connection-requests', { method: 'POST', token: a.accessToken, expected: 201, body: { memberId: b.user.id, message: 'Let us discuss a supply requirement.' } });
  await api(`/v1/connection-requests/${invitation.id}/accept`, { method: 'POST', token: b.accessToken });

  const opened = await api('/v1/conversations', { method: 'POST', token: a.accessToken, expected: 201, body: { memberId: b.user.id } });
  const conversationId = opened.conversation.id;
  assert.equal(opened.conversation.otherMember.id, b.user.id);
  const sameConversation = await api('/v1/conversations', { method: 'POST', token: b.accessToken, expected: 201, body: { memberId: a.user.id } });
  assert.equal(sameConversation.conversation.id, conversationId, 'A direct pair must reuse one conversation.');

  const sent = await api(`/v1/conversations/${conversationId}/messages`, { method: 'POST', token: a.accessToken, expected: 201, body: { body: 'Hello Jordan, please share your unit price and lead time.' } });
  assert.equal(sent.message.senderUserId, a.user.id);
  assert.equal(sent.message.body.includes('unit price'), true);

  const bInbox = await api('/v1/conversations', { token: b.accessToken });
  assert.equal(bInbox.count, 1);
  assert.equal(bInbox.conversations[0].unreadCount, 1);
  assert.equal(bInbox.conversations[0].lastMessage.body, sent.message.body);

  const thread = await api(`/v1/conversations/${conversationId}/messages`, { token: b.accessToken });
  assert.equal(thread.messages.length, 1);
  assert.equal(thread.messages[0].id, sent.message.id);

  const read = await api(`/v1/conversations/${conversationId}/read`, { method: 'POST', token: b.accessToken });
  assert.equal(read.conversationId, conversationId);
  const readInbox = await api('/v1/conversations', { token: b.accessToken });
  assert.equal(readInbox.conversations[0].unreadCount, 0);

  await api(`/v1/conversations/${conversationId}/messages`, { method: 'POST', token: b.accessToken, expected: 201, body: { body: 'We can supply 5,000 units within four weeks.' } });
  const aInbox = await api('/v1/conversations', { token: a.accessToken });
  assert.equal(aInbox.conversations[0].unreadCount, 1);

  await api(`/v1/conversations/${conversationId}/messages`, { token: c.accessToken, expected: 404 });
  await api('/v1/conversations', { method: 'POST', token: c.accessToken, expected: 403, body: { memberId: a.user.id } });
  await api(`/v1/conversations/${conversationId}/messages`, { method: 'POST', token: a.accessToken, expected: 422, body: { body: '   ' } });
  await api(`/v1/conversations/${conversationId}/messages`, { method: 'POST', token: a.accessToken, expected: 422, body: { body: 'x'.repeat(5001) } });

  await api(`/v1/members/${a.user.id}/block`, { method: 'POST', token: b.accessToken });
  await api(`/v1/conversations/${conversationId}/messages`, { token: a.accessToken, expected: 403 });
  const blockedInbox = await api('/v1/conversations', { token: a.accessToken });
  assert.equal(blockedInbox.count, 0);
});
