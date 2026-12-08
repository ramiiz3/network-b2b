import { randomUUID } from 'node:crypto';

const OPPORTUNITY_KINDS = new Set(['Investment', 'Procurement / RFQ', 'Supplier offer', 'Services', 'Partnership']);
const OPPORTUNITY_STATUSES = new Set(['Open', 'In discussion', 'Shortlisted', 'Closed']);
const RESPONSE_STATUSES = new Set(['New', 'Shortlisted', 'Declined', 'Accepted']);
const ORDER_STATUSES = new Set(['Draft', 'Issued', 'Acknowledged', 'In production', 'Shipped', 'Delivered', 'Completed', 'Cancelled']);
const ORDER_TRANSITIONS = {
  buyer: {
    Draft: ['Issued', 'Cancelled'],
    Issued: ['Cancelled'],
    Delivered: ['Completed'],
  },
  supplier: {
    Issued: ['Acknowledged'],
    Acknowledged: ['In production'],
    'In production': ['Shipped'],
    Shipped: ['Delivered'],
  },
};

export class B2BApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function fail(status, code, message) {
  throw new B2BApiError(status, code, message);
}

function clean(value, max = 500) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function numberOrNull(value, { integer = false, min = 0 } = {}) {
  if (value === '' || value === null || value === undefined) return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < min || (integer && !Number.isInteger(parsed))) return undefined;
  return parsed;
}

function parseJson(value, fallback) {
  try { return JSON.parse(value); } catch { return fallback; }
}

function tagsFrom(value) {
  if (Array.isArray(value)) return value.map((item) => clean(item, 40)).filter(Boolean).slice(0, 8);
  if (typeof value === 'string') return value.split(',').map((item) => clean(item, 40)).filter(Boolean).slice(0, 8);
  return [];
}

function profileFor(db, userId) {
  return db.prepare(`SELECT u.id, u.email, p.name, p.headline, p.company, p.location, p.industry
    FROM users u JOIN profiles p ON p.user_id = u.id WHERE u.id = ?`).get(userId);
}

function orderFor(db, responseId, viewerId) {
  const row = db.prepare(`SELECT * FROM b2b_purchase_orders WHERE response_id = ?
    AND (buyer_user_id = ? OR supplier_user_id = ?)`).get(responseId, viewerId, viewerId);
  if (!row) return null;
  const events = db.prepare(`SELECT id, status, actor_user_id AS actorAccountId, actor_name AS actorName,
      note, created_at AS createdAt FROM b2b_purchase_order_events WHERE order_id = ? ORDER BY created_at ASC`).all(row.id);
  return {
    id: row.id, number: row.order_number, type: row.order_type, status: row.status,
    buyerAccountId: row.buyer_user_id, buyerName: row.buyer_name, buyerCompany: row.buyer_company,
    supplierAccountId: row.supplier_user_id, supplierName: row.supplier_name, supplierCompany: row.supplier_company,
    title: row.title, quantity: row.quantity, unit: row.unit, amount: row.amount, currency: row.currency,
    deliveryDate: row.delivery_date || '', deliveryLocation: row.delivery_location || '', terms: row.terms,
    createdAt: row.created_at, updatedAt: row.updated_at, events,
  };
}

function negotiationFor(db, responseId, viewerId) {
  const messages = db.prepare(`SELECT m.id, m.sender_user_id AS accountId, p.name, p.company,
      m.body, m.kind, m.created_at AS createdAt
    FROM b2b_deal_messages m JOIN profiles p ON p.user_id = m.sender_user_id
    WHERE m.response_id = ? ORDER BY m.created_at ASC`).all(responseId);
  const meetings = db.prepare(`SELECT id, requester_user_id, recipient_user_id, proposed_at,
      status, note, created_at FROM b2b_meetings WHERE response_id = ? ORDER BY created_at ASC`).all(responseId);
  return [
    ...messages.map((row) => ({ ...row, side: 'Business', kind: row.kind || 'message' })),
    ...meetings.map((row) => {
      const sender = profileFor(db, row.requester_user_id);
      return {
        id: row.id, accountId: row.requester_user_id, name: sender?.name || 'Member',
        company: sender?.company || '', side: 'Business', body: row.note || 'Business meeting requested',
        createdAt: row.created_at, kind: 'meeting-request', meetingAt: row.proposed_at,
        meetingStatus: row.status,
      };
    }),
  ].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

function responseFor(db, row, opportunity, viewerId) {
  return {
    id: row.id, accountId: row.respondent_user_id, name: row.respondent_name,
    company: row.respondent_company || '',
    // Contact email is only shown to the listing owner and the respondent.
    email: row.respondent_user_id === viewerId || opportunity.owner_user_id === viewerId ? (row.contact_email || '') : '',
    proposal: row.proposal, price: row.price === null ? undefined : row.price,
    currency: row.currency || undefined, quantity: row.quantity || undefined,
    leadTime: row.lead_time || undefined, createdAt: row.created_at, status: row.status,
    negotiation: negotiationFor(db, row.id, viewerId),
    purchaseOrder: orderFor(db, row.id, viewerId) || undefined,
  };
}

function opportunityFor(db, row, viewerId, includeResponses = true) {
  const owner = profileFor(db, row.owner_user_id);
  const allResponses = db.prepare(`SELECT * FROM b2b_responses WHERE opportunity_id = ? ORDER BY created_at ASC`).all(row.id);
  const permittedResponses = allResponses.filter((response) => row.owner_user_id === viewerId || response.respondent_user_id === viewerId);
  return {
    id: row.id, kind: row.kind, title: row.title, description: row.description,
    category: row.category, company: row.company || owner?.company || '',
    ownerName: owner?.name || 'Business member', ownerRole: owner?.headline || '', ownerAccountId: row.owner_user_id,
    location: row.location, targetMarket: row.target_market, currency: row.currency,
    ...(row.budget_min === null ? {} : { budgetMin: row.budget_min }),
    ...(row.budget_max === null ? {} : { budgetMax: row.budget_max }),
    ...(row.amount_seeking === null ? {} : { amountSeeking: row.amount_seeking }),
    fundingStage: row.funding_stage || undefined,
    ...(row.quantity === null ? {} : { quantity: row.quantity }),
    unit: row.unit || undefined,
    ...(row.min_order_quantity === null ? {} : { minOrderQuantity: row.min_order_quantity }),
    deliveryDate: row.delivery_date || undefined, deadline: row.deadline || '',
    tags: parseJson(row.tags_json, []), status: row.status, createdAt: row.created_at,
    responseCount: allResponses.length,
    responses: includeResponses ? permittedResponses.map((item) => responseFor(db, item, row, viewerId)) : [],
  };
}

function getOpportunity(db, opportunityId) {
  return db.prepare('SELECT * FROM b2b_opportunities WHERE id = ?').get(opportunityId);
}

function getResponse(db, responseId) {
  return db.prepare(`SELECT r.*, o.owner_user_id, o.kind, o.status AS opportunity_status,
      o.deadline, o.title AS opportunity_title, o.company AS opportunity_company
    FROM b2b_responses r JOIN b2b_opportunities o ON o.id = r.opportunity_id WHERE r.id = ?`).get(responseId);
}

function ensureParticipant(row, userId) {
  if (!row || (row.owner_user_id !== userId && row.respondent_user_id !== userId)) {
    fail(404, 'DEAL_NOT_FOUND', 'The business deal was not found or is not available to this account.');
  }
}

function orderActor(order, userId) {
  if (order.buyer_user_id === userId) return 'buyer';
  if (order.supplier_user_id === userId) return 'supplier';
  return null;
}

function createOrderRecord(db, { response, userId, body, id }) {
  const kind = response.kind;
  const isBuyerOwner = kind === 'Procurement / RFQ' || kind === 'Services';
  const buyerId = isBuyerOwner ? response.owner_user_id : response.respondent_user_id;
  const supplierId = isBuyerOwner ? response.respondent_user_id : response.owner_user_id;
  if (kind === 'Investment' || kind === 'Partnership') fail(422, 'ORDER_NOT_SUPPORTED', 'Purchase orders are available for procurement, supplier offers and services only.');
  if (userId !== buyerId) fail(403, 'BUYER_ONLY', 'Only the buyer can create this purchase order.');
  const buyer = profileFor(db, buyerId);
  const supplier = profileFor(db, supplierId);
  const quantity = numberOrNull(body.quantity, { min: 0.000001 });
  const amount = numberOrNull(body.amount, { min: 0 });
  if (quantity === undefined || quantity === null) fail(422, 'INVALID_QUANTITY', 'Enter a valid order quantity greater than zero.');
  if (amount === undefined || amount === null) fail(422, 'INVALID_AMOUNT', 'Enter a valid agreed order amount.');
  const currency = clean(body.currency || response.currency || 'USD', 3).toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) fail(422, 'INVALID_CURRENCY', 'Enter a valid three-letter currency code.');
  const now = new Date().toISOString();
  const number = `NW-PO-${new Date().getUTCFullYear()}-${id.slice(0, 8).toUpperCase()}`;
  db.prepare(`INSERT INTO b2b_purchase_orders (
      id, order_number, response_id, opportunity_id, order_type, status,
      buyer_user_id, buyer_name, buyer_company, supplier_user_id, supplier_name, supplier_company,
      title, quantity, unit, amount, currency, delivery_date, delivery_location, terms, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, 'Draft', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(id, number, response.id, response.opportunity_id, kind === 'Services' ? 'Service Order' : 'Purchase Order',
      buyerId, buyer?.name || '', buyer?.company || '', supplierId, supplier?.name || '', supplier?.company || '',
      response.opportunity_title, quantity, clean(body.unit || response.quantity || 'units', 80), amount, currency,
      clean(body.deliveryDate, 24) || null, clean(body.deliveryLocation, 180), clean(body.terms, 4000), now, now);
  db.prepare(`INSERT INTO b2b_purchase_order_events (id, order_id, status, actor_user_id, actor_name, note, created_at)
    VALUES (?, ?, 'Draft', ?, ?, 'Draft order created by buyer; awaiting issue.', ?)`)
    .run(randomUUID(), id, userId, buyer?.name || 'Buyer', now);
  db.prepare(`INSERT INTO audit_events (id, actor_user_id, event_type, subject_id, created_at)
    VALUES (?, ?, 'b2b.purchase_order.created', ?, ?)`)
    .run(randomUUID(), userId, id, now);
  return orderFor(db, response.id, userId);
}

/**
 * Shared B2B API dispatcher. Returns null for routes not owned by this module.
 * Authentication is resolved by the existing shared-network API before every operation.
 */
export async function handleB2BRequest({ method, url, req, db, requireUser, readJson }) {
  const path = url.pathname;
  if (!path.startsWith('/v1/b2b/')) return null;
  const auth = requireUser(req);
  const userId = auth.userId;

  if (method === 'GET' && path === '/v1/b2b/opportunities') {
    const q = clean(url.searchParams.get('q'), 120).toLowerCase();
    const kind = clean(url.searchParams.get('kind'), 40);
    const rows = db.prepare(`SELECT o.* FROM b2b_opportunities o
      WHERE (o.status <> 'Closed' OR o.owner_user_id = ? OR EXISTS (
        SELECT 1 FROM b2b_responses r WHERE r.opportunity_id = o.id AND r.respondent_user_id = ?))
      ORDER BY o.created_at DESC LIMIT 200`).all(userId, userId);
    const data = rows.map((row) => opportunityFor(db, row, userId))
      .filter((item) => (!kind || item.kind === kind) && (!q || `${item.title} ${item.description} ${item.company} ${item.category} ${item.location} ${item.targetMarket} ${item.tags.join(' ')}`.toLowerCase().includes(q)));
    return { status: 200, data: { opportunities: data, count: data.length, provider: 'shared-api' } };
  }

  if (method === 'POST' && path === '/v1/b2b/opportunities') {
    const body = await readJson(req);
    const kind = clean(body.kind, 40);
    const title = clean(body.title, 140);
    const description = clean(body.description, 5000);
    const category = clean(body.category, 80);
    const location = clean(body.location, 180);
    const targetMarket = clean(body.targetMarket, 240);
    if (!OPPORTUNITY_KINDS.has(kind)) fail(422, 'INVALID_KIND', 'Choose a supported business opportunity type.');
    if (title.length < 8 || !description || !category || !location || !targetMarket) fail(422, 'MISSING_FIELDS', 'Title, description, category, location and target market are required.');
    const profile = profileFor(db, userId);
    const budgetMin = numberOrNull(body.budgetMin);
    const budgetMax = numberOrNull(body.budgetMax);
    const amountSeeking = numberOrNull(body.amountSeeking, { min: 0.000001 });
    const quantity = numberOrNull(body.quantity, { integer: true, min: 1 });
    const minOrderQuantity = numberOrNull(body.minOrderQuantity, { integer: true, min: 1 });
    if (budgetMin === undefined || budgetMax === undefined || amountSeeking === undefined || quantity === undefined || minOrderQuantity === undefined) fail(422, 'INVALID_NUMERIC_FIELD', 'Check the quantity, funding and budget values.');
    if (budgetMin !== null && budgetMax !== null && budgetMax < budgetMin) fail(422, 'INVALID_BUDGET_RANGE', 'Maximum budget must be greater than or equal to minimum budget.');
    if (kind === 'Investment' && !amountSeeking) fail(422, 'FUNDING_AMOUNT_REQUIRED', 'Enter the amount of funding you are seeking.');
    if (kind === 'Procurement / RFQ' && (!quantity || !clean(body.deadline, 24))) fail(422, 'RFQ_FIELDS_REQUIRED', 'Procurement listings require a quantity and response deadline.');
    const deadline = clean(body.deadline, 24);
    if (deadline && Number.isNaN(Date.parse(`${deadline}T23:59:59Z`))) fail(422, 'INVALID_DEADLINE', 'Enter a valid response deadline.');
    if (deadline && Date.parse(`${deadline}T23:59:59Z`) < Date.now()) fail(422, 'DEADLINE_PASSED', 'The response deadline must be today or later.');
    const currency = clean(body.currency || 'USD', 3).toUpperCase();
    if (!/^[A-Z]{3}$/.test(currency)) fail(422, 'INVALID_CURRENCY', 'Enter a valid three-letter currency code.');
    const id = randomUUID();
    const now = new Date().toISOString();
    db.prepare(`INSERT INTO b2b_opportunities (
      id, owner_user_id, kind, title, description, category, company, location, target_market, currency,
      budget_min, budget_max, amount_seeking, funding_stage, quantity, unit, min_order_quantity,
      delivery_date, deadline, tags_json, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Open', ?, ?)`)
      .run(id, userId, kind, title, description, category, clean(body.company || profile?.company, 180), location, targetMarket, currency,
        budgetMin, budgetMax, amountSeeking, clean(body.fundingStage, 40), quantity, clean(body.unit, 80), minOrderQuantity,
        clean(body.deliveryDate, 24) || null, deadline || null, JSON.stringify(tagsFrom(body.tags)), now, now);
    db.prepare(`INSERT INTO audit_events (id, actor_user_id, event_type, subject_id, created_at)
      VALUES (?, ?, 'b2b.opportunity.created', ?, ?)`)
      .run(randomUUID(), userId, id, now);
    return { status: 201, data: { opportunity: opportunityFor(db, getOpportunity(db, id), userId) } };
  }

  const opportunityMatch = /^\/v1\/b2b\/opportunities\/([0-9a-f-]{36})$/.exec(path);
  if (method === 'GET' && opportunityMatch) {
    const row = getOpportunity(db, opportunityMatch[1]);
    if (!row || (row.status === 'Closed' && row.owner_user_id !== userId && !db.prepare('SELECT 1 FROM b2b_responses WHERE opportunity_id = ? AND respondent_user_id = ?').get(row.id, userId))) fail(404, 'OPPORTUNITY_NOT_FOUND', 'This business opportunity is no longer available.');
    return { status: 200, data: { opportunity: opportunityFor(db, row, userId) } };
  }
  if (method === 'PATCH' && opportunityMatch) {
    const row = getOpportunity(db, opportunityMatch[1]);
    if (!row) fail(404, 'OPPORTUNITY_NOT_FOUND', 'Business opportunity not found.');
    if (row.owner_user_id !== userId) fail(403, 'OWNER_ONLY', 'Only the listing owner can update this opportunity.');
    const body = await readJson(req);
    const status = clean(body.status, 30);
    if (!OPPORTUNITY_STATUSES.has(status)) fail(422, 'INVALID_STATUS', 'Choose a valid opportunity status.');
    const now = new Date().toISOString();
    db.prepare('UPDATE b2b_opportunities SET status = ?, updated_at = ? WHERE id = ?').run(status, now, row.id);
    db.prepare(`INSERT INTO audit_events (id, actor_user_id, event_type, subject_id, created_at) VALUES (?, ?, 'b2b.opportunity.status_changed', ?, ?)`)
      .run(randomUUID(), userId, row.id, now);
    return { status: 200, data: { opportunity: opportunityFor(db, getOpportunity(db, row.id), userId) } };
  }

  const responseCollection = /^\/v1\/b2b\/opportunities\/([0-9a-f-]{36})\/responses$/.exec(path);
  if (method === 'POST' && responseCollection) {
    const opportunity = getOpportunity(db, responseCollection[1]);
    if (!opportunity || opportunity.status === 'Closed' || (opportunity.deadline && Date.parse(`${opportunity.deadline}T23:59:59Z`) < Date.now())) fail(404, 'OPPORTUNITY_CLOSED', 'This opportunity is no longer accepting responses.');
    if (opportunity.owner_user_id === userId) fail(403, 'OWN_LISTING', 'You cannot respond to your own business opportunity.');
    const exists = db.prepare('SELECT id FROM b2b_responses WHERE opportunity_id = ? AND respondent_user_id = ?').get(opportunity.id, userId);
    if (exists) fail(409, 'RESPONSE_EXISTS', 'You have already responded to this opportunity.');
    const body = await readJson(req);
    const proposal = clean(body.proposal, 5000);
    if (!proposal) fail(422, 'PROPOSAL_REQUIRED', 'Add a message explaining your interest or proposal.');
    const price = numberOrNull(body.price, { min: 0.000001 });
    if (price === undefined) fail(422, 'INVALID_PRICE', 'Enter a valid positive quoted amount.');
    const profile = profileFor(db, userId);
    const id = randomUUID(); const now = new Date().toISOString();
    db.prepare(`INSERT INTO b2b_responses (id, opportunity_id, respondent_user_id, respondent_name, respondent_company,
      contact_email, proposal, price, currency, quantity, lead_time, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'New', ?, ?)`)
      .run(id, opportunity.id, userId, profile?.name || 'Member', profile?.company || '', clean(body.email || profile?.email, 254), proposal,
        price, clean(body.currency, 3).toUpperCase() || null, clean(body.quantity, 80), clean(body.leadTime, 120), now, now);
    db.prepare(`INSERT INTO audit_events (id, actor_user_id, event_type, subject_id, created_at) VALUES (?, ?, 'b2b.response.created', ?, ?)`)
      .run(randomUUID(), userId, id, now);
    const response = db.prepare('SELECT * FROM b2b_responses WHERE id = ?').get(id);
    return { status: 201, data: { response: responseFor(db, response, opportunity, userId) } };
  }

  const responseMatch = /^\/v1\/b2b\/opportunities\/([0-9a-f-]{36})\/responses\/([0-9a-f-]{36})$/.exec(path);
  if (method === 'PATCH' && responseMatch) {
    const [opportunityId, responseId] = responseMatch.slice(1);
    const opportunity = getOpportunity(db, opportunityId);
    const response = getResponse(db, responseId);
    if (!opportunity || !response || response.opportunity_id !== opportunityId) fail(404, 'RESPONSE_NOT_FOUND', 'Business response not found.');
    if (opportunity.owner_user_id !== userId) fail(403, 'OWNER_ONLY', 'Only the opportunity owner can review responses.');
    const body = await readJson(req); const status = clean(body.status, 24);
    if (!RESPONSE_STATUSES.has(status)) fail(422, 'INVALID_STATUS', 'Choose a valid response status.');
    const now = new Date().toISOString();
    db.prepare('UPDATE b2b_responses SET status = ?, updated_at = ? WHERE id = ?').run(status, now, responseId);
    if (status === 'Accepted' && opportunity.status === 'Open') db.prepare("UPDATE b2b_opportunities SET status = 'In discussion', updated_at = ? WHERE id = ?").run(now, opportunityId);
    db.prepare(`INSERT INTO audit_events (id, actor_user_id, event_type, subject_id, created_at) VALUES (?, ?, 'b2b.response.status_changed', ?, ?)`)
      .run(randomUUID(), userId, responseId, now);
    return { status: 200, data: { response: responseFor(db, db.prepare('SELECT * FROM b2b_responses WHERE id = ?').get(responseId), opportunity, userId) } };
  }

  const dealMessageMatch = /^\/v1\/b2b\/responses\/([0-9a-f-]{36})\/messages$/.exec(path);
  if ((method === 'GET' || method === 'POST') && dealMessageMatch) {
    const response = getResponse(db, dealMessageMatch[1]);
    ensureParticipant(response, userId);
    if (method === 'GET') return { status: 200, data: { messages: negotiationFor(db, response.id, userId) } };
    const body = await readJson(req); const message = clean(body.body, 3000);
    if (!message) fail(422, 'MESSAGE_REQUIRED', 'Write a message before sending.');
    const id = randomUUID(); const now = new Date().toISOString();
    db.prepare('INSERT INTO b2b_deal_messages (id, response_id, sender_user_id, body, kind, created_at) VALUES (?, ?, ?, ?, \'message\', ?)')
      .run(id, response.id, userId, message, now);
    db.prepare(`INSERT INTO audit_events (id, actor_user_id, event_type, subject_id, created_at) VALUES (?, ?, 'b2b.negotiation.message_sent', ?, ?)`)
      .run(randomUUID(), userId, response.id, now);
    return { status: 201, data: { messages: negotiationFor(db, response.id, userId) } };
  }

  const meetingCollection = /^\/v1\/b2b\/responses\/([0-9a-f-]{36})\/meetings$/.exec(path);
  if (method === 'POST' && meetingCollection) {
    const response = getResponse(db, meetingCollection[1]); ensureParticipant(response, userId);
    const body = await readJson(req); const proposedAt = clean(body.meetingAt, 40);
    if (!proposedAt || Number.isNaN(Date.parse(proposedAt)) || Date.parse(proposedAt) <= Date.now()) fail(422, 'INVALID_MEETING_TIME', 'Choose a future date and time for the meeting.');
    const recipientId = response.owner_user_id === userId ? response.respondent_user_id : response.owner_user_id;
    const id = randomUUID(); const now = new Date().toISOString();
    db.prepare(`INSERT INTO b2b_meetings (id, response_id, requester_user_id, recipient_user_id, proposed_at, status, note, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, 'Requested', ?, ?, ?)`)
      .run(id, response.id, userId, recipientId, proposedAt, clean(body.note || 'Business meeting requested', 500), now, now);
    return { status: 201, data: { messages: negotiationFor(db, response.id, userId) } };
  }

  const meetingMatch = /^\/v1\/b2b\/meetings\/([0-9a-f-]{36})$/.exec(path);
  if (method === 'PATCH' && meetingMatch) {
    const row = db.prepare('SELECT * FROM b2b_meetings WHERE id = ?').get(meetingMatch[1]);
    if (!row) fail(404, 'MEETING_NOT_FOUND', 'Meeting request not found.');
    if (row.recipient_user_id !== userId) fail(403, 'RECIPIENT_ONLY', 'Only the receiving business can respond to the meeting request.');
    const body = await readJson(req); const status = clean(body.status, 16);
    if (!['Accepted', 'Declined'].includes(status)) fail(422, 'INVALID_STATUS', 'Meeting status must be Accepted or Declined.');
    db.prepare('UPDATE b2b_meetings SET status = ?, updated_at = ? WHERE id = ?').run(status, new Date().toISOString(), row.id);
    return { status: 200, data: { messages: negotiationFor(db, row.response_id, userId) } };
  }

  if (method === 'GET' && path === '/v1/b2b/orders') {
    const rows = db.prepare(`SELECT response_id FROM b2b_purchase_orders WHERE buyer_user_id = ? OR supplier_user_id = ? ORDER BY created_at DESC LIMIT 200`).all(userId, userId);
    return { status: 200, data: { orders: rows.map((row) => orderFor(db, row.response_id, userId)).filter(Boolean) } };
  }

  if (method === 'POST' && path === '/v1/b2b/orders') {
    const body = await readJson(req); const response = getResponse(db, clean(body.responseId, 36));
    if (!response || response.status !== 'Accepted') fail(409, 'RESPONSE_NOT_ACCEPTED', 'A purchase order can only be created after the proposal has been accepted.');
    if (db.prepare('SELECT 1 FROM b2b_purchase_orders WHERE response_id = ?').get(response.id)) fail(409, 'ORDER_EXISTS', 'A purchase order already exists for this response.');
    const id = randomUUID();
    db.exec('BEGIN IMMEDIATE');
    try {
      const order = createOrderRecord(db, { response, userId, body, id });
      db.exec('COMMIT');
      return { status: 201, data: { order } };
    } catch (error) { db.exec('ROLLBACK'); throw error; }
  }

  const orderMatch = /^\/v1\/b2b\/orders\/([0-9a-f-]{36})$/.exec(path);
  if (method === 'PATCH' && orderMatch) {
    const order = db.prepare('SELECT * FROM b2b_purchase_orders WHERE id = ?').get(orderMatch[1]);
    if (!order) fail(404, 'ORDER_NOT_FOUND', 'Purchase order not found.');
    const actor = orderActor(order, userId);
    if (!actor) fail(403, 'NOT_ORDER_PARTY', 'Only the buyer or supplier can update this order.');
    const body = await readJson(req); const next = clean(body.status, 30);
    if (!ORDER_STATUSES.has(next)) fail(422, 'INVALID_STATUS', 'Choose a valid order status.');
    const allowed = ORDER_TRANSITIONS[actor]?.[order.status] || [];
    if (!allowed.includes(next)) fail(409, 'INVALID_TRANSITION', `${actor === 'buyer' ? 'Buyer' : 'Supplier'} cannot move an order from ${order.status} to ${next}.`);
    const now = new Date().toISOString();
    const profile = profileFor(db, userId);
    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare('UPDATE b2b_purchase_orders SET status = ?, updated_at = ? WHERE id = ?').run(next, now, order.id);
      db.prepare(`INSERT INTO b2b_purchase_order_events (id, order_id, status, actor_user_id, actor_name, note, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)`)
        .run(randomUUID(), order.id, next, userId, profile?.name || 'Member', `Order status updated to ${next}.`, now);
      db.prepare(`INSERT INTO audit_events (id, actor_user_id, event_type, subject_id, created_at) VALUES (?, ?, 'b2b.purchase_order.status_changed', ?, ?)`)
        .run(randomUUID(), userId, order.id, now);
      db.exec('COMMIT');
    } catch (error) { db.exec('ROLLBACK'); throw error; }
    return { status: 200, data: { order: orderFor(db, order.response_id, userId) } };
  }

  return null;
}
