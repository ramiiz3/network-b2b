import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApiServer } from './server.mjs';

const tempDir = mkdtempSync(join(tmpdir(), 'network-b2b-v28-'));
const app = createApiServer({ databasePath: join(tempDir, 'test.sqlite'), host: '127.0.0.1', port: 0 });
let baseUrl = '';
let buyerToken = '';
let supplierToken = '';
let buyerId = '';
let supplierId = '';
let opportunityId = '';
let responseId = '';
let meetingId = '';
let orderId = '';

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

test('V2.8 shared B2B opportunity, RFQ, negotiation, meeting and PO lifecycle', async (t) => {
  const address = await app.listen();
  baseUrl = `http://127.0.0.1:${address.port}`;
  t.after(async () => {
    await app.close();
    rmSync(tempDir, { recursive: true, force: true });
  });

  const buyer = await api('/v1/auth/register', { method: 'POST', body: {
    name: 'Avery Buyer', email: 'buyer@example.test', password: 'CorrectHorse1!',
    headline: 'Procurement Director', company: 'Northstar Manufacturing', location: 'Dubai, UAE', industry: 'Manufacturing',
  }, expected: 201 });
  buyerToken = buyer.accessToken; buyerId = buyer.user.id;
  const supplier = await api('/v1/auth/register', { method: 'POST', body: {
    name: 'Jordan Supplier', email: 'supplier@example.test', password: 'AnotherStrong1!',
    headline: 'Commercial Director', company: 'Precision Components', location: 'Pune, India', industry: 'Manufacturing',
  }, expected: 201 });
  supplierToken = supplier.accessToken; supplierId = supplier.user.id;

  const created = await api('/v1/b2b/opportunities', { method: 'POST', token: buyerToken, expected: 201, body: {
    kind: 'Procurement / RFQ', title: 'RFQ: 10,000 industrial valve assemblies',
    description: 'Industrial valve assemblies to the buyer specification. Submit unit price, lead time and certification information.',
    category: 'Manufacturing', company: 'Northstar Manufacturing', location: 'Dubai, UAE', targetMarket: 'UAE',
    currency: 'AED', budgetMin: 100000, budgetMax: 160000, quantity: 10000, unit: 'units',
    minOrderQuantity: 1000, deadline: '2027-03-30', tags: ['valves', 'industrial', 'RFQ'],
  } });
  opportunityId = created.opportunity.id;
  assert.equal(created.opportunity.ownerAccountId, buyerId);
  const globalOpportunitySearch = await api('/v1/search?q=industrial valve assemblies');
  assert.equal(globalOpportunitySearch.counts.opportunities, 1, 'Global search should index open B2B opportunities');
  assert.equal(globalOpportunitySearch.opportunities[0].id, opportunityId);

  const directory = await api('/v1/b2b/opportunities', { token: supplierToken });
  assert.equal(directory.opportunities.length, 1);
  assert.equal(directory.opportunities[0].responses.length, 0);
  assert.equal(directory.opportunities[0].responseCount, 0);
  const response = await api(`/v1/b2b/opportunities/${opportunityId}/responses`, { method: 'POST', token: supplierToken, expected: 201, body: {
    proposal: 'We can supply 10,000 units with inspection documents and a six-week lead time.',
    price: 128000, currency: 'AED', quantity: '10000', leadTime: '6 weeks',
  } });
  responseId = response.response.id;

  const ownerView = await api(`/v1/b2b/opportunities/${opportunityId}`, { token: buyerToken });
  assert.equal(ownerView.opportunity.responses.length, 1);
  assert.equal(ownerView.opportunity.responses[0].company, 'Precision Components');
  const unrelated = await api(`/v1/b2b/opportunities/${opportunityId}`, { token: supplierToken });
  assert.equal(unrelated.opportunity.responses.length, 1, 'respondent can see its own private response');
  const ownerOnly = await api(`/v1/b2b/opportunities/${opportunityId}/responses/${responseId}`, { method: 'PATCH', token: supplierToken, body: { status: 'Accepted' }, expected: 403 });
  void ownerOnly;

  await api(`/v1/b2b/opportunities/${opportunityId}/responses/${responseId}`, { method: 'PATCH', token: buyerToken, body: { status: 'Accepted' } });
  const message = await api(`/v1/b2b/responses/${responseId}/messages`, { method: 'POST', token: supplierToken, body: { body: 'We can include a third-party inspection before dispatch.' }, expected: 201 });
  assert.equal(message.messages.length, 1);
  await api(`/v1/b2b/responses/${responseId}/messages`, { method: 'POST', token: 'invalid-token-which-is-long-enough-for-format', body: { body: 'Not allowed' }, expected: 401 });

  const meeting = await api(`/v1/b2b/responses/${responseId}/meetings`, { method: 'POST', token: buyerToken, body: { meetingAt: '2027-01-15T10:00:00.000Z', note: 'Review technical specifications and commercial terms.' }, expected: 201 });
  const meetingItem = meeting.messages.find((item) => item.kind === 'meeting-request');
  assert.ok(meetingItem);
  meetingId = meetingItem.id;
  await api(`/v1/b2b/meetings/${meetingId}`, { method: 'PATCH', token: buyerToken, body: { status: 'Accepted' }, expected: 403 });
  await api(`/v1/b2b/meetings/${meetingId}`, { method: 'PATCH', token: supplierToken, body: { status: 'Accepted' } });

  const order = await api('/v1/b2b/orders', { method: 'POST', token: buyerToken, expected: 201, body: {
    responseId, quantity: 10000, unit: 'units', amount: 128000, currency: 'AED',
    deliveryDate: '2027-03-15', deliveryLocation: 'Dubai, UAE', terms: 'Inspection before acceptance; payment terms to be agreed.',
  } });
  orderId = order.order.id;
  assert.equal(order.order.buyerAccountId, buyerId);
  assert.equal(order.order.supplierAccountId, supplierId);
  await api('/v1/b2b/orders', { method: 'POST', token: supplierToken, body: { responseId, quantity: 1, amount: 1, currency: 'AED' }, expected: 409 });
  await api(`/v1/b2b/orders/${orderId}`, { method: 'PATCH', token: buyerToken, body: { status: 'Acknowledged' }, expected: 409 });
  await api(`/v1/b2b/orders/${orderId}`, { method: 'PATCH', token: buyerToken, body: { status: 'Issued' } });
  await api(`/v1/b2b/orders/${orderId}`, { method: 'PATCH', token: supplierToken, body: { status: 'Acknowledged' } });
  await api(`/v1/b2b/orders/${orderId}`, { method: 'PATCH', token: supplierToken, body: { status: 'In production' } });
  await api(`/v1/b2b/orders/${orderId}`, { method: 'PATCH', token: supplierToken, body: { status: 'Shipped' } });
  await api(`/v1/b2b/orders/${orderId}`, { method: 'PATCH', token: supplierToken, body: { status: 'Delivered' } });
  await api(`/v1/b2b/orders/${orderId}`, { method: 'PATCH', token: buyerToken, body: { status: 'Completed' } });

  // Reverse the commercial roles for a supplier offer: the listing owner sells; the respondent buys.
  const supplierOffer = await api('/v1/b2b/opportunities', { method: 'POST', token: supplierToken, expected: 201, body: {
    kind: 'Supplier offer', title: 'Precision valve assemblies available for wholesale',
    description: 'Factory-direct precision valve assemblies with export packaging and inspection reports.',
    category: 'Manufacturing', company: 'Precision Components', location: 'Pune, India', targetMarket: 'UAE and Saudi Arabia',
    currency: 'AED', quantity: 20000, unit: 'units', minOrderQuantity: 500, deadline: '2027-03-30',
  } });
  const buyerOfferResponse = await api(`/v1/b2b/opportunities/${supplierOffer.opportunity.id}/responses`, { method: 'POST', token: buyerToken, expected: 201, body: {
    proposal: 'We wish to purchase an initial 2,000 units for our UAE operation.', price: 25000, currency: 'AED', quantity: '2000', leadTime: '4 weeks',
  } });
  const buyerOfferResponseId = buyerOfferResponse.response.id;
  await api(`/v1/b2b/opportunities/${supplierOffer.opportunity.id}/responses/${buyerOfferResponseId}`, { method: 'PATCH', token: supplierToken, body: { status: 'Accepted' } });
  await api('/v1/b2b/orders', { method: 'POST', token: supplierToken, body: { responseId: buyerOfferResponseId, quantity: 2000, amount: 25000, currency: 'AED', deliveryLocation: 'Dubai, UAE' }, expected: 403 });
  const reversedOrder = await api('/v1/b2b/orders', { method: 'POST', token: buyerToken, expected: 201, body: {
    responseId: buyerOfferResponseId, quantity: 2000, unit: 'units', amount: 25000, currency: 'AED',
    deliveryDate: '2027-02-20', deliveryLocation: 'Dubai, UAE', terms: 'Inspection at delivery.',
  } });
  assert.equal(reversedOrder.order.buyerAccountId, buyerId);
  assert.equal(reversedOrder.order.supplierAccountId, supplierId);

  const buyerOrders = await api('/v1/b2b/orders', { token: buyerToken });
  const supplierOrders = await api('/v1/b2b/orders', { token: supplierToken });
  assert.equal(buyerOrders.orders.length, 2);
  assert.equal(supplierOrders.orders.length, 2);
  assert.equal(buyerOrders.orders.find((item) => item.id === orderId).status, 'Completed');
  assert.equal(buyerOrders.orders.find((item) => item.id === orderId).events.length, 7);
  assert.equal(buyerOrders.orders.find((item) => item.id === reversedOrder.order.id).buyerAccountId, buyerId);

  const stranger = await api('/v1/auth/register', { method: 'POST', body: { name: 'Taylor Stranger', email: 'stranger@example.test', password: 'ThirdStrong1!' }, expected: 201 });
  await api(`/v1/b2b/responses/${responseId}/messages`, { token: stranger.accessToken, expected: 404 });
  await api(`/v1/b2b/orders/${orderId}`, { method: 'PATCH', token: stranger.accessToken, body: { status: 'Completed' }, expected: 403 });
});
