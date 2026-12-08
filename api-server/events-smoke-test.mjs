import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApiServer } from './server.mjs';

const tempDir = mkdtempSync(join(tmpdir(), 'network-events-v28-'));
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

test('V2.8 shared event creation, ticket inventory, registrations and organiser attendee records', async (t) => {
  const address = await app.listen();
  baseUrl = `http://127.0.0.1:${address.port}`;
  t.after(async () => { await app.close(); rmSync(tempDir, { recursive: true, force: true }); });

  const organiser = await api('/v1/auth/register', { method: 'POST', expected: 201, body: {
    name: 'Event Organiser', email: 'organiser@example.test', password: 'EventStrong1!',
    headline: 'Event Director', company: 'Summit Works', location: 'Dubai, UAE', industry: 'Events',
  } });
  const attendee = await api('/v1/auth/register', { method: 'POST', expected: 201, body: {
    name: 'Event Attendee', email: 'attendee@example.test', password: 'AttendStrong1!',
    headline: 'Commercial Director', company: 'Northstar Trading', location: 'Dubai, UAE', industry: 'Manufacturing',
  } });
  const stranger = await api('/v1/auth/register', { method: 'POST', expected: 201, body: {
    name: 'Outside Member', email: 'outsider@example.test', password: 'OutsideStrong1!',
  } });

  const created = await api('/v1/events', { method: 'POST', token: organiser.accessToken, expected: 201, body: {
    title: 'Global B2B Procurement Forum', category: 'Business Networking',
    description: 'A commercial forum for buyers, manufacturers and distributors.',
    startDate: '2027-02-01', endDate: '2027-02-01', startTime: '09:00', endTime: '17:00',
    location: 'Dubai, UAE', format: 'In person', host: 'Summit Works', audience: 'Public',
    priceType: 'Paid', capacity: 3,
    ticketTiers: [
      { id: 'general-tier', name: 'General', price: 100, currency: 'AED', quantityLimit: 2 },
      { id: 'vip-tier', name: 'VIP', price: 250, currency: 'AED', quantityLimit: 1 },
    ],
  } });
  const eventId = created.event.id;
  assert.equal(created.event.viewerIsOwner, true);
  assert.equal(created.event.ticketTiers.length, 2);
  const globalEventSearch = await api('/v1/search?q=Global B2B Procurement Forum');
  assert.equal(globalEventSearch.counts.events, 1, 'Global search should index public shared events');
  assert.equal(globalEventSearch.events[0].id, eventId);

  const directory = await api('/v1/events', { token: attendee.accessToken });
  assert.equal(directory.events.length, 1);
  assert.equal(directory.events[0].attendees, 0);
  const registered = await api(`/v1/events/${eventId}/registrations`, { method: 'POST', token: attendee.accessToken, expected: 201, body: {
    ticketTierId: 'vip-tier', quantity: 1, name: 'Event Attendee', email: 'attendee@example.test', company: 'Northstar Trading', role: 'Commercial Director',
  } });
  assert.equal(registered.registration.totalAmount, 250);
  assert.match(registered.registration.paymentStatus, /Pending/);
  assert.notEqual(registered.registration.paymentStatus, 'Paid');

  const mine = await api('/v1/event-registrations', { token: attendee.accessToken });
  assert.equal(mine.registrations.length, 1);
  const organiserRecords = await api(`/v1/events/${eventId}/registrations`, { token: organiser.accessToken });
  assert.equal(organiserRecords.registrations.length, 1);
  assert.equal(organiserRecords.registrations[0].email, 'attendee@example.test');
  await api(`/v1/events/${eventId}/registrations`, { token: stranger.accessToken, expected: 403 });
  await api(`/v1/event-registrations/${registered.registration.id}/check-in`, { method: 'POST', token: organiser.accessToken, expected: 409 });

  await api(`/v1/events/${eventId}/registrations`, { method: 'POST', token: stranger.accessToken, expected: 201, body: {
    ticketTierId: 'general-tier', quantity: 2, name: 'Outside Member', email: 'outsider@example.test', company: 'Independent',
  } });
  await api(`/v1/events/${eventId}/registrations`, { method: 'POST', token: attendee.accessToken, expected: 409, body: {
    ticketTierId: 'general-tier', quantity: 1, name: 'Event Attendee', email: 'attendee@example.test',
  } });

  const updated = await api(`/v1/events/${eventId}`, { method: 'PATCH', token: organiser.accessToken, body: { status: 'Completed' } });
  assert.equal(updated.event.status, 'Completed');
  await api(`/v1/event-registrations/${registered.registration.id}`, { method: 'PATCH', token: attendee.accessToken, body: { status: 'Cancelled' } });
  const afterCancel = await api('/v1/events', { token: organiser.accessToken });
  assert.equal(afterCancel.events[0].attendees, 2);
});
