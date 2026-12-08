import { randomBytes, randomUUID } from 'node:crypto';

const EVENT_STATUSES = new Set(['Published', 'Draft', 'Cancelled', 'Completed']);
const EVENT_FORMATS = new Set(['In person', 'Online', 'Hybrid']);
const EVENT_AUDIENCES = new Set(['Public', 'Connections', 'Invite only']);
const REGISTRATION_STATUSES = new Set(['Registered', 'Checked in', 'Waitlisted', 'Cancelled']);
const CURRENCIES = /^[A-Z]{3}$/;

export class EventApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function fail(status, code, message) { throw new EventApiError(status, code, message); }
function clean(value, max = 500) { return typeof value === 'string' ? value.trim().slice(0, max) : ''; }
function positiveInt(value, { optional = true, max = 100000000 } = {}) {
  if ((value === undefined || value === null || value === '') && optional) return null;
  const n = Number(value);
  return Number.isInteger(n) && n > 0 && n <= max ? n : undefined;
}
function finiteAmount(value, { optional = false, min = 0 } = {}) {
  if ((value === undefined || value === null || value === '') && optional) return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= min && n <= 1e12 ? n : undefined;
}
function profileFor(db, userId) {
  return db.prepare('SELECT u.id, u.email, p.name, p.headline, p.company FROM users u JOIN profiles p ON p.user_id = u.id WHERE u.id = ?').get(userId);
}
function dateLabel(value) {
  const date = new Date(`${value}T12:00:00Z`);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date);
}
function tiersFor(db, eventId) {
  return db.prepare('SELECT id, name, price, currency, quantity_limit AS quantityLimit FROM event_ticket_tiers WHERE event_id = ? ORDER BY sort_order, created_at').all(eventId)
    .map((tier) => ({ ...tier, ...(tier.quantityLimit === null ? {} : { quantityLimit: tier.quantityLimit }) }));
}
function activeSeats(db, eventId) {
  return db.prepare("SELECT COALESCE(SUM(quantity),0) AS count FROM event_registrations WHERE event_id = ? AND status IN ('Registered','Checked in')").get(eventId).count;
}
function eventFor(db, row, viewerId) {
  const owner = profileFor(db, row.owner_user_id);
  const tiers = tiersFor(db, row.id);
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    date: dateLabel(row.start_date),
    day: row.start_date.slice(8, 10),
    month: new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' }).format(new Date(`${row.start_date}T12:00:00Z`)).toUpperCase(),
    location: row.location,
    attendees: activeSeats(db, row.id),
    image: row.image || 'event-founders',
    host: row.host || row.organizer_name || owner?.company || owner?.name || 'Event organiser',
    format: row.format,
    description: row.description,
    startDate: row.start_date,
    endDate: row.end_date,
    startTime: row.start_time,
    endTime: row.end_time,
    audience: row.audience,
    eventUrl: row.event_url,
    registrationUrl: row.registration_url,
    ...(row.capacity === null ? {} : { capacity: row.capacity }),
    priceType: row.price_type,
    ...(row.ticket_price === null ? {} : { ticketPrice: row.ticket_price }),
    createdBy: row.created_by || owner?.name || '',
    ownerAccountId: row.owner_user_id,
    organizerName: row.organizer_name,
    status: row.status,
    ticketTiers: tiers,
    viewerIsOwner: row.owner_user_id === viewerId,
  };
}
function registrationFor(row) {
  return {
    id: row.id,
    eventId: row.event_id,
    attendeeAccountId: row.attendee_user_id,
    name: row.attendee_name,
    email: row.attendee_email,
    company: row.attendee_company,
    role: row.attendee_role,
    ticketTierId: row.ticket_tier_id,
    ticketType: row.ticket_type,
    quantity: row.quantity,
    unitPrice: row.unit_price,
    currency: row.currency,
    totalAmount: row.total_amount,
    paymentStatus: row.payment_status,
    status: row.status,
    confirmationCode: row.confirmation_code,
    registeredAt: row.registered_at,
    checkedInAt: row.checked_in_at || undefined,
  };
}
function eventVisible(db, row, userId) {
  if (row.owner_user_id === userId) return true;
  const registered = Boolean(db.prepare('SELECT 1 FROM event_registrations WHERE event_id = ? AND attendee_user_id = ?').get(row.id, userId));
  if (registered) return true;
  if (row.status !== 'Published') return false;
  if (row.audience === 'Public') return true;
  if (row.audience === 'Connections') return Boolean(db.prepare('SELECT 1 FROM connections WHERE user_id = ? AND connected_user_id = ?').get(row.owner_user_id, userId));
  return false;
}
function validateEvent(body, { partial = false } = {}) {
  const title = clean(body.title, 160);
  const category = clean(body.category, 80);
  const description = clean(body.description, 8000);
  const startDate = clean(body.startDate, 10);
  const endDate = clean(body.endDate, 10);
  const startTime = clean(body.startTime || '09:00', 5);
  const endTime = clean(body.endTime || '17:00', 5);
  const location = clean(body.location, 240);
  const format = clean(body.format || 'In person', 20);
  const audience = clean(body.audience || 'Public', 20);
  const priceType = clean(body.priceType || 'Free', 10);
  const capacity = positiveInt(body.capacity, { optional: true, max: 10000000 });
  if (!EVENT_FORMATS.has(format)) fail(422, 'INVALID_FORMAT', 'Choose In person, Online or Hybrid as the event format.');
  if (!EVENT_AUDIENCES.has(audience)) fail(422, 'INVALID_AUDIENCE', 'Choose a valid event audience.');
  if (!['Free', 'Paid'].includes(priceType)) fail(422, 'INVALID_PRICE_TYPE', 'Choose Free or Paid tickets.');
  if (capacity === undefined) fail(422, 'INVALID_CAPACITY', 'Event capacity must be a positive whole number.');
  const datePattern = /^\d{4}-\d{2}-\d{2}$/;
  const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
  if (!partial || startDate) {
    if (!datePattern.test(startDate) || Number.isNaN(Date.parse(`${startDate}T12:00:00Z`))) fail(422, 'INVALID_START_DATE', 'Enter a valid event start date.');
  }
  if (!partial || endDate) {
    if (!datePattern.test(endDate) || Number.isNaN(Date.parse(`${endDate}T12:00:00Z`))) fail(422, 'INVALID_END_DATE', 'Enter a valid event end date.');
  }
  if (!timePattern.test(startTime) || !timePattern.test(endTime)) fail(422, 'INVALID_EVENT_TIME', 'Enter event times in 24-hour HH:MM format.');
  if (!partial && (!title || !category || !description || !startDate || !endDate || (format !== 'Online' && !location))) fail(422, 'EVENT_FIELDS_REQUIRED', 'Title, category, description, dates and event location are required.');
  if (startDate && endDate && `${endDate}T${endTime}` <= `${startDate}T${startTime}`) fail(422, 'INVALID_EVENT_RANGE', 'The event end date and time must be after the start date and time.');
  const urls = {};
  for (const [key, field] of [['eventUrl', 'eventUrl'], ['registrationUrl', 'registrationUrl']]) {
    const raw = clean(body[field], 500);
    if (!raw) { urls[key] = ''; continue; }
    const normalised = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    try { const parsed = new URL(normalised); if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('invalid'); urls[key] = parsed.toString(); }
    catch { fail(422, 'INVALID_EVENT_URL', `Enter a valid ${field === 'eventUrl' ? 'event' : 'registration'} URL.`); }
  }
  const tiers = Array.isArray(body.ticketTiers) ? body.ticketTiers.slice(0, 20) : [];
  if (!partial && !tiers.length) fail(422, 'TICKETS_REQUIRED', 'Configure at least one ticket type.');
  const normalisedTiers = tiers.map((tier, index) => {
    const name = clean(tier?.name, 80);
    const price = finiteAmount(tier?.price, { min: 0 });
    const currency = clean(tier?.currency || 'USD', 3).toUpperCase();
    const quantityLimit = positiveInt(tier?.quantityLimit, { optional: true, max: 10000000 });
    if (!name || price === undefined || quantityLimit === undefined || !CURRENCIES.test(currency)) fail(422, 'INVALID_TICKET_TIER', 'Each ticket needs a name, valid price, currency and optional positive inventory limit.');
    if (priceType === 'Free' && price !== 0) fail(422, 'FREE_TICKET_PRICE', 'Free events cannot have priced tickets.');
    if (priceType === 'Paid' && price <= 0) fail(422, 'PAID_TICKET_PRICE', 'Paid ticket tiers must have a price greater than zero.');
    return { id: clean(tier.id, 60) || randomUUID(), name, price, currency, quantityLimit, sortOrder: index };
  });
  if (!partial && priceType === 'Paid' && !normalisedTiers.length) fail(422, 'PAID_TIERS_REQUIRED', 'Add at least one paid ticket type.');
  if (!partial && priceType === 'Free' && !normalisedTiers.length) normalisedTiers.push({ id: randomUUID(), name: 'Free Registration', price: 0, currency: 'USD', quantityLimit: null, sortOrder: 0 });
  return {
    title, category, description, startDate, endDate, startTime, endTime,
    location: format === 'Online' ? 'Online' : location,
    format, host: clean(body.host, 160), audience, eventUrl: urls.eventUrl, registrationUrl: urls.registrationUrl,
    capacity, priceType, ticketPrice: normalisedTiers[0]?.price ?? null,
    image: clean(body.image, 120) || 'event-founders', tiers: normalisedTiers,
    organizerName: clean(body.organizerName, 160),
  };
}
function insertTiers(db, eventId, tiers, now) {
  const insert = db.prepare(`INSERT INTO event_ticket_tiers (id, event_id, name, price, currency, quantity_limit, sort_order, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
  tiers.forEach((tier, index) => insert.run(tier.id, eventId, tier.name, tier.price, tier.currency, tier.quantityLimit, tier.sortOrder ?? index, now));
}

export async function handleEventRequest({ method, url, req, db, requireUser, readJson }) {
  const path = url.pathname;
  if (!path.startsWith('/v1/events') && !path.startsWith('/v1/event-registrations')) return null;
  const userId = requireUser(req).userId;

  if (method === 'GET' && path === '/v1/events') {
    const rows = db.prepare(`SELECT * FROM events WHERE status <> 'Cancelled' OR owner_user_id = ? OR id IN (SELECT event_id FROM event_registrations WHERE attendee_user_id = ?) ORDER BY start_date ASC, created_at DESC LIMIT 500`).all(userId, userId);
    const visible = rows.filter((row) => eventVisible(db, row, userId));
    return { status: 200, data: { events: visible.map((row) => eventFor(db, row, userId)), count: visible.length, provider: 'shared-api' } };
  }

  if (method === 'POST' && path === '/v1/events') {
    const body = await readJson(req);
    const data = validateEvent(body);
    const profile = profileFor(db, userId);
    const id = randomUUID();
    const now = new Date().toISOString();
    const status = EVENT_STATUSES.has(clean(body.status, 20)) ? clean(body.status, 20) : 'Published';
    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare(`INSERT INTO events (id, owner_user_id, title, category, description, start_date, end_date, start_time, end_time,
        location, format, host, audience, event_url, registration_url, capacity, price_type, ticket_price, image, status,
        organizer_name, created_by, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(id, userId, data.title, data.category, data.description, data.startDate, data.endDate, data.startTime, data.endTime,
          data.location, data.format, data.host || profile?.company || profile?.name || '', data.audience, data.eventUrl, data.registrationUrl,
          data.capacity, data.priceType, data.ticketPrice, data.image, status,
          data.organizerName || data.host || profile?.company || profile?.name || '', profile?.name || '', now, now);
      insertTiers(db, id, data.tiers, now);
      db.prepare(`INSERT INTO audit_events (id, actor_user_id, event_type, subject_id, created_at)
        VALUES (?, ?, 'event.created', ?, ?)`).run(randomUUID(), userId, id, now);
      db.exec('COMMIT');
    } catch (error) { db.exec('ROLLBACK'); throw error; }
    return { status: 201, data: { event: eventFor(db, db.prepare('SELECT * FROM events WHERE id = ?').get(id), userId) } };
  }

  const eventMatch = /^\/v1\/events\/([0-9a-f-]{36})$/.exec(path);
  if (eventMatch && method === 'GET') {
    const row = db.prepare('SELECT * FROM events WHERE id = ?').get(eventMatch[1]);
    if (!row || !eventVisible(db, row, userId)) fail(404, 'EVENT_NOT_FOUND', 'Event not found or not available to this account.');
    return { status: 200, data: { event: eventFor(db, row, userId) } };
  }
  if (eventMatch && method === 'PATCH') {
    const row = db.prepare('SELECT * FROM events WHERE id = ?').get(eventMatch[1]);
    if (!row) fail(404, 'EVENT_NOT_FOUND', 'Event not found.');
    if (row.owner_user_id !== userId) fail(403, 'EVENT_OWNER_ONLY', 'Only the event organiser can edit this event.');
    const body = await readJson(req);
    if (body.status !== undefined) {
      const status = clean(body.status, 20);
      if (!EVENT_STATUSES.has(status)) fail(422, 'INVALID_EVENT_STATUS', 'Choose a valid event status.');
      db.prepare('UPDATE events SET status = ?, updated_at = ? WHERE id = ?').run(status, new Date().toISOString(), row.id);
      db.prepare(`INSERT INTO audit_events (id, actor_user_id, event_type, subject_id, created_at) VALUES (?, ?, 'event.status_changed', ?, ?)`)
        .run(randomUUID(), userId, row.id, new Date().toISOString());
      return { status: 200, data: { event: eventFor(db, db.prepare('SELECT * FROM events WHERE id = ?').get(row.id), userId) } };
    }
    const data = validateEvent({ ...row, ...body, startDate: body.startDate ?? row.start_date, endDate: body.endDate ?? row.end_date,
      startTime: body.startTime ?? row.start_time, endTime: body.endTime ?? row.end_time, eventUrl: body.eventUrl ?? row.event_url,
      registrationUrl: body.registrationUrl ?? row.registration_url, capacity: body.capacity ?? row.capacity,
      priceType: body.priceType ?? row.price_type, format: body.format ?? row.format, audience: body.audience ?? row.audience,
      ticketTiers: body.ticketTiers ?? tiersFor(db, row.id) }, { partial: true });
    const now = new Date().toISOString();
    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare(`UPDATE events SET title=?, category=?, description=?, start_date=?, end_date=?, start_time=?, end_time=?,
        location=?, format=?, host=?, audience=?, event_url=?, registration_url=?, capacity=?, price_type=?, ticket_price=?, image=?,
        organizer_name=?, updated_at=? WHERE id=?`)
        .run(data.title || row.title, data.category || row.category, data.description || row.description,
          data.startDate || row.start_date, data.endDate || row.end_date, data.startTime || row.start_time, data.endTime || row.end_time,
          data.location ?? row.location, data.format, data.host || row.host, data.audience, data.eventUrl, data.registrationUrl,
          data.capacity, data.priceType, data.ticketPrice, data.image, data.organizerName || row.organizer_name, now, row.id);
      if (body.ticketTiers) {
        const soldSeats = activeSeats(db, row.id);
        if (data.capacity !== null && soldSeats > data.capacity) fail(409, 'EVENT_CAPACITY_BELOW_SALES', 'Event capacity cannot be lower than tickets already registered.');
        const sold = db.prepare("SELECT ticket_tier_id, SUM(quantity) AS count FROM event_registrations WHERE event_id = ? AND status IN ('Registered','Checked in') GROUP BY ticket_tier_id").all(row.id);
        const soldMap = new Map(sold.map((item) => [item.ticket_tier_id, item.count]));
        for (const tier of data.tiers) if (tier.quantityLimit !== null && (soldMap.get(tier.id) || 0) > tier.quantityLimit) fail(409, 'TICKET_INVENTORY_BELOW_SALES', `Ticket inventory for ${tier.name} cannot be lower than tickets already registered.`);
        const upsertTier = db.prepare(`INSERT INTO event_ticket_tiers (id, event_id, name, price, currency, quantity_limit, sort_order, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET name=excluded.name, price=excluded.price, currency=excluded.currency,
            quantity_limit=excluded.quantity_limit, sort_order=excluded.sort_order WHERE event_ticket_tiers.event_id=excluded.event_id`);
        data.tiers.forEach((tier, index) => upsertTier.run(tier.id, row.id, tier.name, tier.price, tier.currency, tier.quantityLimit, tier.sortOrder ?? index, now));
        const keepIds = data.tiers.map((tier) => tier.id);
        const placeholders = keepIds.length ? keepIds.map(() => '?').join(',') : "''";
        db.prepare(`DELETE FROM event_ticket_tiers WHERE event_id = ? AND id NOT IN (${placeholders})
          AND id NOT IN (SELECT ticket_tier_id FROM event_registrations WHERE event_id = ?)`)
          .run(row.id, ...keepIds, row.id);
      }
      db.exec('COMMIT');
    } catch (error) { db.exec('ROLLBACK'); throw error; }
    return { status: 200, data: { event: eventFor(db, db.prepare('SELECT * FROM events WHERE id = ?').get(row.id), userId) } };
  }

  const eventRegistrationsMatch = /^\/v1\/events\/([0-9a-f-]{36})\/registrations$/.exec(path);
  if (eventRegistrationsMatch && method === 'GET') {
    const event = db.prepare('SELECT * FROM events WHERE id = ?').get(eventRegistrationsMatch[1]);
    if (!event) fail(404, 'EVENT_NOT_FOUND', 'Event not found.');
    if (event.owner_user_id !== userId) fail(403, 'EVENT_OWNER_ONLY', 'Only the organiser can view the attendee register.');
    const rows = db.prepare('SELECT * FROM event_registrations WHERE event_id = ? ORDER BY registered_at DESC LIMIT 5000').all(event.id);
    return { status: 200, data: { registrations: rows.map(registrationFor), count: rows.length } };
  }

  if (eventRegistrationsMatch && method === 'POST') {
    const event = db.prepare('SELECT * FROM events WHERE id = ?').get(eventRegistrationsMatch[1]);
    if (!event || event.status !== 'Published') fail(404, 'EVENT_UNAVAILABLE', 'This event is not accepting registrations.');
    if (event.owner_user_id === userId) fail(409, 'ORGANISER_CANNOT_REGISTER', 'Organisers cannot register as attendees on their own event.');
    if (!eventVisible(db, event, userId)) fail(404, 'EVENT_NOT_AVAILABLE', 'This event is not available to your account.');
    const body = await readJson(req);
    const name = clean(body.name, 120);
    const email = clean(body.email, 254).toLowerCase();
    const company = clean(body.company, 180);
    const role = clean(body.role, 120);
    const quantity = positiveInt(body.quantity, { optional: false, max: 20 });
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || quantity === undefined) fail(422, 'INVALID_ATTENDEE', 'Enter an attendee name, valid email and ticket quantity from 1 to 20.');
    const tier = db.prepare('SELECT * FROM event_ticket_tiers WHERE id = ? AND event_id = ?').get(clean(body.ticketTierId, 60), event.id);
    if (!tier) fail(422, 'INVALID_TICKET_TIER', 'Choose a ticket type available for this event.');
    const id = randomUUID();
    const now = new Date().toISOString();
    const confirmationCode = `NW-${Date.now().toString().slice(-6)}-${randomBytes(3).toString('hex').toUpperCase()}`;
    db.exec('BEGIN IMMEDIATE');
    try {
      const existing = db.prepare("SELECT id FROM event_registrations WHERE event_id = ? AND attendee_user_id = ? AND status IN ('Registered','Checked in','Waitlisted')").get(event.id, userId);
      if (existing) fail(409, 'ALREADY_REGISTERED', 'This account already has an active registration for this event.');
      const seats = activeSeats(db, event.id);
      if (event.capacity !== null && seats + quantity > event.capacity) fail(409, 'EVENT_CAPACITY_REACHED', `Only ${Math.max(0, event.capacity - seats)} places remain.`);
      if (tier.quantity_limit !== null) {
        const sold = db.prepare("SELECT COALESCE(SUM(quantity),0) AS count FROM event_registrations WHERE event_id = ? AND ticket_tier_id = ? AND status IN ('Registered','Checked in')").get(event.id, tier.id).count;
        if (sold + quantity > tier.quantity_limit) fail(409, 'TICKET_SOLD_OUT', `Only ${Math.max(0, tier.quantity_limit - sold)} ${tier.name} tickets remain.`);
      }
      const profile = profileFor(db, userId);
      const priceStatus = tier.price > 0 ? 'Pending — payment provider not connected' : 'Free registration';
      db.prepare(`INSERT INTO event_registrations (id, event_id, attendee_user_id, attendee_name, attendee_email, attendee_company,
        attendee_role, ticket_tier_id, ticket_type, quantity, unit_price, currency, total_amount, payment_status, status,
        confirmation_code, registered_at, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Registered', ?, ?, ?, ?)`)
        .run(id, event.id, userId, name, email, company, role || profile?.headline || '', tier.id, tier.name, quantity,
          tier.price, tier.currency, tier.price * quantity, priceStatus, confirmationCode, now, now, now);
      db.prepare(`INSERT INTO audit_events (id, actor_user_id, event_type, subject_id, created_at)
        VALUES (?, ?, 'event.registration.created', ?, ?)`).run(randomUUID(), userId, id, now);
      db.exec('COMMIT');
    } catch (error) { db.exec('ROLLBACK'); throw error; }
    return { status: 201, data: { registration: registrationFor(db.prepare('SELECT * FROM event_registrations WHERE id = ?').get(id)) } };
  }

  if (method === 'GET' && path === '/v1/event-registrations') {
    const rows = db.prepare(`SELECT r.* FROM event_registrations r JOIN events e ON e.id = r.event_id
      WHERE r.attendee_user_id = ? OR e.owner_user_id = ? ORDER BY r.registered_at DESC LIMIT 5000`).all(userId, userId);
    return { status: 200, data: { registrations: rows.map(registrationFor), count: rows.length } };
  }

  const registrationMatch = /^\/v1\/event-registrations\/([0-9a-f-]{36})$/.exec(path);
  if (registrationMatch && method === 'PATCH') {
    const row = db.prepare(`SELECT r.*, e.owner_user_id, e.start_date, e.start_time FROM event_registrations r
      JOIN events e ON e.id = r.event_id WHERE r.id = ?`).get(registrationMatch[1]);
    if (!row) fail(404, 'REGISTRATION_NOT_FOUND', 'Registration not found.');
    const isAttendee = row.attendee_user_id === userId;
    const isOwner = row.owner_user_id === userId;
    if (!isAttendee && !isOwner) fail(404, 'REGISTRATION_NOT_FOUND', 'Registration not found.');
    const body = await readJson(req);
    if (clean(body.status, 20) !== 'Cancelled') fail(422, 'INVALID_REGISTRATION_STATUS', 'Only cancellation is available through this action.');
    if (row.status === 'Checked in') fail(409, 'ALREADY_CHECKED_IN', 'A checked-in registration cannot be cancelled from the self-service workflow.');
    if (row.status === 'Cancelled') return { status: 200, data: { registration: registrationFor(row) } };
    const now = new Date().toISOString();
    db.prepare("UPDATE event_registrations SET status = 'Cancelled', updated_at = ? WHERE id = ?").run(now, row.id);
    db.prepare(`INSERT INTO audit_events (id, actor_user_id, event_type, subject_id, created_at)
      VALUES (?, ?, 'event.registration.cancelled', ?, ?)`).run(randomUUID(), userId, row.id, now);
    return { status: 200, data: { registration: registrationFor(db.prepare('SELECT * FROM event_registrations WHERE id = ?').get(row.id)) } };
  }

  const checkInMatch = /^\/v1\/event-registrations\/([0-9a-f-]{36})\/check-in$/.exec(path);
  if (checkInMatch && method === 'POST') {
    const row = db.prepare(`SELECT r.*, e.owner_user_id FROM event_registrations r JOIN events e ON e.id = r.event_id WHERE r.id = ?`).get(checkInMatch[1]);
    if (!row || row.owner_user_id !== userId) fail(404, 'REGISTRATION_NOT_FOUND', 'Registration not found for this organiser.');
    if (row.status === 'Cancelled') fail(409, 'REGISTRATION_CANCELLED', 'Cancelled tickets cannot be checked in.');
    if (row.status === 'Checked in') return { status: 200, data: { registration: registrationFor(row), alreadyCheckedIn: true } };
    if (row.total_amount > 0 && !['Paid', 'Refunded partially'].includes(row.payment_status)) fail(409, 'PAYMENT_NOT_CONFIRMED', 'Paid tickets cannot be checked in until the payment provider confirms payment.');
    const now = new Date().toISOString();
    db.prepare("UPDATE event_registrations SET status = 'Checked in', checked_in_at = ?, updated_at = ? WHERE id = ?").run(now, now, row.id);
    db.prepare(`INSERT INTO audit_events (id, actor_user_id, event_type, subject_id, created_at)
      VALUES (?, ?, 'event.registration.checked_in', ?, ?)`).run(randomUUID(), userId, row.id, now);
    return { status: 200, data: { registration: registrationFor(db.prepare('SELECT * FROM event_registrations WHERE id = ?').get(row.id)) } };
  }

  return null;
}
