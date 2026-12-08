import { randomUUID } from 'node:crypto';

const VERIFICATION = new Set(['not_requested', 'pending_review', 'verified', 'needs_info', 'rejected', 'suspended']);
const COMPANY_ROLES = new Set(['Admin', 'Member']);

export class CompanyApiError extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}
function fail(status, code, message) { throw new CompanyApiError(status, code, message); }
function clean(value, max = 500) { return typeof value === 'string' ? value.trim().slice(0, max) : ''; }
function emailValid(value) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value); }
function jsonArray(value) { try { const result = JSON.parse(value || '[]'); return Array.isArray(result) ? result : []; } catch { return []; } }
function initials(value) { return clean(value, 100).split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase() || '').join(''); }
function ownerOrAdmin(db, companyId, userId) {
  const member = db.prepare('SELECT role FROM company_team_members WHERE company_id = ? AND user_id = ? AND status = ?').get(companyId, userId, 'active');
  return member && ['Owner', 'Admin'].includes(member.role);
}
function companyFor(db, row, viewerId) {
  const viewerIsOwner = row.owner_user_id === viewerId || Boolean(db.prepare("SELECT 1 FROM company_team_members WHERE company_id = ? AND user_id = ? AND role IN ('Owner','Admin') AND status = 'active'").get(row.id, viewerId));
  const team = db.prepare(`SELECT id, user_id, name, title, email, role, status FROM company_team_members WHERE company_id = ? AND (? = 1 OR status = 'active') ORDER BY CASE role WHEN 'Owner' THEN 0 WHEN 'Admin' THEN 1 ELSE 2 END, created_at`).all(row.id, viewerIsOwner ? 1 : 0).map((member) => ({
    id: member.id, userId: member.user_id || undefined, name: member.name, title: member.title,
    email: viewerIsOwner ? member.email : '', role: member.role, status: member.status,
    initials: initials(member.name), tone: 'blue',
  }));
  return {
    id: row.id, name: row.name, tagline: row.tagline, industry: row.industry, companyType: row.company_type,
    size: row.size, headquarters: row.headquarters, website: row.website, contactEmail: row.contact_email,
    about: row.about, services: jsonArray(row.services_json), founded: row.founded, logoUrl: row.logo_url,
    coverUrl: row.cover_url, verificationStatus: row.verification_status, verificationEmail: viewerIsOwner ? row.verification_email : '',
    verificationNote: viewerIsOwner ? row.verification_note : '', verifiedAt: row.verified_at || undefined,
    followers: db.prepare('SELECT COUNT(*) AS count FROM company_followers WHERE company_id = ?').get(row.id).count,
    ownerUserId: row.owner_user_id, createdAt: row.created_at, updatedAt: row.updated_at,
    team, viewerIsOwner, isFollowing: Boolean(db.prepare('SELECT 1 FROM company_followers WHERE company_id = ? AND user_id = ?').get(row.id, viewerId)),
  };
}
function validate(body, current = {}) {
  const next = {
    name: Object.hasOwn(body, 'name') ? clean(body.name, 140) : current.name || '',
    tagline: Object.hasOwn(body, 'tagline') ? clean(body.tagline, 220) : current.tagline || '',
    industry: Object.hasOwn(body, 'industry') ? clean(body.industry, 100) : current.industry || '',
    companyType: Object.hasOwn(body, 'companyType') ? clean(body.companyType, 80) : current.company_type || current.companyType || 'Private company',
    size: Object.hasOwn(body, 'size') ? clean(body.size, 60) : current.size || '1–10 employees',
    headquarters: Object.hasOwn(body, 'headquarters') ? clean(body.headquarters, 160) : current.headquarters || '',
    website: Object.hasOwn(body, 'website') ? clean(body.website, 260) : current.website || '',
    contactEmail: Object.hasOwn(body, 'contactEmail') ? clean(body.contactEmail, 254).toLowerCase() : current.contact_email || current.contactEmail || '',
    about: Object.hasOwn(body, 'about') ? clean(body.about, 5000) : current.about || '',
    services: Object.hasOwn(body, 'services') ? (Array.isArray(body.services) ? body.services.map((item) => clean(item, 100)).filter(Boolean).slice(0, 30) : undefined) : jsonArray(current.services_json),
    founded: Object.hasOwn(body, 'founded') ? clean(body.founded, 10) : current.founded || '',
    logoUrl: Object.hasOwn(body, 'logoUrl') ? clean(body.logoUrl, 2000) : current.logo_url || current.logoUrl || '',
    coverUrl: Object.hasOwn(body, 'coverUrl') ? clean(body.coverUrl, 4000) : current.cover_url || current.coverUrl || '',
  };
  if (next.name.length < 2 || !next.industry || !next.headquarters || next.about.length < 10) fail(422, 'INVALID_COMPANY', 'Company name, industry, headquarters and a description of at least 10 characters are required.');
  if (next.contactEmail && !emailValid(next.contactEmail)) fail(422, 'INVALID_EMAIL', 'Enter a valid company contact email.');
  if (next.website) {
    try { const parsed = new URL(/^https?:\/\//i.test(next.website) ? next.website : `https://${next.website}`); if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('bad url'); next.website = parsed.toString().replace(/\/$/, ''); }
    catch { fail(422, 'INVALID_WEBSITE', 'Enter a valid company website.'); }
  }
  if (!Array.isArray(next.services)) fail(422, 'INVALID_SERVICES', 'Services must be a list of text values.');
  return next;
}

export async function handleCompanyRequest({ method, url, req, db, requireUser, readJson }) {
  const path = url.pathname;
  if (!path.startsWith('/v1/companies')) return null;
  const auth = requireUser(req);
  const now = () => new Date().toISOString();

  if (path === '/v1/companies' && method === 'GET') {
    const rows = db.prepare('SELECT * FROM companies ORDER BY updated_at DESC, name COLLATE NOCASE').all();
    return { status: 200, data: { companies: rows.map((row) => companyFor(db, row, auth.userId)) } };
  }
  if (path === '/v1/companies' && method === 'POST') {
    const body = await readJson(req); const company = validate(body); const id = randomUUID(); const createdAt = now();
    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare(`INSERT INTO companies (id, owner_user_id, name, tagline, industry, company_type, size, headquarters, website, contact_email, about, services_json, founded, logo_url, cover_url, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(id, auth.userId, company.name, company.tagline, company.industry, company.companyType, company.size, company.headquarters, company.website, company.contactEmail, company.about, JSON.stringify(company.services), company.founded, company.logoUrl, company.coverUrl, createdAt, createdAt);
      const profile = db.prepare('SELECT name, headline, email FROM profiles JOIN users ON users.id = profiles.user_id WHERE user_id = ?').get(auth.userId);
      db.prepare(`INSERT INTO company_team_members (id, company_id, user_id, name, title, email, role, status, created_at) VALUES (?, ?, ?, ?, ?, ?, 'Owner', 'active', ?)`).run(randomUUID(), id, auth.userId, profile?.name || 'Company owner', profile?.headline || 'Owner', profile?.email || '', createdAt);
      db.prepare('INSERT INTO audit_events (id, actor_user_id, event_type, subject_id, created_at) VALUES (?, ?, ?, ?, ?)').run(randomUUID(), auth.userId, 'company.created', id, createdAt);
      db.exec('COMMIT');
    } catch (error) { db.exec('ROLLBACK'); throw error; }
    return { status: 201, data: { company: companyFor(db, db.prepare('SELECT * FROM companies WHERE id = ?').get(id), auth.userId) } };
  }

  const match = /^\/v1\/companies\/([0-9a-f-]{36})(?:\/(follow|team|verification)(?:\/([0-9a-f-]{36}))?)?$/.exec(path);
  if (!match) return null;
  const [, id, action, childId] = match;
  const row = db.prepare('SELECT * FROM companies WHERE id = ?').get(id);
  if (!row) fail(404, 'COMPANY_NOT_FOUND', 'Company was not found.');
  if (!action && method === 'GET') return { status: 200, data: { company: companyFor(db, row, auth.userId) } };
  if (!action && method === 'PATCH') {
    if (!ownerOrAdmin(db, id, auth.userId)) fail(403, 'COMPANY_FORBIDDEN', 'Only an organisation owner or admin can edit this company page.');
    const body = await readJson(req); const company = validate(body, row); const updatedAt = now();
    db.prepare(`UPDATE companies SET name=?, tagline=?, industry=?, company_type=?, size=?, headquarters=?, website=?, contact_email=?, about=?, services_json=?, founded=?, logo_url=?, cover_url=?, updated_at=? WHERE id=?`)
      .run(company.name, company.tagline, company.industry, company.companyType, company.size, company.headquarters, company.website, company.contactEmail, company.about, JSON.stringify(company.services), company.founded, company.logoUrl, company.coverUrl, updatedAt, id);
    db.prepare('INSERT INTO audit_events (id, actor_user_id, event_type, subject_id, created_at) VALUES (?, ?, ?, ?, ?)').run(randomUUID(), auth.userId, 'company.updated', id, updatedAt);
    return { status: 200, data: { company: companyFor(db, db.prepare('SELECT * FROM companies WHERE id = ?').get(id), auth.userId) } };
  }
  if (action === 'follow' && (method === 'POST' || method === 'DELETE')) {
    if (method === 'POST') db.prepare('INSERT OR IGNORE INTO company_followers (company_id, user_id, created_at) VALUES (?, ?, ?)').run(id, auth.userId, now());
    else db.prepare('DELETE FROM company_followers WHERE company_id = ? AND user_id = ?').run(id, auth.userId);
    return { status: 200, data: { company: companyFor(db, db.prepare('SELECT * FROM companies WHERE id = ?').get(id), auth.userId) } };
  }
  if (action === 'team' && method === 'POST') {
    if (!ownerOrAdmin(db, id, auth.userId)) fail(403, 'COMPANY_FORBIDDEN', 'Only an organisation owner or admin can manage its team.');
    const body = await readJson(req); const name = clean(body.name, 100); const title = clean(body.title, 120); const email = clean(body.email, 254).toLowerCase(); const role = clean(body.role || 'Member', 20);
    if (name.length < 2 || !title || !emailValid(email) || !COMPANY_ROLES.has(role)) fail(422, 'INVALID_TEAM_MEMBER', 'Enter a valid name, job title, work email and team role.');
    const target = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (target && db.prepare('SELECT 1 FROM company_team_members WHERE company_id = ? AND user_id = ?').get(id, target.id)) fail(409, 'TEAM_MEMBER_EXISTS', 'This person is already listed in the company team.');
    const memberId = randomUUID(); const createdAt = now();
    db.prepare(`INSERT INTO company_team_members (id, company_id, user_id, name, title, email, role, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(memberId, id, target?.id || null, name, title, email, role, target ? 'active' : 'invited', createdAt);
    return { status: 201, data: { company: companyFor(db, db.prepare('SELECT * FROM companies WHERE id = ?').get(id), auth.userId), invitationSent: false, memberStatus: target ? 'active' : 'invited' } };
  }
  if (action === 'team' && childId && method === 'DELETE') {
    if (!ownerOrAdmin(db, id, auth.userId)) fail(403, 'COMPANY_FORBIDDEN', 'Only an organisation owner or admin can manage its team.');
    const member = db.prepare('SELECT role FROM company_team_members WHERE id = ? AND company_id = ?').get(childId, id);
    if (!member) fail(404, 'TEAM_MEMBER_NOT_FOUND', 'Team member was not found.');
    if (member.role === 'Owner') fail(409, 'OWNER_CANNOT_BE_REMOVED', 'The company owner cannot be removed from the company team.');
    db.prepare('DELETE FROM company_team_members WHERE id = ? AND company_id = ?').run(childId, id);
    return { status: 200, data: { company: companyFor(db, db.prepare('SELECT * FROM companies WHERE id = ?').get(id), auth.userId) } };
  }
  if (action === 'verification' && method === 'POST') {
    if (!ownerOrAdmin(db, id, auth.userId)) fail(403, 'COMPANY_FORBIDDEN', 'Only an organisation owner or admin can request verification.');
    const body = await readJson(req); const email = clean(body.email, 254).toLowerCase(); const note = clean(body.note, 2000);
    if (!emailValid(email)) fail(422, 'INVALID_EMAIL', 'Enter a valid company-domain contact email.');
    const submittedAt = now(); const requestId = randomUUID();
    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare(`INSERT INTO company_verification_requests (id, company_id, submitted_by, verification_email, evidence_note, status, submitted_at) VALUES (?, ?, ?, ?, ?, 'pending_review', ?)`).run(requestId, id, auth.userId, email, note, submittedAt);
      db.prepare("UPDATE companies SET verification_status='pending_review', verification_email=?, verification_note=?, updated_at=? WHERE id=?").run(email, note || 'Awaiting independent organisation evidence review.', submittedAt, id);
      db.prepare('INSERT INTO audit_events (id, actor_user_id, event_type, subject_id, created_at) VALUES (?, ?, ?, ?, ?)').run(randomUUID(), auth.userId, 'company.verification_requested', id, submittedAt);
      db.exec('COMMIT');
    } catch (error) { db.exec('ROLLBACK'); throw error; }
    return { status: 201, data: { company: companyFor(db, db.prepare('SELECT * FROM companies WHERE id = ?').get(id), auth.userId), requestId, status: 'pending_review' } };
  }
  fail(405, 'METHOD_NOT_ALLOWED', 'This company operation is not supported.');
}
