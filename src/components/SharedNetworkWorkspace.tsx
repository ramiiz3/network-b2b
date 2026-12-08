import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight, Check, CheckCircle2, Clock3, Globe2, Link2,
  LockKeyhole, LogOut, MessageSquare, RefreshCw, Search, Send,
  ShieldCheck, UserPlus, Users, X,
} from 'lucide-react';
import { createHttpTransport } from '../services/httpTransport';

type SharedProfile = {
  id: string;
  name: string;
  headline: string;
  company: string;
  location: string;
  industry: string;
  about: string;
  website: string;
  visibility: 'public' | 'connections';
  showInDiscovery: boolean;
  updatedAt: string;
};
type SharedUser = { id: string; email: string; createdAt: string };
type Member = SharedProfile;
type ConnectionRequest = { id: string; message: string; createdAt: string; member: Member };
type SharedDirectMessage = { id: string; senderUserId: string; body: string; createdAt: string; editedAt?: string | null };
type SharedConversation = {
  id: string;
  createdAt: string;
  updatedAt: string;
  otherMember: Member;
  lastMessage: { body: string; senderUserId: string; createdAt: string } | null;
  unreadCount: number;
};
type ApiEnvelope<T> = { data: T };

const API_BASE = import.meta.env.VITE_NETWORK_API_URL?.trim() || (import.meta.env.DEV ? 'http://127.0.0.1:4000' : window.location.origin);
const TOKEN_KEY = 'network-shared-api-token-v24';

async function requestApi<T>(path: string, options: { method?: string; body?: unknown; token?: string | null; query?: Record<string, string | number | boolean | null | undefined> } = {}): Promise<T> {
  const transport = createHttpTransport({
    baseUrl: API_BASE,
    getAccessToken: () => options.token === undefined
      ? (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(TOKEN_KEY) : null)
      : options.token,
    credentials: 'omit',
    timeoutMs: 10000,
  });
  const payload = await transport.request<ApiEnvelope<T>>(path, {
    method: (options.method || 'GET') as 'GET' | 'POST' | 'PATCH' | 'DELETE',
    body: options.body,
    query: options.query,
  });
  return payload.data;
}

function initials(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() || '').join('') || 'U';
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date);
}

export function SharedNetworkWorkspace() {
  const [token, setToken] = useState<string | null>(() => typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(TOKEN_KEY) : null);
  const [user, setUser] = useState<SharedUser | null>(null);
  const [profile, setProfile] = useState<SharedProfile | null>(null);
  const [authMode, setAuthMode] = useState<'signin' | 'register'>('register');
  const [tab, setTab] = useState<'discover' | 'received' | 'sent' | 'connections' | 'messages' | 'profile'>('discover');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [headline, setHeadline] = useState('');
  const [company, setCompany] = useState('');
  const [location, setLocation] = useState('');
  const [industry, setIndustry] = useState('Technology');
  const [about, setAbout] = useState('');
  const [website, setWebsite] = useState('');
  const [visibility, setVisibility] = useState<'public' | 'connections'>('public');
  const [showInDiscovery, setShowInDiscovery] = useState(true);
  const [query, setQuery] = useState('');
  const [members, setMembers] = useState<Member[]>([]);
  const [received, setReceived] = useState<ConnectionRequest[]>([]);
  const [sent, setSent] = useState<ConnectionRequest[]>([]);
  const [connections, setConnections] = useState<Member[]>([]);
  const [conversations, setConversations] = useState<SharedConversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [threadMessages, setThreadMessages] = useState<SharedDirectMessage[]>([]);
  const [draftMessage, setDraftMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [serverReady, setServerReady] = useState<boolean | null>(null);

  const setSuccess = (text: string) => { setError(''); setMessage(text); };
  const setFailure = (reason: unknown) => { setMessage(''); setError(reason instanceof Error ? reason.message : 'Something went wrong.'); };

  const loadWorkspace = useCallback(async (accessToken: string) => {
    const [me, directory, requestData, connectionData] = await Promise.all([
      requestApi<{ user: SharedUser; profile: SharedProfile }>('/v1/auth/me', { token: accessToken }),
      requestApi<{ members: Member[]; count: number }>('/v1/members?limit=50', { token: accessToken }),
      requestApi<{ received: ConnectionRequest[]; sent: ConnectionRequest[] }>('/v1/connection-requests', { token: accessToken }),
      requestApi<{ members: Member[]; count: number }>('/v1/connections', { token: accessToken }),
      requestApi<{ conversations: SharedConversation[]; count: number }>('/v1/conversations', { token: accessToken }),
    ]);
    setUser(me.user);
    setProfile(me.profile);
    setName(me.profile.name);
    setHeadline(me.profile.headline);
    setCompany(me.profile.company);
    setLocation(me.profile.location);
    setIndustry(me.profile.industry || 'Technology');
    setAbout(me.profile.about);
    setWebsite(me.profile.website);
    setVisibility(me.profile.visibility);
    setShowInDiscovery(me.profile.showInDiscovery);
    setMembers(directory.members);
    setReceived(requestData.received);
    setSent(requestData.sent);
    setConnections(connectionData.members);
    setConversations((await requestApi<{ conversations: SharedConversation[]; count: number }>('/v1/conversations', { token: accessToken })).conversations);
    setServerReady(true);
  }, []);

  const refresh = useCallback(async (accessToken = token) => {
    if (!accessToken) return;
    setBusy(true);
    try {
      await loadWorkspace(accessToken);
      setError('');
    } catch (reason) {
      setFailure(reason);
      if (reason instanceof Error && /session|sign in|expired/i.test(reason.message)) {
        sessionStorage.removeItem(TOKEN_KEY);
        setToken(null);
        setUser(null);
        setProfile(null);
      }
    } finally {
      setBusy(false);
    }
  }, [loadWorkspace, token]);

  useEffect(() => {
    let alive = true;
    requestApi<{ status: string }>('/health/ready', { token: null })
      .then(() => { if (alive) setServerReady(true); })
      .catch(() => { if (alive) setServerReady(false); });
    if (token) void refresh(token);
    return () => { alive = false; };
  }, []); // Initial API check and session restore only.

  const authenticate = async () => {
    setBusy(true); setError(''); setMessage('');
    try {
      const route = authMode === 'register' ? '/v1/auth/register' : '/v1/auth/login';
      const body = authMode === 'register'
        ? { name, email, password, headline, company, location, industry }
        : { email, password };
      const result = await requestApi<{ accessToken: string; user: SharedUser; profile: SharedProfile }>(route, { method: 'POST', body, token: null });
      sessionStorage.setItem(TOKEN_KEY, result.accessToken);
      setToken(result.accessToken);
      await loadWorkspace(result.accessToken);
      setTab('discover');
      setSuccess(authMode === 'register' ? 'Your shared-network account has been created.' : 'Signed in to the shared network.');
    } catch (reason) {
      setFailure(reason);
    } finally {
      setBusy(false);
    }
  };

  const signOut = async () => {
    setBusy(true);
    try { await requestApi('/v1/auth/logout', { method: 'POST' }); } catch { /* Clear the local token even if the server is offline. */ }
    sessionStorage.removeItem(TOKEN_KEY);
    setToken(null); setUser(null); setProfile(null); setMembers([]); setConnections([]); setReceived([]); setSent([]); setConversations([]); setActiveConversationId(null); setThreadMessages([]);
    setSuccess('Signed out of the shared network.'); setBusy(false);
  };

  const searchMembers = async () => {
    if (!token) return;
    setBusy(true);
    try {
      const result = await requestApi<{ members: Member[] }>('/v1/members', { query: { q: query, limit: 50 } });
      setMembers(result.members); setError('');
    } catch (reason) { setFailure(reason); }
    finally { setBusy(false); }
  };

  const updateProfile = async () => {
    if (!token) return;
    setBusy(true);
    try {
      await requestApi<SharedProfile>('/v1/members/me', { method: 'PATCH', body: { name, headline, company, location, industry, about, website, visibility, showInDiscovery } });
      await refresh(token); setSuccess('Your shared profile has been updated.');
    } catch (reason) { setFailure(reason); }
    finally { setBusy(false); }
  };

  const sendRequest = async (memberId: string) => {
    setBusy(true);
    try { await requestApi('/v1/connection-requests', { method: 'POST', body: { memberId } }); await refresh(token); setSuccess('Connection request sent.'); }
    catch (reason) { setFailure(reason); }
    finally { setBusy(false); }
  };
  const respondRequest = async (requestId: string, action: 'accept' | 'decline') => {
    setBusy(true);
    try { await requestApi(`/v1/connection-requests/${requestId}/${action}`, { method: 'POST' }); await refresh(token); setSuccess(action === 'accept' ? 'Connection accepted.' : 'Request declined.'); }
    catch (reason) { setFailure(reason); }
    finally { setBusy(false); }
  };
  const withdrawRequest = async (requestId: string) => {
    setBusy(true);
    try { await requestApi(`/v1/connection-requests/${requestId}`, { method: 'DELETE' }); await refresh(token); setSuccess('Connection request withdrawn.'); }
    catch (reason) { setFailure(reason); }
    finally { setBusy(false); }
  };
  const removeConnection = async (memberId: string) => {
    setBusy(true);
    try { await requestApi(`/v1/connections/${memberId}`, { method: 'DELETE' }); await refresh(token); setSuccess('Connection removed.'); }
    catch (reason) { setFailure(reason); }
    finally { setBusy(false); }
  };
  const blockMember = async (memberId: string) => {
    setBusy(true);
    try { await requestApi(`/v1/members/${memberId}/block`, { method: 'POST' }); await refresh(token); setSuccess('Member blocked.'); }
    catch (reason) { setFailure(reason); }
    finally { setBusy(false); }
  };

  const reloadConversations = async (accessToken = token) => {
    if (!accessToken) return;
    const result = await requestApi<{ conversations: SharedConversation[]; count: number }>('/v1/conversations', { token: accessToken });
    setConversations(result.conversations);
  };

  const openConversation = async (conversationId: string) => {
    if (!token) return;
    setBusy(true);
    try {
      const result = await requestApi<{ messages: SharedDirectMessage[] }>(`/v1/conversations/${conversationId}/messages`, { token });
      await requestApi(`/v1/conversations/${conversationId}/read`, { method: 'POST', token });
      setActiveConversationId(conversationId);
      setThreadMessages(result.messages);
      await reloadConversations(token);
      setError('');
    } catch (reason) { setFailure(reason); }
    finally { setBusy(false); }
  };

  const startConversation = async (memberId: string) => {
    if (!token) return;
    setBusy(true);
    try {
      const result = await requestApi<{ conversation: { id: string } }>('/v1/conversations', { method: 'POST', body: { memberId }, token });
      await reloadConversations(token);
      setTab('messages');
      const thread = await requestApi<{ messages: SharedDirectMessage[] }>(`/v1/conversations/${result.conversation.id}/messages`, { token });
      await requestApi(`/v1/conversations/${result.conversation.id}/read`, { method: 'POST', token });
      setActiveConversationId(result.conversation.id);
      setThreadMessages(thread.messages);
      setSuccess('Business conversation opened.');
    } catch (reason) { setFailure(reason); }
    finally { setBusy(false); }
  };

  const sendDirectMessage = async () => {
    if (!token || !activeConversationId || !draftMessage.trim()) return;
    setBusy(true);
    try {
      const result = await requestApi<{ message: SharedDirectMessage }>(`/v1/conversations/${activeConversationId}/messages`, { method: 'POST', body: { body: draftMessage.trim() }, token });
      setThreadMessages((current) => [...current, result.message]);
      setDraftMessage('');
      await reloadConversations(token);
      setSuccess('Message sent.');
    } catch (reason) { setFailure(reason); }
    finally { setBusy(false); }
  };

  const refreshActiveThread = async () => {
    if (!token || !activeConversationId) return;
    try {
      const result = await requestApi<{ messages: SharedDirectMessage[] }>(`/v1/conversations/${activeConversationId}/messages`, { token });
      setThreadMessages(result.messages);
      await requestApi(`/v1/conversations/${activeConversationId}/read`, { method: 'POST', token });
      await reloadConversations(token);
    } catch (reason) { setFailure(reason); }
  };

  useEffect(() => {
    if (!token || tab !== 'messages') return undefined;
    const timer = window.setInterval(() => {
      void reloadConversations(token);
      if (activeConversationId) void refreshActiveThread();
    }, 8000);
    return () => window.clearInterval(timer);
  }, [token, tab, activeConversationId]);

  const sentIds = useMemo(() => new Set(sent.map((item) => item.member.id)), [sent]);
  const connectedIds = useMemo(() => new Set(connections.map((item) => item.id)), [connections]);
  const receivedIds = useMemo(() => new Set(received.map((item) => item.member.id)), [received]);
  const activeConversation = useMemo(() => conversations.find((item) => item.id === activeConversationId) || null, [conversations, activeConversationId]);

  return (
    <section className="shared-network-page">
      <div className="shared-network-heading">
        <div>
          <span className="eyebrow">V2.9.1 · SHARED BUSINESS NETWORK</span>
          <h1>Meet the live network.</h1>
          <p>Real accounts, shared profiles and server-managed connection requests. This local API is shared by browser sessions using this development server.</p>
        </div>
        <div className={`shared-api-status ${serverReady ? 'is-ready' : 'is-offline'}`}><span/>{serverReady ? 'API online' : 'API offline'}</div>
      </div>

      <div className="shared-network-notice"><ShieldCheck size={17}/><div><strong>Shared account workspace</strong><span>This workspace uses a server-managed account and shared database. Your original local demo account and content remain available separately.</span></div></div>
      {serverReady === false && <div className="shared-network-server-help"><strong>Shared network API is not running yet.</strong><span>From your project folder, restart both services with the V2.9.1 launcher:</span><code>./START-LOCAL-V2.9.1.command</code><small>The launcher selects a free API/frontend port and configures the frontend to use the correct API URL.</small></div>}
      {error && <div className="shared-network-alert error"><X size={16}/>{error}</div>}
      {message && <div className="shared-network-alert success"><CheckCircle2 size={16}/>{message}<button onClick={() => setMessage('')} aria-label="Dismiss message"><X size={14}/></button></div>}

      {!user ? (
        <div className="shared-auth-layout">
          <div className="shared-auth-copy">
            <div className="shared-auth-icon"><Globe2 size={25}/></div>
            <h2>A network that is shared, not simulated.</h2>
            <p>Create an account here, then open the app in another browser or private window and register a second member. Both accounts will use the same API database.</p>
            <div className="shared-auth-points"><span><LockKeyhole size={15}/> Passwords are hashed on the server</span><span><Users size={15}/> Members are stored in one shared database</span><span><Link2 size={15}/> Connections are mutual server records</span></div>
          </div>
          <div className="shared-auth-card">
            <div className="shared-auth-tabs"><button className={authMode === 'register' ? 'active' : ''} onClick={() => setAuthMode('register')}>Create account</button><button className={authMode === 'signin' ? 'active' : ''} onClick={() => setAuthMode('signin')}>Sign in</button></div>
            {authMode === 'register' && <>
              <label>Full name<input value={name} onChange={(event) => setName(event.target.value)} placeholder="Your name" autoComplete="name"/></label>
              <label>Professional headline<input value={headline} onChange={(event) => setHeadline(event.target.value)} placeholder="Founder, Consultant, Engineer..."/></label>
              <div className="shared-auth-grid"><label>Company<input value={company} onChange={(event) => setCompany(event.target.value)} placeholder="Company or Independent"/></label><label>Industry<input value={industry} onChange={(event) => setIndustry(event.target.value)} placeholder="Technology"/></label></div>
              <label>City and country<input value={location} onChange={(event) => setLocation(event.target.value)} placeholder="e.g. Dubai, UAE"/></label>
            </>}
            <label>Email address<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" autoComplete="email"/></label>
            <label>Password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 10 characters" autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}/></label>
            <button className="button button-primary shared-auth-submit" onClick={() => void authenticate()} disabled={busy || !email.trim() || password.length < 10 || (authMode === 'register' && name.trim().length < 2)}>{busy ? 'Please wait…' : authMode === 'register' ? 'Create shared account' : 'Sign in to shared network'} <ArrowRight size={15}/></button>
            <small className="shared-auth-footnote">Development service only. Email ownership is not verified in this milestone. Use a unique email and a password you do not use elsewhere.</small>
          </div>
        </div>
      ) : (
        <>
          <div className="shared-member-toolbar">
            <div className="shared-current-member"><div className="shared-avatar">{initials(profile?.name || user.email)}</div><div><strong>{profile?.name || user.email}</strong><small>{profile?.headline || 'Member'} · {user.email}</small></div><span className="shared-member-pill"><Check size={12}/> API account</span></div>
            <div className="shared-member-actions"><button className="button button-outline button-small" onClick={() => void refresh()} disabled={busy}><RefreshCw size={14}/> Refresh</button><button className="button button-outline button-small" onClick={() => void signOut()} disabled={busy}><LogOut size={14}/> Sign out</button></div>
          </div>
          <nav className="shared-tabs" aria-label="Shared network sections">
            {([['discover','Discover'],['received',`Received${received.length ? ` (${received.length})` : ''}`],['sent',`Sent${sent.length ? ` (${sent.length})` : ''}`],['connections',`Connections (${connections.length})`],['messages',`Messages${conversations.reduce((sum, item) => sum + item.unreadCount, 0) ? ` (${conversations.reduce((sum, item) => sum + item.unreadCount, 0)})` : ''}`],['profile','My shared profile']] as const).map(([key, label]) => <button key={key} className={tab === key ? 'active' : ''} onClick={() => setTab(key)}>{label}</button>)}
          </nav>

          {tab === 'discover' && <div className="shared-panel">
            <div className="shared-panel-heading"><div><h2>Discover members</h2><p>Search live member records stored by the API.</p></div><div className="shared-search"><Search size={15}/><input value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') void searchMembers(); }} placeholder="Name, company, location or industry"/><button onClick={() => void searchMembers()} disabled={busy}>Search</button></div></div>
            <div className="shared-member-grid">{members.map((member) => <article className="shared-member-card" key={member.id}><div className="shared-avatar">{initials(member.name)}</div><div className="shared-member-card-copy"><strong>{member.name}</strong><span>{member.headline || 'Professional member'}</span><small>{[member.company, member.location].filter(Boolean).join(' · ')}</small><small className="shared-industry">{member.industry || 'Industry not specified'}</small></div><div className="shared-card-actions">{connectedIds.has(member.id) ? <span className="shared-status connected"><CheckCircle2 size={13}/> Connected</span> : sentIds.has(member.id) ? <button className="button button-outline button-small" disabled>Request sent</button> : receivedIds.has(member.id) ? <button className="button button-outline button-small" onClick={() => setTab('received')}>Respond</button> : <button className="button button-primary button-small" onClick={() => void sendRequest(member.id)} disabled={busy}><UserPlus size={13}/> Connect</button>}<button className="shared-block-button" title="Block member" onClick={() => void blockMember(member.id)} disabled={busy}>Block</button></div></article>)}{members.length === 0 && <div className="shared-empty"><Users size={24}/><strong>No members found</strong><span>Create a second shared account in another browser to test cross-account discovery.</span></div>}</div>
          </div>}

          {tab === 'received' && <div className="shared-panel"><div className="shared-panel-heading"><div><h2>Received requests</h2><p>Only the intended recipient can accept or decline.</p></div></div>{received.length ? <div className="shared-request-list">{received.map((item) => <article className="shared-request-row" key={item.id}><div className="shared-avatar">{initials(item.member.name)}</div><div className="shared-request-copy"><strong>{item.member.name}</strong><span>{item.member.headline} · {item.member.company}</span><small>{item.message || 'Would like to connect'} · {formatDate(item.createdAt)}</small></div><button className="button button-outline button-small" onClick={() => void respondRequest(item.id, 'decline')} disabled={busy}>Decline</button><button className="button button-primary button-small" onClick={() => void respondRequest(item.id, 'accept')} disabled={busy}><Check size={13}/> Accept</button></article>)}</div> : <div className="shared-empty"><UserPlus size={24}/><strong>No incoming requests</strong><span>Requests from other shared-network accounts will appear here.</span></div>}</div>}

          {tab === 'sent' && <div className="shared-panel"><div className="shared-panel-heading"><div><h2>Sent requests</h2><p>Withdraw invitations that have not been accepted.</p></div></div>{sent.length ? <div className="shared-request-list">{sent.map((item) => <article className="shared-request-row" key={item.id}><div className="shared-avatar">{initials(item.member.name)}</div><div className="shared-request-copy"><strong>{item.member.name}</strong><span>{item.member.headline} · {item.member.company}</span><small>Sent {formatDate(item.createdAt)}</small></div><button className="button button-outline button-small" onClick={() => void withdrawRequest(item.id)} disabled={busy}>Withdraw</button></article>)}</div> : <div className="shared-empty"><Clock3 size={24}/><strong>No pending sent requests</strong></div>}</div>}

          {tab === 'connections' && <div className="shared-panel"><div className="shared-panel-heading"><div><h2>Your connections</h2><p>Accepted relationships shared through this API.</p></div></div>{connections.length ? <div className="shared-member-grid">{connections.map((member) => <article className="shared-member-card" key={member.id}><div className="shared-avatar">{initials(member.name)}</div><div className="shared-member-card-copy"><strong>{member.name}</strong><span>{member.headline}</span><small>{[member.company, member.location].filter(Boolean).join(' · ')}</small></div><div className="shared-connection-actions"><button className="button button-primary button-small" onClick={() => void startConversation(member.id)} disabled={busy}><MessageSquare size={13}/> Message</button><button className="button button-outline button-small" onClick={() => void removeConnection(member.id)} disabled={busy}>Remove</button></div></article>)}</div> : <div className="shared-empty"><Users size={24}/><strong>Your shared network is just getting started</strong><span>Discover another member and send a connection request.</span></div>}</div>}

          {tab === 'messages' && <div className="shared-panel">
            <div className="shared-panel-heading"><div><h2>Business messages</h2><p>Private conversations with your accepted connections. Messages are stored on the shared API and available from other browser sessions.</p></div><button className="button button-outline button-small" onClick={() => void refreshActiveThread()} disabled={busy || !activeConversationId}><RefreshCw size={13}/> Refresh thread</button></div>
            <div className="shared-messaging-layout">
              <aside className="shared-conversation-list">
                <div className="shared-conversation-list-heading"><strong>Conversations</strong><span>{conversations.length}</span></div>
                {conversations.map((item) => <button type="button" key={item.id} className={`shared-conversation-item ${activeConversationId === item.id ? 'active' : ''}`} onClick={() => void openConversation(item.id)}>
                  <div className="shared-avatar">{initials(item.otherMember.name)}</div>
                  <span className="shared-conversation-copy"><strong>{item.otherMember.name}</strong><small>{item.lastMessage?.body || item.otherMember.headline || 'Start a business conversation'}</small></span>
                  {item.unreadCount > 0 && <span className="shared-unread-count">{item.unreadCount}</span>}
                </button>)}
                {conversations.length === 0 && <div className="shared-conversation-empty">No conversations yet. Open My Network → Connections and select Message.</div>}
              </aside>
              <section className="shared-thread-panel">
                {activeConversation ? <>
                  <div className="shared-thread-heading"><div className="shared-avatar">{initials(activeConversation.otherMember.name)}</div><div><strong>{activeConversation.otherMember.name}</strong><small>{[activeConversation.otherMember.headline, activeConversation.otherMember.company].filter(Boolean).join(' · ')}</small></div></div>
                  <div className="shared-thread-messages">
                    {threadMessages.map((item) => <div key={item.id} className={`shared-message-bubble ${item.senderUserId === user?.id ? 'mine' : 'theirs'}`}><p>{item.body}</p><time>{new Intl.DateTimeFormat(undefined, { dateStyle: 'short', timeStyle: 'short' }).format(new Date(item.createdAt))}</time></div>)}
                    {threadMessages.length === 0 && <div className="shared-thread-empty">This is the start of your conversation. Discuss requirements, quotations, meetings or next steps.</div>}
                  </div>
                  <div className="shared-message-composer"><textarea value={draftMessage} onChange={(event) => setDraftMessage(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void sendDirectMessage(); } }} placeholder="Write a business message…" rows={2} maxLength={5000}/><button className="button button-primary" onClick={() => void sendDirectMessage()} disabled={busy || !draftMessage.trim()}><Send size={14}/> Send</button></div>
                  <small className="shared-message-footnote">Enter to send · Shift+Enter for a new line · 5,000 characters maximum</small>
                </> : <div className="shared-empty"><MessageSquare size={25}/><strong>Select a conversation</strong><span>Choose a connection to start or continue a private business discussion.</span></div>}
              </section>
            </div>
          </div>}

          {tab === 'profile' && <div className="shared-panel"><div className="shared-panel-heading"><div><h2>My shared profile</h2><p>These are the profile details visible to other API members.</p></div></div><div className="shared-profile-form"><label>Full name<input value={name} onChange={(event) => setName(event.target.value)}/></label><label>Professional headline<input value={headline} onChange={(event) => setHeadline(event.target.value)}/></label><label>Company<input value={company} onChange={(event) => setCompany(event.target.value)}/></label><label>Location<input value={location} onChange={(event) => setLocation(event.target.value)}/></label><label>Industry<input value={industry} onChange={(event) => setIndustry(event.target.value)}/></label><label>Website<input value={website} onChange={(event) => setWebsite(event.target.value)}/></label><label className="shared-profile-wide">About<textarea value={about} onChange={(event) => setAbout(event.target.value)} rows={4}/></label><label>Profile visibility<select value={visibility} onChange={(event) => setVisibility(event.target.value as 'public' | 'connections')}><option value="public">Public</option><option value="connections">Connections only</option></select></label><label className="shared-checkbox"><input type="checkbox" checked={showInDiscovery} onChange={(event) => setShowInDiscovery(event.target.checked)}/> Show me in member discovery</label></div><div className="shared-profile-footer"><span>Changes are stored by the API server.</span><button className="button button-primary" onClick={() => void updateProfile()} disabled={busy}>Save shared profile</button></div></div>}
        </>
      )}
    </section>
  );
}
