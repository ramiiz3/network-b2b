import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApiServer } from './server.mjs';

const tempDir = mkdtempSync(join(tmpdir(), 'network-companies-v28-'));
const app = createApiServer({ databasePath: join(tempDir, 'test.sqlite'), host: '127.0.0.1', port: 0 });
let baseUrl = '';
async function api(path, { method = 'GET', body, token, expected = 200 } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const payload = await response.json();
  assert.equal(response.status, expected, `${method} ${path}: ${JSON.stringify(payload)}`);
  return payload.data ?? payload.error;
}

test('V2.8 shared company pages, ownership, team, follows and verification requests', async (t) => {
  const address = await app.listen(); baseUrl = `http://127.0.0.1:${address.port}`;
  t.after(async () => { await app.close(); rmSync(tempDir, { recursive: true, force: true }); });

  const owner = await api('/v1/auth/register', { method: 'POST', expected: 201, body: {
    name: 'Avery Founder', email: 'founder@northstar.example', password: 'FounderStrong1!',
    headline: 'Founder & CEO', company: 'Northstar', location: 'Dubai, UAE', industry: 'Technology',
  } });
  const member = await api('/v1/auth/register', { method: 'POST', expected: 201, body: {
    name: 'Jordan Buyer', email: 'buyer@precision.example', password: 'BuyerStrong123!',
    headline: 'Procurement Director', company: 'Precision Trading', location: 'Riyadh, Saudi Arabia', industry: 'Manufacturing',
  } });
  const stranger = await api('/v1/auth/register', { method: 'POST', expected: 201, body: {
    name: 'Taylor Stranger', email: 'stranger@example.test', password: 'StrangerStrong1!',
  } });

  const created = await api('/v1/companies', { method: 'POST', token: owner.accessToken, expected: 201, body: {
    name: 'Northstar Industrial Systems', tagline: 'Industrial technology for modern supply chains', industry: 'Manufacturing',
    companyType: 'Private company', size: '51–200 employees', headquarters: 'Dubai, UAE', website: 'northstar.example',
    contactEmail: 'hello@northstar.example', about: 'A manufacturer and distributor of industrial automation systems.',
    services: ['Industrial automation', 'Bulk supply', 'Maintenance'], founded: '2018', logoUrl: '', coverUrl: '',
  } });
  const companyId = created.company.id;
  assert.equal(created.company.viewerIsOwner, true);
  assert.equal(created.company.team[0].role, 'Owner');
  const globalCompanySearch = await api('/v1/search?q=Northstar Industrial');
  assert.equal(globalCompanySearch.counts.companies, 1, 'Global search should index shared company pages');
  assert.equal(globalCompanySearch.companies[0].id, companyId);
  assert.equal('contactEmail' in globalCompanySearch.companies[0], false, 'Public company search must not expose private contact email');

  const publicView = await api(`/v1/companies/${companyId}`, { token: member.accessToken });
  assert.equal(publicView.company.name, 'Northstar Industrial Systems');
  assert.equal(publicView.company.team[0].email, '', 'non-admin members must not see team emails');
  await api(`/v1/companies/${companyId}`, { method: 'PATCH', token: member.accessToken, expected: 403, body: { tagline: 'Hijacked' } });
  await api(`/v1/companies/${companyId}/team`, { method: 'POST', token: member.accessToken, expected: 403, body: { name: 'Someone', title: 'Director', email: 'person@example.test', role: 'Admin' } });

  const follow = await api(`/v1/companies/${companyId}/follow`, { method: 'POST', token: member.accessToken });
  assert.equal(follow.company.followers, 1);
  assert.equal(follow.company.isFollowing, true);
  const unfollow = await api(`/v1/companies/${companyId}/follow`, { method: 'DELETE', token: member.accessToken });
  assert.equal(unfollow.company.followers, 0);

  const team = await api(`/v1/companies/${companyId}/team`, { method: 'POST', token: owner.accessToken, expected: 201, body: {
    name: 'Jordan Buyer', title: 'Procurement Director', email: 'buyer@precision.example', role: 'Member',
  } });
  assert.equal(team.memberStatus, 'active');
  assert.equal(team.company.team.length, 2);
  const invite = await api(`/v1/companies/${companyId}/team`, { method: 'POST', token: owner.accessToken, expected: 201, body: {
    name: 'Riley Operations', title: 'Operations Manager', email: 'riley@northstar.example', role: 'Admin',
  } });
  assert.equal(invite.memberStatus, 'invited');
  const inviteId = invite.company.team.find((item) => item.email === 'riley@northstar.example').id;
  const publicAfterInvite = await api(`/v1/companies/${companyId}`, { token: stranger.accessToken });
  assert.equal(publicAfterInvite.company.team.some((item) => item.name === 'Riley Operations'), false, 'pending invitations are owner/admin-only');
  await api(`/v1/companies/${companyId}/team/${inviteId}`, { method: 'DELETE', token: owner.accessToken });

  const edited = await api(`/v1/companies/${companyId}`, { method: 'PATCH', token: owner.accessToken, body: { tagline: 'Updated company tagline' } });
  assert.equal(edited.company.tagline, 'Updated company tagline');

  const verification = await api(`/v1/companies/${companyId}/verification`, { method: 'POST', token: owner.accessToken, expected: 201, body: {
    email: 'legal@northstar.example', note: 'Company registry information is available for review.',
  } });
  assert.equal(verification.status, 'pending_review');
  assert.equal(verification.company.verificationStatus, 'pending_review');
  assert.notEqual(verification.company.verificationStatus, 'verified');
  await api(`/v1/companies/${companyId}/verification`, { method: 'POST', token: stranger.accessToken, expected: 403, body: { email: 'x@example.test' } });
  await api(`/v1/companies/${companyId}/team/${team.company.team[0].id}`, { method: 'DELETE', token: owner.accessToken, expected: 409 });

  const directory = await api('/v1/companies', { token: stranger.accessToken });
  assert.equal(directory.companies.length, 1);
  assert.equal(directory.companies[0].followers, 0);
});
