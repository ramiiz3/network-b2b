import { createHttpTransport } from './httpTransport';

const LOCAL_API_BASE = 'http://127.0.0.1:4000';
const TOKEN_KEY = 'network-account-access-token-v30';
const LEGACY_TOKEN_KEY = 'network-shared-api-token-v24';

export type SharedAuthMode = 'register' | 'login';
export type SharedAuthResult = { accessToken: string; user: { id: string; email: string; createdAt: string }; profile: { name: string; headline: string; company: string; location: string; industry: string; about?: string; website?: string; visibility?: 'public' | 'connections'; showInDiscovery?: boolean } };

export type SharedBusinessProfile = {
  id: string;
  name: string;
  headline: string;
  company: string;
  location: string;
  industry: string;
  email?: string;
  about?: string;
  website?: string;
  visibility?: 'public' | 'connections';
  showInDiscovery?: boolean;
};

export type SharedB2BWorkspace<TOpportunity> = {
  userId: string;
  profile: SharedBusinessProfile;
  opportunities: TOpportunity[];
};

function apiBase(): string {
  const configured = import.meta.env.VITE_NETWORK_API_URL?.trim();
  if (configured) return configured;
  // In a deployed single-origin Hostinger app, the API is served by the same
  // Node process and hostname as the Vite-built frontend.
  return import.meta.env.DEV ? LOCAL_API_BASE : window.location.origin;
}

export function getSharedNetworkAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  // V3.0 keeps the same authenticated identity after a refresh or a new tab.
  // Migrate the previous tab-session token once so existing members stay signed in.
  const stored = window.localStorage.getItem(TOKEN_KEY);
  if (stored) return stored;
  const legacy = window.sessionStorage.getItem(LEGACY_TOKEN_KEY);
  if (legacy) {
    window.localStorage.setItem(TOKEN_KEY, legacy);
    window.sessionStorage.removeItem(LEGACY_TOKEN_KEY);
    return legacy;
  }
  return null;
}


export function hasSharedNetworkSession(): boolean {
  return Boolean(getSharedNetworkAccessToken());
}

/** Authenticate the main application against the same account service used by
 * global search, opportunities, companies, events and shared messaging. */
export async function authenticateNetworkAccount(mode: SharedAuthMode, body: {
  name?: string; email: string; password: string; headline?: string; company?: string;
  location?: string; industry?: string;
}): Promise<SharedAuthResult> {
  const transport = createHttpTransport({ baseUrl: apiBase(), credentials: 'omit', timeoutMs: 12000 });
  const result = await transport.request<{ data: SharedAuthResult }>(`/v1/auth/${mode}`, { method: 'POST', body });
  if (typeof window !== 'undefined') window.localStorage.setItem(TOKEN_KEY, result.data.accessToken);
  return result.data;
}

export async function updateSharedNetworkProfile(profile: {
  name: string; headline: string; company: string; location: string; industry: string;
  about: string; website: string; visibility?: 'public' | 'connections'; showInDiscovery?: boolean;
}): Promise<SharedBusinessProfile> {
  return sharedBusinessRequest<SharedBusinessProfile>('/v1/members/me', { method: 'PATCH', body: profile });
}

export function clearSharedNetworkSession(): void {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(TOKEN_KEY);
    window.sessionStorage.removeItem(LEGACY_TOKEN_KEY);
  }
}

export async function signOutNetworkAccount(): Promise<void> {
  if (!getSharedNetworkAccessToken()) return;
  try {
    await sharedBusinessRequest<{ signedOut: boolean }>('/v1/auth/logout', { method: 'POST' });
  } finally {
    clearSharedNetworkSession();
  }
}


export async function sharedBusinessRequest<T>(
  path: string,
  options: { method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown } = {},
): Promise<T> {
  const token = getSharedNetworkAccessToken();
  if (!token) throw new Error('Sign in through Shared Network before using shared business records.');
  const transport = createHttpTransport({
    baseUrl: apiBase(),
    getAccessToken: () => token,
    credentials: 'omit',
    timeoutMs: 12000,
  });
  const result = await transport.request<{ data: T }>(path, {
    method: options.method || 'GET',
    body: options.body,
  });
  return result.data;
}

export async function loadSharedB2BWorkspace<TOpportunity>(): Promise<SharedB2BWorkspace<TOpportunity>> {
  const [identity, business] = await Promise.all([
    sharedBusinessRequest<{ user: { id: string; email: string }; profile: Omit<SharedBusinessProfile, 'id'> & { user_id?: string } }>('/v1/auth/me'),
    sharedBusinessRequest<{ opportunities: TOpportunity[] }>('/v1/b2b/opportunities'),
  ]);
  const userId = identity.user.id;
  return {
    userId,
    profile: {
      id: userId,
      name: identity.profile.name,
      headline: identity.profile.headline,
      company: identity.profile.company,
      location: identity.profile.location,
      industry: identity.profile.industry,
      email: identity.user.email,
    },
    opportunities: business.opportunities,
  };
}

export type SharedDirectoryPerson = {
  id: string;
  name: string;
  headline: string;
  company: string;
  location: string;
  industry: string;
  about: string;
  website?: string;
  updatedAt?: string;
};

export type SharedDirectoryCompany = {
  id: string;
  name: string;
  tagline: string;
  industry: string;
  companyType: string;
  size: string;
  headquarters: string;
  website: string;
  about: string;
  services: string[];
  founded: string;
  logoUrl: string;
  coverUrl: string;
  verificationStatus: string;
  followers: number;
  ownerUserId: string;
  createdAt: string;
  team: [];
};

export type SharedDirectorySearch = {
  query: string;
  people: SharedDirectoryPerson[];
  companies: SharedDirectoryCompany[];
  events: Array<Record<string, unknown> & { id: string; title: string }>;
  opportunities: Array<Record<string, unknown> & { id: string; title: string; kind: string }>;
  counts: { people: number; companies: number; events: number; opportunities: number };
  provider: 'shared-api';
  authenticated?: boolean;
};


export type SharedConnectionRequest = {
  id: string;
  message: string;
  createdAt: string;
  member: SharedDirectoryPerson;
};

export type SharedConnectionSnapshot = {
  connections: SharedDirectoryPerson[];
  received: SharedConnectionRequest[];
  sent: SharedConnectionRequest[];
  suggestions: SharedDirectoryPerson[];
};

/** Load the current member's connections and both sides of their requests from the server. */
export async function loadSharedConnectionSnapshot(): Promise<SharedConnectionSnapshot> {
  const [connections, requests, directory] = await Promise.all([
    sharedBusinessRequest<{ members: SharedDirectoryPerson[] }>('/v1/connections'),
    sharedBusinessRequest<{ received: SharedConnectionRequest[]; sent: SharedConnectionRequest[] }>('/v1/connection-requests'),
    sharedBusinessRequest<{ members: SharedDirectoryPerson[] }>('/v1/members?limit=50'),
  ]);
  const relatedIds = new Set([
    ...connections.members.map((member) => member.id),
    ...requests.received.map((request) => request.member.id),
    ...requests.sent.map((request) => request.member.id),
  ]);
  return {
    connections: connections.members || [],
    received: requests.received || [],
    sent: requests.sent || [],
    suggestions: (directory.members || []).filter((member) => !relatedIds.has(member.id)),
  };
}

export async function sendSharedConnectionRequest(memberId: string, message = ''): Promise<{ id: string; status: string; createdAt: string }> {
  return sharedBusinessRequest('/v1/connection-requests', { method: 'POST', body: { memberId, message } });
}

export async function respondToSharedConnectionRequest(requestId: string, action: 'accept' | 'decline'): Promise<{ id: string; status: string }> {
  return sharedBusinessRequest(`/v1/connection-requests/${requestId}/${action}`, { method: 'POST' });
}

export async function withdrawSharedConnectionRequest(requestId: string): Promise<{ id: string; status: string }> {
  return sharedBusinessRequest(`/v1/connection-requests/${requestId}`, { method: 'DELETE' });
}

export async function removeSharedConnection(memberId: string): Promise<{ removed: boolean }> {
  return sharedBusinessRequest(`/v1/connections/${memberId}`, { method: 'DELETE' });
}

/** Search the shared business directory. The route is public-safe and can also
 * honour a valid shared-network session for self/connection-only visibility. */
export async function searchSharedDirectory(query: string, limit = 12): Promise<SharedDirectorySearch> {
  const token = getSharedNetworkAccessToken();
  const transport = createHttpTransport({
    baseUrl: apiBase(),
    getAccessToken: () => token,
    credentials: 'omit',
    timeoutMs: 12000,
  });
  const result = await transport.request<{ data: SharedDirectorySearch }>('/v1/search', {
    method: 'GET',
    query: { q: query, limit },
  });
  return result.data;
}
