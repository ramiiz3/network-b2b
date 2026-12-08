/**
 * V2.3 realtime boundary.
 *
 * The active implementation is a local event bus, optionally fanned out to
 * other tabs on the same browser origin through BroadcastChannel. It is not a
 * websocket and does not deliver events to other devices or real members.
 */
export type NetworkEventMap = {
  'connection.requested': { requestId: string; fromAccountId: string; toMemberId: string };
  'connection.accepted': { memberId: string; accountId: string };
  'connection.declined': { memberId: string; accountId: string };
  'post.created': { postId: string; ownerAccountId: string; visibility: string };
  'post.updated': { postId: string; ownerAccountId: string };
  'event.created': { eventId: string; ownerAccountId: string };
  'event.rsvp.changed': { eventId: string; accountId: string; joined: boolean };
  'company.created': { companyId: string; ownerAccountId: string };
  'message.created': { conversationId: string; messageId: string; senderAccountId: string };
  'notification.created': { notificationId: string; accountId: string; category: string };
  'campaign.status.changed': { campaignId: string; ownerAccountId: string; status: string };
  'verification.status.changed': { requestId: string; accountId: string; status: string };
};

export type RealtimeEnvelope<K extends keyof NetworkEventMap = keyof NetworkEventMap> = {
  id: string;
  type: K;
  payload: NetworkEventMap[K];
  occurredAt: string;
  source: 'local-tab' | 'same-browser-tab';
};

export type RealtimeDiagnostics = {
  provider: 'local-event-bus';
  sameTabEvents: true;
  sameBrowserTabs: boolean;
  crossDeviceDelivery: false;
};

type Listener<K extends keyof NetworkEventMap> = (event: RealtimeEnvelope<K>) => void;
type AnyListener = (event: RealtimeEnvelope) => void;

const listeners = new Map<keyof NetworkEventMap | '*', Set<AnyListener>>();
const CHANNEL_NAME = 'network-app-local-events-v23';
let channel: BroadcastChannel | null = null;

function getChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return null;
  if (!channel) {
    try {
      channel = new BroadcastChannel(CHANNEL_NAME);
      channel.onmessage = (message: MessageEvent<RealtimeEnvelope>) => {
        const incoming = message.data;
        if (incoming && typeof incoming === 'object' && typeof incoming.type === 'string') {
          dispatch({ ...incoming, source: 'same-browser-tab' } as RealtimeEnvelope);
        }
      };
    } catch {
      channel = null;
    }
  }
  return channel;
}

function dispatch(event: RealtimeEnvelope, includeWildcard = true): void {
  const direct = listeners.get(event.type);
  direct?.forEach((listener) => listener(event));
  if (includeWildcard) listeners.get('*')?.forEach((listener) => listener(event));
}

export const localRealtime = {
  publish<K extends keyof NetworkEventMap>(type: K, payload: NetworkEventMap[K]): RealtimeEnvelope<K> {
    const event: RealtimeEnvelope<K> = {
      id: `evt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      type,
      payload,
      occurredAt: new Date().toISOString(),
      source: 'local-tab',
    };
    dispatch(event as RealtimeEnvelope);
    try { getChannel()?.postMessage(event); } catch { /* Local same-tab delivery still works. */ }
    return event;
  },

  subscribe<K extends keyof NetworkEventMap>(type: K, listener: Listener<K>): () => void {
    const set = listeners.get(type) ?? new Set<AnyListener>();
    set.add(listener as AnyListener);
    listeners.set(type, set);
    getChannel();
    return () => {
      set.delete(listener as AnyListener);
      if (set.size === 0) listeners.delete(type);
    };
  },

  subscribeAll(listener: AnyListener): () => void {
    const set = listeners.get('*') ?? new Set<AnyListener>();
    set.add(listener);
    listeners.set('*', set);
    getChannel();
    return () => {
      set.delete(listener);
      if (set.size === 0) listeners.delete('*');
    };
  },

  diagnostics(): RealtimeDiagnostics {
    return {
      provider: 'local-event-bus',
      sameTabEvents: true,
      sameBrowserTabs: getChannel() !== null,
      crossDeviceDelivery: false,
    };
  },

  close(): void {
    channel?.close();
    channel = null;
    listeners.clear();
  },
};
