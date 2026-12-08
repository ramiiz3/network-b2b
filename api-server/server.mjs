import { createServer } from 'node:http';
import { randomBytes, randomUUID, createHash, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDatabase } from './db.mjs';
import { handleB2BRequest, B2BApiError } from './b2b.mjs';
import { handleEventRequest, EventApiError } from './events.mjs';
import { handleCompanyRequest, CompanyApiError } from './companies.mjs';

const scrypt = promisify(scryptCallback);
const DEFAULT_ORIGINS = new Set([
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  ...Array.from({ length: 11 }, (_, index) => `http://localhost:${5174 + index}`),
  ...Array.from({ length: 11 }, (_, index) => `http://127.0.0.1:${5174 + index}`),
]);
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_BODY_BYTES = 128 * 1024;
const PROJECT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const STATIC_ROOT = resolve(PROJECT_ROOT, 'dist');
const STATIC_MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
};

function serveFrontend(res, pathname, method) {
  if (!existsSync(STATIC_ROOT)) return false;
  let decodedPath;
  try { decodedPath = decodeURIComponent(pathname); } catch { return false; }
  if (decodedPath.includes('\\') || decodedPath.includes('\0')) return false;

  let candidate = resolve(STATIC_ROOT, `.${decodedPath}`);
  if (candidate !== STATIC_ROOT && !candidate.startsWith(`${STATIC_ROOT}${sep}`)) return false;

  let filePath = candidate;
  try {
    const info = statSync(filePath);
    if (info.isDirectory()) filePath = resolve(filePath, 'index.html');
  } catch {
    // Vite/React routes have no physical file: serve index.html. Missing asset
    // URLs keep their real 404 instead of receiving HTML with a 200 status.
    if (extname(decodedPath)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(method === 'HEAD' ? undefined : 'Not found');
      return true;
    }
    filePath = resolve(STATIC_ROOT, 'index.html');
  }

  let info;
  try {
    info = statSync(filePath);
    if (!info.isFile()) throw new Error('Not a file');
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(method === 'HEAD' ? undefined : 'Not found');
    return true;
  }

  const extension = extname(filePath).toLowerCase();
  const isAsset = decodedPath.startsWith('/assets/');
  res.writeHead(200, {
    'Content-Type': STATIC_MIME_TYPES[extension] || 'application/octet-stream',
    'Content-Length': info.size,
    'Cache-Control': isAsset ? 'public, max-age=31536000, immutable' : 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  });
  if (method === 'HEAD') {
    res.end();
  } else {
    const stream = createReadStream(filePath);
    stream.on('error', () => { if (!res.headersSent) res.writeHead(500); res.end(); });
    stream.pipe(res);
  }
  return true;
}

class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function json(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(JSON.stringify(payload));
}

function sha256(value) {
  return createHash('sha256').update(value).digest('hex');
}

function cleanText(value, maxLength = 180) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

function profileFromRow(row) {
  if (!row) return null;
  return {
    id: row.user_id,
    name: row.name,
    headline: row.headline,
    company: row.company,
    location: row.location,
    industry: row.industry,
    about: row.about,
    website: row.website,
    visibility: row.visibility,
    showInDiscovery: Boolean(row.show_in_discovery),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function getUserAndProfile(db, userId) {
  return db.prepare(`
    SELECT u.id AS user_id, u.email, u.created_at AS account_created_at,
      p.name, p.headline, p.company, p.location, p.industry, p.about,
      p.website, p.visibility, p.show_in_discovery, p.created_at, p.updated_at
    FROM users u JOIN profiles p ON p.user_id = u.id WHERE u.id = ?
  `).get(userId);
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new ApiError(413, 'BODY_TOO_LARGE', 'Request body is too large.');
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Expected an object.');
    return parsed;
  } catch {
    throw new ApiError(400, 'INVALID_JSON', 'Request body must be a valid JSON object.');
  }
}

function isSameOriginRequest(req, origin) {
  try {
    const parsedOrigin = new URL(origin);
    const forwardedHost = String(req.headers['x-forwarded-host'] || '').split(',')[0].trim();
    const requestHost = (forwardedHost || req.headers.host || '').trim();
    const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
    const requestProto = forwardedProto || (req.socket.encrypted ? 'https' : 'http');
    return Boolean(requestHost) && parsedOrigin.host.toLowerCase() === requestHost.toLowerCase() && parsedOrigin.protocol === `${requestProto.replace(/:$/, '')}:`;
  } catch {
    return false;
  }
}

function getBearerToken(req) {
  const value = req.headers.authorization || '';
  const match = /^Bearer\s+([A-Za-z0-9_-]{32,})$/i.exec(value);
  return match?.[1] || null;
}

function createRateLimiter({ limit = 8, windowMs = 15 * 60 * 1000 } = {}) {
  const buckets = new Map();
  return (key) => {
    const now = Date.now();
    const entry = buckets.get(key);
    if (!entry || now - entry.startedAt > windowMs) {
      buckets.set(key, { startedAt: now, count: 1 });
      return true;
    }
    if (entry.count >= limit) return false;
    entry.count += 1;
    return true;
  };
}

export function createApiServer({ databasePath, allowedOrigins, host = '127.0.0.1', port = 4000 } = {}) {
  const db = createDatabase(databasePath);
  const origins = allowedOrigins || new Set((process.env.NETWORK_ALLOWED_ORIGINS || '').split(',').map((item) => item.trim()).filter(Boolean));
  const rateLimitAuth = createRateLimiter({ limit: 16, windowMs: 15 * 60 * 1000 });
  const rateLimitMessages = createRateLimiter({ limit: 40, windowMs: 60 * 1000 });

  function requireUser(req) {
    const token = getBearerToken(req);
    if (!token) throw new ApiError(401, 'AUTH_REQUIRED', 'Sign in to continue.');
    const row = db.prepare(`
      SELECT s.id AS session_id, s.user_id, s.expires_at
      FROM sessions s WHERE s.token_hash = ? AND s.revoked_at IS NULL
    `).get(sha256(token));
    if (!row || Date.parse(row.expires_at) <= Date.now()) {
      if (row) db.prepare('UPDATE sessions SET revoked_at = ? WHERE id = ?').run(new Date().toISOString(), row.session_id);
      throw new ApiError(401, 'SESSION_EXPIRED', 'Your session has expired. Sign in again.');
    }
    return { userId: row.user_id, sessionId: row.session_id };
  }

  function createSession(userId) {
    const token = randomBytes(32).toString('base64url');
    const now = new Date();
    const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString();
    db.prepare('INSERT INTO sessions (id, user_id, token_hash, created_at, expires_at) VALUES (?, ?, ?, ?, ?)')
      .run(randomUUID(), userId, sha256(token), now.toISOString(), expiresAt);
    return { accessToken: token, tokenType: 'Bearer', expiresAt };
  }

  function blockedEitherDirection(userId, otherId) {
    return Boolean(db.prepare('SELECT 1 FROM blocks WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?)').get(userId, otherId, otherId, userId));
  }

  function areConnected(userId, otherId) {
    return Boolean(db.prepare('SELECT 1 FROM connections WHERE user_id = ? AND connected_user_id = ?').get(userId, otherId));
  }

  function publicMember(row) {
    return {
      id: row.user_id,
      name: row.name,
      headline: row.headline,
      company: row.company,
      location: row.location,
      industry: row.industry,
      about: row.about,
      website: row.website,
      visibility: row.visibility,
      updatedAt: row.updated_at,
    };
  }

  const server = createServer(async (req, res) => {
    const requestId = randomUUID();
    res.setHeader('X-Request-Id', requestId);
    const origin = req.headers.origin;
    const configuredOrigins = new Set([...DEFAULT_ORIGINS, ...origins]);
    if (origin && (configuredOrigins.has(origin) || isSameOriginRequest(req, origin))) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    } else if (origin) {
      return json(res, 403, { error: { code: 'ORIGIN_NOT_ALLOWED', message: 'This frontend origin is not allowed.', requestId } });
    }
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      return res.end();
    }

    try {
      const url = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`);
      const method = req.method || 'GET';

      // Hostinger Business can run the frontend and API in a single managed
      // Node.js app. Serve the Vite build from this origin; /v1 and /health
      // remain API routes. During local Vite development, dist may not exist.
      if ((method === 'GET' || method === 'HEAD') && !url.pathname.startsWith('/v1/') && !url.pathname.startsWith('/health/')) {
        if (serveFrontend(res, url.pathname, method)) return;
      }

      if (method === 'GET' && url.pathname === '/health/live') {
        return json(res, 200, { data: { status: 'alive', service: 'network-api', version: '3.1.0' } });
      }
      if (method === 'GET' && url.pathname === '/health/ready') {
        db.prepare('SELECT 1 AS ok').get();
        return json(res, 200, { data: { status: 'ready', database: process.env.NODE_ENV === 'production' ? 'sqlite-persistent' : 'sqlite-local', sharedAcrossBrowsers: true, internetAccessible: host === '0.0.0.0', singleInstance: true, persistentVolume: process.env.NODE_ENV === 'production', version: '3.1.0' } });
      }

      // Public global directory search. Only public/discoverable records are returned
      // without a session; a valid session can also see its own and connected-only records.
      // Contact emails and private team data are never exposed.
      if (method === 'GET' && url.pathname === '/v1/search') {
        const q = cleanText(url.searchParams.get('q') || '', 120).toLocaleLowerCase();
        const limit = Math.min(30, Math.max(1, Number(url.searchParams.get('limit') || 12)));
        let viewerId = null;
        const bearer = getBearerToken(req);
        if (bearer) {
          const session = db.prepare('SELECT user_id, expires_at FROM sessions WHERE token_hash = ? AND revoked_at IS NULL').get(sha256(bearer));
          if (session && Date.parse(session.expires_at) > Date.now()) viewerId = session.user_id;
        }
        const contains = (...values) => values.filter(Boolean).join(' ').toLocaleLowerCase().includes(q);

        const profileRows = db.prepare(`
          SELECT p.user_id, p.name, p.headline, p.company, p.location, p.industry, p.about, p.website,
            p.visibility, p.show_in_discovery, p.updated_at
          FROM profiles p ORDER BY p.updated_at DESC LIMIT 1500
        `).all();
        const peopleResults = profileRows.filter((row) => {
          if (!row.show_in_discovery) return false;
          const isSelf = viewerId && row.user_id === viewerId;
          const isPublic = row.visibility === 'public';
          const isConnected = viewerId && row.visibility === 'connections' && areConnected(viewerId, row.user_id);
          if (!isSelf && !isPublic && !isConnected) return false;
          if (viewerId && !isSelf && blockedEitherDirection(viewerId, row.user_id)) return false;
          return contains(row.name, row.headline, row.company, row.location, row.industry, row.about);
        }).slice(0, limit).map(publicMember);

        const companyRows = db.prepare('SELECT * FROM companies ORDER BY updated_at DESC LIMIT 1000').all();
        const companies = companyRows.filter((row) =>
          contains(row.name, row.tagline, row.industry, row.company_type, row.headquarters, row.about, row.services_json)
        ).slice(0, limit).map((row) => ({
          id: row.id, name: row.name, tagline: row.tagline, industry: row.industry,
          companyType: row.company_type, size: row.size, headquarters: row.headquarters,
          website: row.website, about: row.about,
          services: (() => { try { const value = JSON.parse(row.services_json || '[]'); return Array.isArray(value) ? value : []; } catch { return []; } })(),
          founded: row.founded, logoUrl: row.logo_url, coverUrl: row.cover_url,
          verificationStatus: row.verification_status,
          followers: db.prepare('SELECT COUNT(*) AS count FROM company_followers WHERE company_id = ?').get(row.id).count,
          ownerUserId: row.owner_user_id, createdAt: row.created_at, team: [],
        }));

        const eventRows = db.prepare('SELECT * FROM events ORDER BY start_date ASC, created_at DESC LIMIT 1000').all();
        const events = eventRows.map((row) => {
          const isSelf = viewerId && row.owner_user_id === viewerId;
          const isPublic = row.audience === 'Public' && row.status === 'Published';
          const isConnected = viewerId && row.audience === 'Connections' && row.status === 'Published' && areConnected(row.owner_user_id, viewerId);
          const isRegistered = viewerId && Boolean(db.prepare('SELECT 1 FROM event_registrations WHERE event_id = ? AND attendee_user_id = ?').get(row.id, viewerId));
          if (row.status !== 'Published' && !isSelf) return null;
          if (!isSelf && !isPublic && !isConnected && !isRegistered) return null;
          if (row.audience === 'Invite only' && !isSelf && !isRegistered) return null;
          if (!contains(row.title, row.category, row.location, row.host, row.description)) return null;
          const date = new Date(`${row.start_date}T12:00:00Z`);
          const attendees = db.prepare("SELECT COALESCE(SUM(quantity),0) AS count FROM event_registrations WHERE event_id = ? AND status IN ('Registered','Checked in')").get(row.id).count;
          return {
            id: row.id, title: row.title, category: row.category,
            date: Number.isNaN(date.getTime()) ? row.start_date : new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date),
            day: row.start_date.slice(8, 10), month: new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' }).format(date).toUpperCase(),
            location: row.location, attendees, image: row.image || 'event-founders', host: row.host || row.organizer_name || 'Event organiser',
            format: row.format, description: row.description, startDate: row.start_date, endDate: row.end_date,
            startTime: row.start_time, endTime: row.end_time, audience: row.audience,
            priceType: row.price_type, ticketPrice: row.ticket_price === null ? undefined : row.ticket_price,
            createdBy: row.created_by || row.organizer_name || '', ownerAccountId: row.owner_user_id,
            status: row.status, viewerIsOwner: Boolean(isSelf),
          };
        }).filter(Boolean).slice(0, limit);

        const opportunityRows = db.prepare(`
          SELECT o.*, p.name AS owner_name, p.headline AS owner_role, p.company AS owner_company
          FROM b2b_opportunities o JOIN profiles p ON p.user_id = o.owner_user_id
          WHERE o.status <> 'Closed' ORDER BY o.created_at DESC LIMIT 1500
        `).all();
        const opportunities = opportunityRows.filter((row) =>
          contains(row.title, row.description, row.kind, row.category, row.company, row.location, row.target_market, row.owner_name, row.tags_json)
        ).slice(0, limit).map((row) => {
          let tags = [];
          try { const value = JSON.parse(row.tags_json || '[]'); tags = Array.isArray(value) ? value : []; } catch { tags = []; }
          return {
            id: row.id, kind: row.kind, title: row.title, description: row.description,
            category: row.category, company: row.company || row.owner_company || '',
            ownerName: row.owner_name || 'Business member', ownerRole: row.owner_role || '', ownerAccountId: row.owner_user_id,
            location: row.location, targetMarket: row.target_market, currency: row.currency,
            ...(row.budget_min === null ? {} : { budgetMin: row.budget_min }), ...(row.budget_max === null ? {} : { budgetMax: row.budget_max }),
            ...(row.amount_seeking === null ? {} : { amountSeeking: row.amount_seeking }), fundingStage: row.funding_stage || undefined,
            ...(row.quantity === null ? {} : { quantity: row.quantity }), unit: row.unit || undefined,
            ...(row.min_order_quantity === null ? {} : { minOrderQuantity: row.min_order_quantity }),
            deliveryDate: row.delivery_date || undefined, deadline: row.deadline || '', tags,
            status: row.status, createdAt: row.created_at,
            responseCount: db.prepare('SELECT COUNT(*) AS count FROM b2b_responses WHERE opportunity_id = ?').get(row.id).count,
            responses: [],
          };
        });

        return json(res, 200, { data: {
          query: q, people: peopleResults, companies, events, opportunities,
          counts: { people: peopleResults.length, companies: companies.length, events: events.length, opportunities: opportunities.length },
          provider: 'shared-api', authenticated: Boolean(viewerId),
        } });
      }

      if (method === 'POST' && (url.pathname === '/v1/auth/register' || url.pathname === '/v1/auth/login')) {
        const ip = req.socket.remoteAddress || 'unknown';
        if (!rateLimitAuth(ip)) throw new ApiError(429, 'RATE_LIMITED', 'Too many sign-in attempts. Try again later.');
        const body = await readJson(req);
        const email = cleanText(body.email, 254).toLowerCase();
        const password = typeof body.password === 'string' ? body.password : '';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ApiError(422, 'INVALID_EMAIL', 'Enter a valid email address.');
        if (password.length < 10 || password.length > 200) throw new ApiError(422, 'INVALID_PASSWORD', 'Password must contain 10–200 characters.');

        if (url.pathname.endsWith('/register')) {
          const name = cleanText(body.name, 80);
          if (name.length < 2) throw new ApiError(422, 'INVALID_NAME', 'Name must contain at least 2 characters.');
          if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) throw new ApiError(409, 'EMAIL_EXISTS', 'An account with this email already exists.');
          const userId = randomUUID();
          const now = new Date().toISOString();
          const salt = randomBytes(16).toString('hex');
          const passwordHash = (await scrypt(password, salt, 64)).toString('hex');
          db.exec('BEGIN IMMEDIATE');
          try {
            db.prepare('INSERT INTO users (id, email, password_salt, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)')
              .run(userId, email, salt, passwordHash, now, now);
            db.prepare(`INSERT INTO profiles (user_id, name, headline, company, location, industry, about, website, visibility, show_in_discovery, created_at, updated_at)
              VALUES (?, ?, ?, ?, ?, ?, '', '', 'public', 1, ?, ?)`)
              .run(userId, name, cleanText(body.headline, 120), cleanText(body.company, 120), cleanText(body.location, 120), cleanText(body.industry, 120), now, now);
            db.prepare('INSERT INTO audit_events (id, actor_user_id, event_type, subject_id, created_at) VALUES (?, ?, ?, ?, ?)')
              .run(randomUUID(), userId, 'account.registered', userId, now);
            db.exec('COMMIT');
          } catch (error) {
            db.exec('ROLLBACK');
            throw error;
          }
          const session = createSession(userId);
          const row = getUserAndProfile(db, userId);
          return json(res, 201, { data: { ...session, user: { id: userId, email, createdAt: now }, profile: profileFromRow(row) } });
        }

        const user = db.prepare('SELECT id, email, password_salt, password_hash, created_at FROM users WHERE email = ?').get(email);
        if (!user) throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
        const supplied = Buffer.from((await scrypt(password, user.password_salt, 64)).toString('hex'), 'hex');
        const expected = Buffer.from(user.password_hash, 'hex');
        if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
        const session = createSession(user.id);
        return json(res, 200, { data: { ...session, user: { id: user.id, email: user.email, createdAt: user.created_at }, profile: profileFromRow(getUserAndProfile(db, user.id)) } });
      }

      if (method === 'GET' && url.pathname === '/v1/auth/me') {
        const auth = requireUser(req);
        const row = getUserAndProfile(db, auth.userId);
        return json(res, 200, { data: { user: { id: row.user_id, email: row.email, createdAt: row.account_created_at }, profile: profileFromRow(row) } });
      }

      if (method === 'POST' && url.pathname === '/v1/auth/logout') {
        const auth = requireUser(req);
        db.prepare('UPDATE sessions SET revoked_at = ? WHERE id = ?').run(new Date().toISOString(), auth.sessionId);
        return json(res, 200, { data: { signedOut: true } });
      }

      if (method === 'PATCH' && url.pathname === '/v1/members/me') {
        const auth = requireUser(req);
        const body = await readJson(req);
        const current = getUserAndProfile(db, auth.userId);
        const next = {
          name: Object.hasOwn(body, 'name') ? cleanText(body.name, 80) : current.name,
          headline: Object.hasOwn(body, 'headline') ? cleanText(body.headline, 120) : current.headline,
          company: Object.hasOwn(body, 'company') ? cleanText(body.company, 120) : current.company,
          location: Object.hasOwn(body, 'location') ? cleanText(body.location, 120) : current.location,
          industry: Object.hasOwn(body, 'industry') ? cleanText(body.industry, 120) : current.industry,
          about: Object.hasOwn(body, 'about') ? cleanText(body.about, 1200) : current.about,
          website: Object.hasOwn(body, 'website') ? cleanText(body.website, 240) : current.website,
          visibility: Object.hasOwn(body, 'visibility') ? body.visibility : current.visibility,
          showInDiscovery: Object.hasOwn(body, 'showInDiscovery') ? Boolean(body.showInDiscovery) : Boolean(current.show_in_discovery),
        };
        if (next.name.length < 2) throw new ApiError(422, 'INVALID_NAME', 'Name must contain at least 2 characters.');
        if (!['public', 'connections'].includes(next.visibility)) throw new ApiError(422, 'INVALID_VISIBILITY', 'Visibility must be public or connections.');
        const now = new Date().toISOString();
        db.prepare(`UPDATE profiles SET name = ?, headline = ?, company = ?, location = ?, industry = ?, about = ?, website = ?, visibility = ?, show_in_discovery = ?, updated_at = ? WHERE user_id = ?`)
          .run(next.name, next.headline, next.company, next.location, next.industry, next.about, next.website, next.visibility, next.showInDiscovery ? 1 : 0, now, auth.userId);
        return json(res, 200, { data: profileFromRow(getUserAndProfile(db, auth.userId)) });
      }

      if (method === 'GET' && url.pathname === '/v1/members') {
        const auth = requireUser(req);
        const query = cleanText(url.searchParams.get('q') || '', 120).toLowerCase();
        const industry = cleanText(url.searchParams.get('industry') || '', 120);
        const limit = Math.min(50, Math.max(1, Number(url.searchParams.get('limit') || 20)));
        const candidates = db.prepare(`
          SELECT p.user_id, p.name, p.headline, p.company, p.location, p.industry, p.about, p.website, p.visibility, p.show_in_discovery, p.updated_at
          FROM profiles p WHERE p.user_id <> ? AND p.show_in_discovery = 1
          ORDER BY p.updated_at DESC LIMIT 500
        `).all(auth.userId);
        const visible = candidates.filter((row) => {
          if (blockedEitherDirection(auth.userId, row.user_id)) return false;
          if (row.visibility === 'connections' && !areConnected(auth.userId, row.user_id)) return false;
          if (industry && row.industry.toLowerCase() !== industry.toLowerCase()) return false;
          const haystack = `${row.name} ${row.headline} ${row.company} ${row.location} ${row.industry} ${row.about}`.toLowerCase();
          return !query || haystack.includes(query);
        }).slice(0, limit).map(publicMember);
        return json(res, 200, { data: { members: visible, count: visible.length } });
      }

      const memberMatch = /^\/v1\/members\/([0-9a-f-]{36})$/.exec(url.pathname);
      if (method === 'GET' && memberMatch) {
        const auth = requireUser(req);
        const row = getUserAndProfile(db, memberMatch[1]);
        if (!row || row.user_id === auth.userId || !row.show_in_discovery || blockedEitherDirection(auth.userId, row.user_id)) throw new ApiError(404, 'MEMBER_NOT_FOUND', 'Member was not found.');
        if (row.visibility === 'connections' && !areConnected(auth.userId, row.user_id)) throw new ApiError(404, 'MEMBER_NOT_FOUND', 'Member was not found.');
        return json(res, 200, { data: publicMember(row) });
      }

      if (method === 'GET' && url.pathname === '/v1/connections') {
        const auth = requireUser(req);
        const rows = db.prepare(`
          SELECT p.user_id, p.name, p.headline, p.company, p.location, p.industry, p.about, p.website, p.visibility, p.updated_at
          FROM connections c JOIN profiles p ON p.user_id = c.connected_user_id
          WHERE c.user_id = ? ORDER BY p.name COLLATE NOCASE
        `).all(auth.userId);
        return json(res, 200, { data: { members: rows.map(publicMember), count: rows.length } });
      }

      if (method === 'GET' && url.pathname === '/v1/connection-requests') {
        const auth = requireUser(req);
        const rows = db.prepare(`
          SELECT cr.id, cr.sender_id, cr.receiver_id, cr.message, cr.status, cr.created_at,
            p.user_id, p.name, p.headline, p.company, p.location, p.industry, p.about, p.website, p.visibility, p.updated_at
          FROM connection_requests cr JOIN profiles p ON p.user_id = CASE WHEN cr.sender_id = ? THEN cr.receiver_id ELSE cr.sender_id END
          WHERE (cr.sender_id = ? OR cr.receiver_id = ?) AND cr.status = 'pending'
          ORDER BY cr.created_at DESC
        `).all(auth.userId, auth.userId, auth.userId);
        const unblockedRows = rows.filter((row) => !blockedEitherDirection(auth.userId, row.user_id));
        const received = unblockedRows.filter((row) => row.receiver_id === auth.userId).map((row) => ({ id: row.id, message: row.message, createdAt: row.created_at, member: publicMember(row) }));
        const sent = unblockedRows.filter((row) => row.sender_id === auth.userId).map((row) => ({ id: row.id, message: row.message, createdAt: row.created_at, member: publicMember(row) }));
        return json(res, 200, { data: { received, sent } });
      }

      if (method === 'POST' && url.pathname === '/v1/connection-requests') {
        const auth = requireUser(req);
        const body = await readJson(req);
        const memberId = cleanText(body.memberId, 64);
        if (!memberId || memberId === auth.userId) throw new ApiError(422, 'INVALID_MEMBER', 'Choose another member to connect with.');
        if (blockedEitherDirection(auth.userId, memberId)) throw new ApiError(403, 'MEMBER_UNAVAILABLE', 'This member is unavailable for connection requests.');
        const receiver = getUserAndProfile(db, memberId);
        if (!receiver || !receiver.show_in_discovery) throw new ApiError(404, 'MEMBER_NOT_FOUND', 'Member was not found.');
        if (receiver.visibility === 'connections' && !areConnected(auth.userId, memberId)) throw new ApiError(404, 'MEMBER_NOT_FOUND', 'Member was not found.');
        if (areConnected(auth.userId, memberId)) throw new ApiError(409, 'ALREADY_CONNECTED', 'You are already connected.');
        const pending = db.prepare(`SELECT id, sender_id, receiver_id FROM connection_requests WHERE status = 'pending' AND ((sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?))`).get(auth.userId, memberId, memberId, auth.userId);
        if (pending) throw new ApiError(409, 'REQUEST_EXISTS', pending.sender_id === auth.userId ? 'A request is already pending.' : 'This member has already sent you a request. Open Received requests to respond.');
        const id = randomUUID();
        const now = new Date().toISOString();
        db.prepare('INSERT INTO connection_requests (id, sender_id, receiver_id, status, message, created_at, updated_at) VALUES (?, ?, ?, \'pending\', ?, ?, ?)')
          .run(id, auth.userId, memberId, cleanText(body.message, 500), now, now);
        db.prepare('INSERT INTO audit_events (id, actor_user_id, event_type, subject_id, created_at) VALUES (?, ?, ?, ?, ?)')
          .run(randomUUID(), auth.userId, 'connection.requested', id, now);
        return json(res, 201, { data: { id, status: 'pending', createdAt: now } });
      }

      const requestAction = /^\/v1\/connection-requests\/([0-9a-f-]{36})\/(accept|decline)$/.exec(url.pathname);
      if ((method === 'POST' && requestAction) || (method === 'DELETE' && /^\/v1\/connection-requests\/[0-9a-f-]{36}$/.test(url.pathname))) {
        const auth = requireUser(req);
        const acceptOrDecline = requestAction?.[2] || null;
        const requestId = requestAction?.[1] || url.pathname.split('/').at(-1);
        const row = db.prepare('SELECT * FROM connection_requests WHERE id = ?').get(requestId);
        if (!row || row.status !== 'pending') throw new ApiError(404, 'REQUEST_NOT_FOUND', 'Pending connection request was not found.');
        if (acceptOrDecline) {
          if (row.receiver_id !== auth.userId) throw new ApiError(403, 'NOT_REQUEST_RECIPIENT', 'Only the recipient can respond to this request.');
          const now = new Date().toISOString();
          db.exec('BEGIN IMMEDIATE');
          try {
            const nextStatus = acceptOrDecline === 'accept' ? 'accepted' : 'declined';
            db.prepare('UPDATE connection_requests SET status = ?, updated_at = ? WHERE id = ?').run(nextStatus, now, requestId);
            if (acceptOrDecline === 'accept') {
              db.prepare('INSERT OR IGNORE INTO connections (user_id, connected_user_id, created_at) VALUES (?, ?, ?)').run(row.sender_id, row.receiver_id, now);
              db.prepare('INSERT OR IGNORE INTO connections (user_id, connected_user_id, created_at) VALUES (?, ?, ?)').run(row.receiver_id, row.sender_id, now);
            }
            db.prepare('INSERT INTO audit_events (id, actor_user_id, event_type, subject_id, created_at) VALUES (?, ?, ?, ?, ?)').run(randomUUID(), auth.userId, `connection.${nextStatus}`, requestId, now);
            db.exec('COMMIT');
          } catch (error) { db.exec('ROLLBACK'); throw error; }
          return json(res, 200, { data: { id: requestId, status: acceptOrDecline === 'accept' ? 'accepted' : 'declined' } });
        }
        if (row.sender_id !== auth.userId) throw new ApiError(403, 'NOT_REQUEST_SENDER', 'Only the sender can withdraw this request.');
        db.prepare('UPDATE connection_requests SET status = \'withdrawn\', updated_at = ? WHERE id = ?').run(new Date().toISOString(), requestId);
        return json(res, 200, { data: { id: requestId, status: 'withdrawn' } });
      }

      const removeConnection = /^\/v1\/connections\/([0-9a-f-]{36})$/.exec(url.pathname);
      if (method === 'DELETE' && removeConnection) {
        const auth = requireUser(req);
        const otherId = removeConnection[1];
        const now = new Date().toISOString();
        db.exec('BEGIN IMMEDIATE');
        try {
          db.prepare('DELETE FROM connections WHERE (user_id = ? AND connected_user_id = ?) OR (user_id = ? AND connected_user_id = ?)').run(auth.userId, otherId, otherId, auth.userId);
          db.prepare(`UPDATE connection_requests SET status = 'declined', updated_at = ? WHERE status = 'accepted' AND ((sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?))`).run(now, auth.userId, otherId, otherId, auth.userId);
          db.exec('COMMIT');
        } catch (error) { db.exec('ROLLBACK'); throw error; }
        return json(res, 200, { data: { removed: true } });
      }

      const blockMatch = /^\/v1\/members\/([0-9a-f-]{36})\/block$/.exec(url.pathname);
      if (blockMatch && (method === 'POST' || method === 'DELETE')) {
        const auth = requireUser(req);
        const otherId = blockMatch[1];
        if (otherId === auth.userId || !db.prepare('SELECT 1 FROM users WHERE id = ?').get(otherId)) throw new ApiError(404, 'MEMBER_NOT_FOUND', 'Member was not found.');
        if (method === 'POST') db.prepare('INSERT OR IGNORE INTO blocks (blocker_id, blocked_id, created_at) VALUES (?, ?, ?)').run(auth.userId, otherId, new Date().toISOString());
        else db.prepare('DELETE FROM blocks WHERE blocker_id = ? AND blocked_id = ?').run(auth.userId, otherId);
        db.prepare('DELETE FROM connections WHERE (user_id = ? AND connected_user_id = ?) OR (user_id = ? AND connected_user_id = ?)').run(auth.userId, otherId, otherId, auth.userId);
        db.prepare(`UPDATE connection_requests SET status = 'declined', updated_at = ? WHERE status = 'pending' AND ((sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?))`).run(new Date().toISOString(), auth.userId, otherId, otherId, auth.userId);
        return json(res, 200, { data: { blocked: method === 'POST' } });
      }

      // Direct business messaging is available to accepted connections only.
      if (method === 'GET' && url.pathname === '/v1/conversations') {
        const auth = requireUser(req);
        const rows = db.prepare(`
          SELECT c.id, c.created_at, c.updated_at,
            other.user_id AS other_user_id, other.name AS other_name,
            other.headline AS other_headline, other.company AS other_company,
            other.location AS other_location, other.industry AS other_industry,
            other.about AS other_about, other.website AS other_website,
            other.visibility AS other_visibility, other.updated_at AS other_profile_updated_at,
            mine.last_read_at,
            (SELECT dm.body FROM direct_messages dm WHERE dm.conversation_id = c.id AND dm.deleted_at IS NULL ORDER BY dm.created_at DESC LIMIT 1) AS last_message_body,
            (SELECT dm.sender_user_id FROM direct_messages dm WHERE dm.conversation_id = c.id AND dm.deleted_at IS NULL ORDER BY dm.created_at DESC LIMIT 1) AS last_message_sender_id,
            (SELECT dm.created_at FROM direct_messages dm WHERE dm.conversation_id = c.id AND dm.deleted_at IS NULL ORDER BY dm.created_at DESC LIMIT 1) AS last_message_at,
            (SELECT COUNT(*) FROM direct_messages dm WHERE dm.conversation_id = c.id AND dm.sender_user_id <> ? AND dm.deleted_at IS NULL AND (mine.last_read_at IS NULL OR dm.created_at > mine.last_read_at)) AS unread_count
          FROM direct_conversations c
          JOIN direct_conversation_members mine ON mine.conversation_id = c.id AND mine.user_id = ?
          JOIN direct_conversation_members other_member ON other_member.conversation_id = c.id AND other_member.user_id <> ?
          JOIN profiles other ON other.user_id = other_member.user_id
          ORDER BY COALESCE(last_message_at, c.updated_at) DESC
        `).all(auth.userId, auth.userId, auth.userId);
        const conversations = rows
          .filter((row) => !blockedEitherDirection(auth.userId, row.other_user_id))
          .map((row) => ({
            id: row.id,
            createdAt: row.created_at,
            updatedAt: row.updated_at,
            otherMember: {
              id: row.other_user_id,
              name: row.other_name,
              headline: row.other_headline,
              company: row.other_company,
              location: row.other_location,
              industry: row.other_industry,
              about: row.other_about,
              website: row.other_website,
              visibility: row.other_visibility,
              updatedAt: row.other_profile_updated_at,
            },
            lastMessage: row.last_message_body ? {
              body: row.last_message_body,
              senderUserId: row.last_message_sender_id,
              createdAt: row.last_message_at,
            } : null,
            unreadCount: Number(row.unread_count || 0),
          }));
        return json(res, 200, { data: { conversations, count: conversations.length } });
      }

      if (method === 'POST' && url.pathname === '/v1/conversations') {
        const auth = requireUser(req);
        const body = await readJson(req);
        const memberId = cleanText(body.memberId, 64);
        if (!memberId || memberId === auth.userId) throw new ApiError(422, 'INVALID_MEMBER', 'Choose another member to message.');
        if (blockedEitherDirection(auth.userId, memberId)) throw new ApiError(403, 'MEMBER_UNAVAILABLE', 'This member is unavailable for messaging.');
        const other = getUserAndProfile(db, memberId);
        if (!other || !other.show_in_discovery) throw new ApiError(404, 'MEMBER_NOT_FOUND', 'Member was not found.');
        if (!areConnected(auth.userId, memberId)) throw new ApiError(403, 'CONNECTION_REQUIRED', 'You must be connected before starting a direct conversation.');
        const directKey = [auth.userId, memberId].sort().join(':');
        const now = new Date().toISOString();
        const conversationId = randomUUID();
        db.exec('BEGIN IMMEDIATE');
        try {
          db.prepare('INSERT OR IGNORE INTO direct_conversations (id, direct_key, created_at, updated_at) VALUES (?, ?, ?, ?)')
            .run(conversationId, directKey, now, now);
          const conversation = db.prepare('SELECT id, created_at, updated_at FROM direct_conversations WHERE direct_key = ?').get(directKey);
          db.prepare('INSERT OR IGNORE INTO direct_conversation_members (conversation_id, user_id, joined_at) VALUES (?, ?, ?)')
            .run(conversation.id, auth.userId, now);
          db.prepare('INSERT OR IGNORE INTO direct_conversation_members (conversation_id, user_id, joined_at) VALUES (?, ?, ?)')
            .run(conversation.id, memberId, now);
          db.exec('COMMIT');
          return json(res, 201, { data: { conversation: {
            id: conversation.id,
            createdAt: conversation.created_at,
            updatedAt: conversation.updated_at,
            otherMember: publicMember(other),
          } } });
        } catch (error) {
          db.exec('ROLLBACK');
          throw error;
        }
      }

      const conversationMessagesMatch = /^\/v1\/conversations\/([0-9a-f-]{36})\/messages$/.exec(url.pathname);
      const conversationReadMatch = /^\/v1\/conversations\/([0-9a-f-]{36})\/read$/.exec(url.pathname);
      if (conversationMessagesMatch && (method === 'GET' || method === 'POST')) {
        const auth = requireUser(req);
        const conversationId = conversationMessagesMatch[1];
        const membership = db.prepare(`
          SELECT other.user_id AS other_user_id
          FROM direct_conversation_members mine
          JOIN direct_conversation_members other ON other.conversation_id = mine.conversation_id AND other.user_id <> mine.user_id
          WHERE mine.conversation_id = ? AND mine.user_id = ?
        `).get(conversationId, auth.userId);
        if (!membership) throw new ApiError(404, 'CONVERSATION_NOT_FOUND', 'Conversation was not found.');
        if (blockedEitherDirection(auth.userId, membership.other_user_id)) throw new ApiError(403, 'MEMBER_UNAVAILABLE', 'This conversation is unavailable.');

        if (method === 'GET') {
          const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit') || 50)));
          const rows = db.prepare(`
            SELECT id, sender_user_id, body, created_at, edited_at
            FROM direct_messages
            WHERE conversation_id = ? AND deleted_at IS NULL
            ORDER BY created_at DESC LIMIT ?
          `).all(conversationId, limit).reverse();
          return json(res, 200, { data: { messages: rows.map((row) => ({
            id: row.id,
            senderUserId: row.sender_user_id,
            body: row.body,
            createdAt: row.created_at,
            editedAt: row.edited_at,
          })) } });
        }

        if (!rateLimitMessages(auth.userId)) throw new ApiError(429, 'MESSAGE_RATE_LIMITED', 'You are sending messages too quickly. Please wait a moment.');
        const body = await readJson(req);
        const text = typeof body.body === 'string' ? body.body.trim() : '';
        if (!text || text.length > 5000) throw new ApiError(422, 'INVALID_MESSAGE', 'Message must contain 1–5,000 characters.');
        const now = new Date().toISOString();
        const id = randomUUID();
        db.exec('BEGIN IMMEDIATE');
        try {
          db.prepare('INSERT INTO direct_messages (id, conversation_id, sender_user_id, body, created_at) VALUES (?, ?, ?, ?, ?)')
            .run(id, conversationId, auth.userId, text, now);
          db.prepare('UPDATE direct_conversations SET updated_at = ? WHERE id = ?').run(now, conversationId);
          db.exec('COMMIT');
        } catch (error) {
          db.exec('ROLLBACK');
          throw error;
        }
        return json(res, 201, { data: { message: { id, senderUserId: auth.userId, body: text, createdAt: now, editedAt: null } } });
      }

      if (method === 'POST' && conversationReadMatch) {
        const auth = requireUser(req);
        const conversationId = conversationReadMatch[1];
        const membership = db.prepare('SELECT 1 FROM direct_conversation_members WHERE conversation_id = ? AND user_id = ?').get(conversationId, auth.userId);
        if (!membership) throw new ApiError(404, 'CONVERSATION_NOT_FOUND', 'Conversation was not found.');
        const now = new Date().toISOString();
        db.prepare('UPDATE direct_conversation_members SET last_read_at = ? WHERE conversation_id = ? AND user_id = ?').run(now, conversationId, auth.userId);
        return json(res, 200, { data: { conversationId, lastReadAt: now } });
      }

      const companyResult = await handleCompanyRequest({ method, url, req, db, requireUser, readJson });
      if (companyResult) return json(res, companyResult.status, { data: companyResult.data });

      const eventResult = await handleEventRequest({ method, url, req, db, requireUser, readJson });
      if (eventResult) return json(res, eventResult.status, { data: eventResult.data });

      const b2bResult = await handleB2BRequest({ method, url, req, db, requireUser, readJson });
      if (b2bResult) return json(res, b2bResult.status, { data: b2bResult.data });

      throw new ApiError(404, 'NOT_FOUND', 'The requested API route does not exist.');
    } catch (error) {
      const knownError = error instanceof ApiError || error instanceof B2BApiError || error instanceof EventApiError || error instanceof CompanyApiError;
      const status = knownError ? error.status : 500;
      const code = knownError ? error.code : 'INTERNAL_ERROR';
      const message = knownError ? error.message : 'The server could not complete the request.';
      if (!knownError) console.error(`[${requestId}]`, error);
      return json(res, status, { error: { code, message, requestId } });
    }
  });

  return {
    server,
    db,
    listen() {
      return new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, host, () => {
          server.off('error', reject);
          const address = server.address();
          resolve(address);
        });
      });
    },
    close() {
      return new Promise((resolve, reject) => {
        server.close((error) => {
          try { db.close(); } catch {}
          if (error) reject(error); else resolve();
        });
      });
    },
  };
}
