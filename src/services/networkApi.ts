/**
 * V2.3 provider, realtime and permission-ready API boundary.
 *
 * The current provider is intentionally browser-local so the app remains
 * install-free. Screens call this contract instead of speaking to storage
 * directly. A hosted HTTP provider can be added behind these same domain
 * services later; this adapter does NOT provide cross-device sync.
 */
import { localDataGateway, type GatewayMode, type StorageDiagnostics } from './dataGateway';
import { getActiveLocalAccountId, readAccountJSON, writeAccountJSON } from './workspaceStore';
import { localRealtime } from './realtime';

export type ApiProvider = 'browser-local-demo';
export type ApiResult<T> = {
  data: T;
  meta: {
    provider: ApiProvider;
    synced: false;
    accountId: string;
    requestedAt: string;
  };
};
export type ApiHealth = {
  status: 'ready' | 'degraded';
  provider: ApiProvider;
  storageMode: GatewayMode;
  localStorageAvailable: boolean;
  crossDeviceSync: false;
  authentication: 'local-demo-only';
  remoteApiConfigured: false;
  realtimeProvider: 'local-event-bus';
  sameBrowserTabEvents: boolean;
  apiContractVersion: '2.4';
};
export type ConnectionSnapshot = {
  sent: string[];
  received: string[];
  accepted: string[];
};
export type ConnectionAction =
  | { ok: true; status: 'requested' | 'accepted' | 'declined' | 'withdrawn' | 'removed' }
  | { ok: false; status: 'already-connected' | 'already-requested' | 'not-found'; message: string };

export type SearchableMember = {
  id: string;
  name?: string;
  role?: string;
  company?: string;
  location?: string;
  industry?: string;
  purpose?: string;
};

function envelope<T>(data: T, accountId = getActiveLocalAccountId()): ApiResult<T> {
  return {
    data,
    meta: {
      provider: 'browser-local-demo',
      synced: false,
      accountId,
      requestedAt: new Date().toISOString(),
    },
  };
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

export const networkApi = {
  /** Health and capability information for the current adapter. */
  health(): ApiResult<ApiHealth> {
    const storageMode = localDataGateway.mode();
    const localStorageAvailable = storageMode === 'browser-storage';
    return envelope({
      status: localStorageAvailable ? 'ready' : 'degraded',
      provider: 'browser-local-demo',
      storageMode,
      localStorageAvailable,
      crossDeviceSync: false,
      authentication: 'local-demo-only',
      remoteApiConfigured: false,
      realtimeProvider: 'local-event-bus',
      sameBrowserTabEvents: localRealtime.diagnostics().sameBrowserTabs,
      apiContractVersion: '2.4',
    });
  },

  storage: {
    /** Shared demo records, visible to local identities in this browser only. */
    readPublic<T>(key: string, fallback: T): T {
      return localDataGateway.getJSON<T>(key, fallback);
    },
    readPublicArray<T>(key: string, fallback: T[] = []): T[] {
      const value = localDataGateway.getJSON<unknown>(key, fallback);
      return Array.isArray(value) ? value as T[] : fallback;
    },
    writePublic(key: string, value: unknown): void {
      localDataGateway.setJSON(key, value);
    },
    readPrivate<T>(key: string, fallback: T, accountId = getActiveLocalAccountId()): T {
      return readAccountJSON<T>(key, accountId, fallback);
    },
    readPrivateArray<T>(key: string, fallback: T[] = [], accountId = getActiveLocalAccountId()): T[] {
      const value = readAccountJSON<unknown>(key, accountId, fallback);
      return Array.isArray(value) ? value as T[] : fallback;
    },
    writePrivate(key: string, value: unknown, accountId = getActiveLocalAccountId()): void {
      writeAccountJSON(key, accountId, value);
    },
    writeText(key: string, value: string): void {
      localDataGateway.setText(key, value);
    },
    readText(key: string, fallback = ''): string {
      return localDataGateway.getText(key, fallback);
    },
    remove(key: string): void {
      localDataGateway.remove(key);
    },
    diagnostics(): StorageDiagnostics {
      return localDataGateway.getDiagnostics();
    },
  },

  session: {
    getActiveAccountId(): string {
      return getActiveLocalAccountId();
    },
    setActiveAccountId(accountId: string): void {
      localDataGateway.setText('network-active-account-id', accountId);
    },
    setAuthenticated(authenticated: boolean): void {
      localDataGateway.setText('network-session-authenticated', String(authenticated));
    },
    isAuthenticated(): boolean {
      return localDataGateway.getText('network-session-authenticated', 'false') === 'true';
    },
  },

  profiles: {
    getCurrent<T>(fallback: T, accountId = getActiveLocalAccountId()): ApiResult<T> {
      return envelope(readAccountJSON<T>('network-profile', accountId, fallback), accountId);
    },
    saveCurrent<T>(profile: T, accountId = getActiveLocalAccountId()): ApiResult<T> {
      writeAccountJSON('network-profile', accountId, profile);
      return envelope(profile, accountId);
    },
  },

  members: {
    search<T extends SearchableMember>(directory: T[], query: string): ApiResult<T[]> {
      const normalised = query.trim().toLowerCase();
      const result = !normalised ? directory : directory.filter((member) =>
        [member.name, member.role, member.company, member.location, member.industry, member.purpose]
          .filter(Boolean).join(' ').toLowerCase().includes(normalised),
      );
      return envelope(result);
    },
    toggleFollow(memberId: string, followedNames: string[], displayName: string, accountId = getActiveLocalAccountId()): { following: boolean; followedNames: string[] } {
      // Keep the member identifier in the contract for a future server provider;
      // the local prototype's legacy followed-authors record stores display names.
      void memberId;
      const following = !followedNames.includes(displayName);
      const next = following ? [...followedNames, displayName] : followedNames.filter((name) => name !== displayName);
      writeAccountJSON('network-followed-authors', accountId, next);
      return { following, followedNames: next };
    },
  },

  connections: {
    snapshot(accountId = getActiveLocalAccountId()): ApiResult<ConnectionSnapshot> {
      return envelope({
        sent: asStringArray(readAccountJSON('network-connections', accountId, [])),
        received: asStringArray(readAccountJSON('network-incoming-requests', accountId, [])),
        accepted: asStringArray(readAccountJSON('network-accepted-connections', accountId, [])),
      }, accountId);
    },
    saveSnapshot(snapshot: ConnectionSnapshot, accountId = getActiveLocalAccountId()): void {
      writeAccountJSON('network-connections', accountId, snapshot.sent);
      writeAccountJSON('network-incoming-requests', accountId, snapshot.received);
      writeAccountJSON('network-accepted-connections', accountId, snapshot.accepted);
    },
    sendRequest(memberId: string, accountId = getActiveLocalAccountId()): ConnectionAction {
      const snapshot = this.snapshot(accountId).data;
      if (snapshot.accepted.includes(memberId)) return { ok: false, status: 'already-connected', message: 'This member is already in your network.' };
      if (snapshot.sent.includes(memberId)) return { ok: false, status: 'already-requested', message: 'A connection request is already pending.' };
      writeAccountJSON('network-connections', accountId, [...snapshot.sent, memberId]);
      localRealtime.publish('connection.requested', { requestId: `local-${Date.now()}`, fromAccountId: accountId, toMemberId: memberId });
      return { ok: true, status: 'requested' };
    },
    acceptRequest(memberId: string, accountId = getActiveLocalAccountId()): ConnectionAction {
      const snapshot = this.snapshot(accountId).data;
      if (!snapshot.received.includes(memberId)) return { ok: false, status: 'not-found', message: 'The incoming request could not be found.' };
      writeAccountJSON('network-incoming-requests', accountId, snapshot.received.filter((id) => id !== memberId));
      writeAccountJSON('network-accepted-connections', accountId, [...new Set([...snapshot.accepted, memberId])]);
      localRealtime.publish('connection.accepted', { memberId, accountId });
      return { ok: true, status: 'accepted' };
    },
    declineRequest(memberId: string, accountId = getActiveLocalAccountId()): ConnectionAction {
      const snapshot = this.snapshot(accountId).data;
      writeAccountJSON('network-incoming-requests', accountId, snapshot.received.filter((id) => id !== memberId));
      localRealtime.publish('connection.declined', { memberId, accountId });
      return { ok: true, status: 'declined' };
    },
    withdrawRequest(memberId: string, accountId = getActiveLocalAccountId()): ConnectionAction {
      const snapshot = this.snapshot(accountId).data;
      writeAccountJSON('network-connections', accountId, snapshot.sent.filter((id) => id !== memberId));
      return { ok: true, status: 'withdrawn' };
    },
    removeConnection(memberId: string, accountId = getActiveLocalAccountId()): ConnectionAction {
      const snapshot = this.snapshot(accountId).data;
      writeAccountJSON('network-accepted-connections', accountId, snapshot.accepted.filter((id) => id !== memberId));
      return { ok: true, status: 'removed' };
    },
  },

  /**
   * Domain resource services. V2.3 routes core UI mutations through these
   * operations so business rules and persistence are kept out of screens.
   * The adapter is still browser-local; it is not a shared network service.
   */
  resources: {
    posts: {
      list<T>(fallback: T[], shared = true): T[] { return shared ? networkApi.storage.readPublicArray('network-posts', fallback) : networkApi.storage.readPrivateArray('network-posts', fallback); },
      save<T>(items: T[], shared = true): void { shared ? networkApi.storage.writePublic('network-posts', items) : networkApi.storage.writePrivate('network-posts', items); },
      create<T extends { id: string }>(item: T, current: T[], shared = true): ApiResult<T[]> {
        const next = [item, ...current.filter((entry) => entry.id !== item.id)];
        this.save(next, shared);
        localRealtime.publish('post.created', { postId: item.id, ownerAccountId: getActiveLocalAccountId(), visibility: String((item as Record<string, unknown>).visibility ?? 'public') });
        return envelope(next);
      },
      update<T extends { id: string }>(id: string, patch: Partial<T>, current: T[], shared = true): ApiResult<T[]> {
        const next = current.map((item) => item.id === id ? { ...item, ...patch } : item);
        this.save(next, shared);
        localRealtime.publish('post.updated', { postId: id, ownerAccountId: getActiveLocalAccountId() });
        return envelope(next);
      },
      remove<T extends { id: string }>(id: string, current: T[], shared = true): ApiResult<T[]> {
        const next = current.filter((item) => item.id !== id);
        this.save(next, shared);
        return envelope(next);
      },
      increment<T extends { id: string }>(id: string, field: 'likes' | 'comments' | 'shares' | 'views', amount: number, current: T[], shared = true): ApiResult<T[]> {
        const next = current.map((item) => item.id === id ? { ...item, [field]: Math.max(0, Number((item as Record<string, unknown>)[field] || 0) + amount) } : item);
        this.save(next, shared);
        return envelope(next);
      },
      toggleLike<T extends { id: string; likes?: number }>(id: string, likedIds: string[], current: T[]): { liked: boolean; likedIds: string[]; posts: T[] } {
        const liked = !likedIds.includes(id);
        const nextLiked = liked ? [...likedIds, id] : likedIds.filter((item) => item !== id);
        const nextPosts = current.map((item) => item.id === id ? { ...item, likes: Math.max(0, (item.likes || 0) + (liked ? 1 : -1)) } : item);
        networkApi.storage.writePrivate('network-liked-posts', nextLiked);
        this.save(nextPosts);
        return { liked, likedIds: nextLiked, posts: nextPosts };
      },
      toggleSave(id: string, savedIds: string[]): { saved: boolean; savedIds: string[] } {
        const saved = !savedIds.includes(id);
        const next = saved ? [...savedIds, id] : savedIds.filter((item) => item !== id);
        networkApi.storage.writePrivate('network-saved-posts', next);
        return { saved, savedIds: next };
      },
      addComment<T>(postId: string, comment: T, current: Record<string, T[]>): ApiResult<Record<string, T[]>> {
        const next = { ...current, [postId]: [...(current[postId] || []), comment] };
        networkApi.storage.writePublic('network-comments', next);
        return envelope(next);
      },
    },
    events: {
      list<T>(fallback: T[], shared = true): T[] { return shared ? networkApi.storage.readPublicArray('network-events', fallback) : networkApi.storage.readPrivateArray('network-events', fallback); },
      save<T>(items: T[], shared = true): void { shared ? networkApi.storage.writePublic('network-events', items) : networkApi.storage.writePrivate('network-events', items); },
      create<T extends { id: string }>(item: T, current: T[]): ApiResult<T[]> {
        const next = [item, ...current.filter((entry) => entry.id !== item.id)];
        this.save(next);
        localRealtime.publish('event.created', { eventId: item.id, ownerAccountId: getActiveLocalAccountId() });
        return envelope(next);
      },
      update<T extends { id: string }>(id: string, patch: Partial<T>, current: T[]): ApiResult<T[]> {
        const next = current.map((item) => item.id === id ? { ...item, ...patch } : item);
        this.save(next);
        return envelope(next);
      },
      rsvp<T extends { id: string; attendees?: number; capacity?: number }>(id: string, joining: boolean, currentEvents: T[], joinedIds: string[], accountId = getActiveLocalAccountId()): { ok: boolean; joined: boolean; joinedIds: string[]; events: T[]; message?: string } {
        const event = currentEvents.find((item) => item.id === id);
        if (!event) return { ok: false, joined: false, joinedIds, events: currentEvents, message: 'This event could not be found.' };
        const alreadyJoined = joinedIds.includes(id);
        if (joining === alreadyJoined) return { ok: true, joined: alreadyJoined, joinedIds, events: currentEvents };
        if (joining && event.capacity && (event.attendees || 0) >= event.capacity) return { ok: false, joined: false, joinedIds, events: currentEvents, message: 'This event has reached its attendee capacity.' };
        const nextJoined = joining ? [...joinedIds, id] : joinedIds.filter((item) => item !== id);
        const nextEvents = currentEvents.map((item) => item.id === id ? { ...item, attendees: Math.max(0, (item.attendees || 0) + (joining ? 1 : -1)) } : item);
        this.save(nextEvents);
        networkApi.storage.writePrivate('network-joined-events', nextJoined, accountId);
        localRealtime.publish('event.rsvp.changed', { eventId: id, accountId, joined: joining });
        return { ok: true, joined: joining, joinedIds: nextJoined, events: nextEvents };
      },
      adjustAttendees<T extends { id: string; attendees?: number }>(id: string, amount: number, current: T[]): ApiResult<T[]> {
        const next = current.map((item) => item.id === id ? { ...item, attendees: Math.max(0, (item.attendees || 0) + amount) } : item);
        this.save(next);
        return envelope(next);
      },
    },
    companies: {
      list<T>(fallback: T[]): T[] { return networkApi.storage.readPublicArray('network-companies', fallback); },
      save<T>(items: T[]): void { networkApi.storage.writePublic('network-companies', items); },
      create<T extends { id: string }>(item: T, current: T[]): ApiResult<T[]> {
        const next = [item, ...current.filter((entry) => entry.id !== item.id)]; this.save(next);
        localRealtime.publish('company.created', { companyId: item.id, ownerAccountId: getActiveLocalAccountId() });
        return envelope(next);
      },
      update<T extends { id: string }>(id: string, patch: Partial<T>, current: T[]): ApiResult<T[]> {
        const next = current.map((item) => item.id === id ? { ...item, ...patch } : item); this.save(next); return envelope(next);
      },
      toggleFollow<T extends { id: string; followers?: number }>(id: string, followedIds: string[], current: T[], accountId = getActiveLocalAccountId()): { following: boolean; followedIds: string[]; companies: T[] } {
        const following = !followedIds.includes(id);
        const nextFollowed = following ? [...followedIds, id] : followedIds.filter((item) => item !== id);
        const nextCompanies = current.map((item) => item.id === id ? { ...item, followers: Math.max(0, (item.followers || 0) + (following ? 1 : -1)) } : item);
        networkApi.storage.writePrivate('network-followed-companies', nextFollowed, accountId);
        this.save(nextCompanies);
        return { following, followedIds: nextFollowed, companies: nextCompanies };
      },
    },
    messages: {
      list<T>(fallback: T[], accountId = getActiveLocalAccountId()): T[] { return networkApi.storage.readPrivateArray('network-chat-messages', fallback, accountId); },
      save<T>(items: T, accountId = getActiveLocalAccountId()): void { networkApi.storage.writePrivate('network-chat-messages', items, accountId); },
      ensureConversation<T>(conversationId: string, current: Record<string, T[]>, accountId = getActiveLocalAccountId()): ApiResult<Record<string, T[]>> {
        const next = current[conversationId] ? current : { ...current, [conversationId]: [] };
        this.save(next, accountId); return envelope(next, accountId);
      },
      append<T>(conversationId: string, message: T, current: Record<string, T[]>, accountId = getActiveLocalAccountId()): ApiResult<Record<string, T[]>> {
        const next = { ...current, [conversationId]: [...(current[conversationId] || []), message] };
        this.save(next, accountId);
        localRealtime.publish('message.created', { conversationId, messageId: String((message as Record<string, unknown>).id ?? `message-${Date.now()}`), senderAccountId: accountId });
        return envelope(next, accountId);
      },
      removeConversation<T>(conversationId: string, current: Record<string, T[]>, accountId = getActiveLocalAccountId()): ApiResult<Record<string, T[]>> {
        const next = { ...current }; delete next[conversationId]; this.save(next, accountId); return envelope(next, accountId);
      },
      markOutgoingRead<T extends { sender?: string; status?: string }>(conversationId: string, current: Record<string, T[]>, accountId = getActiveLocalAccountId()): ApiResult<Record<string, T[]>> {
        const next = { ...current, [conversationId]: (current[conversationId] || []).map((message) => message.sender === 'me' ? { ...message, status: 'read' } : message) };
        this.save(next, accountId); return envelope(next, accountId);
      },
    },
    verification: {
      getCurrent<T>(fallback: T, accountId = getActiveLocalAccountId()): ApiResult<T> {
        return envelope(networkApi.storage.readPrivate<T>('network-verification-request', fallback, accountId), accountId);
      },
      saveCurrent<T>(request: T, accountId = getActiveLocalAccountId()): ApiResult<T> {
        networkApi.storage.writePrivate('network-verification-request', request, accountId);
        return envelope(request, accountId);
      },
      listQueue<T>(fallback: T[] = []): ApiResult<T[]> {
        return envelope(networkApi.storage.readPublicArray<T>('network-verification-queue', fallback));
      },
      saveQueue<T>(items: T[]): ApiResult<T[]> {
        networkApi.storage.writePublic('network-verification-queue', items);
        return envelope(items);
      },
      upsertQueue<T extends { id?: string; reference?: string }>(item: T, current: T[]): ApiResult<T[]> {
        const key = item.reference || item.id;
        const next = [item, ...current.filter((entry) => (entry.reference || entry.id) !== key)];
        return this.saveQueue(next);
      },
      replaceQueueItem<T extends { id?: string; reference?: string }>(item: T, current: T[]): ApiResult<T[]> {
        const key = item.reference || item.id;
        const exists = current.some((entry) => (entry.reference || entry.id) === key);
        const next = exists ? current.map((entry) => (entry.reference || entry.id) === key ? item : entry) : [item, ...current];
        const result = this.saveQueue(next);
        const status = String((item as Record<string, unknown>).status ?? 'pending_review');
        const accountId = String((item as Record<string, unknown>).accountId ?? getActiveLocalAccountId());
        localRealtime.publish('verification.status.changed', { requestId: String(key ?? 'unknown'), accountId, status });
        return result;
      },
    },
    campaigns: {
      list<T>(fallback: T[], accountId = getActiveLocalAccountId()): T[] { return networkApi.storage.readPrivateArray('network-campaigns', fallback, accountId); },
      save<T>(items: T[], accountId = getActiveLocalAccountId()): void { networkApi.storage.writePrivate('network-campaigns', items, accountId); },
      create<T extends { id: string }>(item: T, current: T[], accountId = getActiveLocalAccountId()): ApiResult<T[]> {
        const next = [item, ...current.filter((entry) => entry.id !== item.id)]; this.save(next, accountId); return envelope(next, accountId);
      },
      updateStatus<T extends { id: string; status: string }>(id: string, status: string, current: T[], note?: string, accountId = getActiveLocalAccountId()): ApiResult<T[]> {
        const next = current.map((item) => item.id === id ? { ...item, status, ...(note ? { adminNote: note } : {}) } : item);
        this.save(next, accountId); return envelope(next, accountId);
      },
    },
    activity: {
      list<T>(fallback: T[], accountId = getActiveLocalAccountId()): T[] { return networkApi.storage.readPrivateArray('network-activity-items', fallback, accountId); },
      save<T>(items: T[], accountId = getActiveLocalAccountId()): void { networkApi.storage.writePrivate('network-activity-items', items, accountId); },
      create<T extends { id: string }>(item: T, current: T[], accountId = getActiveLocalAccountId()): ApiResult<T[]> {
        const next = [item, ...current].slice(0, 150); this.save(next, accountId);
        localRealtime.publish('notification.created', { notificationId: item.id, accountId, category: String((item as Record<string, unknown>).category ?? 'General') });
        return envelope(next, accountId);
      },
      markRead<T extends { id: string; read: boolean }>(id: string, read: boolean, current: T[], accountId = getActiveLocalAccountId()): ApiResult<T[]> {
        const next = current.map((item) => item.id === id ? { ...item, read } : item); this.save(next, accountId); return envelope(next, accountId);
      },
      markAllRead<T extends { read: boolean }>(current: T[], accountId = getActiveLocalAccountId()): ApiResult<T[]> {
        const next = current.map((item) => ({ ...item, read: true })); this.save(next, accountId); return envelope(next, accountId);
      },
      clearRead<T extends { read: boolean }>(current: T[], accountId = getActiveLocalAccountId()): ApiResult<T[]> {
        const next = current.filter((item) => !item.read); this.save(next, accountId); return envelope(next, accountId);
      },
      remove<T extends { id: string }>(id: string, current: T[], accountId = getActiveLocalAccountId()): ApiResult<T[]> {
        const next = current.filter((item) => item.id !== id); this.save(next, accountId); return envelope(next, accountId);
      },
    },
    comments: {
      add<T>(postId: string, comment: T, current: Record<string, T[]>): ApiResult<Record<string, T[]>> {
        const next = { ...current, [postId]: [...(current[postId] || []), comment] };
        networkApi.storage.writePublic('network-comments', next); return envelope(next);
      },
    },
  },
};
