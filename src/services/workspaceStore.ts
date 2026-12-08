/**
 * Account-scoped local workspace store.
 *
 * V2.0 keeps the prototype fully local while separating private/member-owned
 * data between local demo identities. Public demo directories (people seed
 * data, posts, events and companies) remain shared inside this one browser so
 * the prototype can simulate a small network. This is not cloud sync.
 */
import { localDataGateway } from './dataGateway';

const LEGACY_OWNER_MARKER = 'network-workspace-legacy-owner';
const ACTIVE_ACCOUNT_KEY = 'network-active-account-id';

export const ACCOUNT_SCOPED_KEYS = new Set<string>([
  'network-profile',
  'network-settings',
  'network-account-email',
  'network-verification-request',
  'network-followed-companies',
  'network-activity-items',
  'network-saved-posts',
  'network-liked-posts',
  'network-reported-posts',
  'network-connections',
  'network-followed-authors',
  'network-joined-events',
  'network-campaigns',
  'network-accepted-connections',
  'network-incoming-requests',
  'network-chat-messages',
  'network-message-requests',
  'network-archived-conversations',
  'network-blocked-people',
  'network-deleted-conversations',
  'network-reported-conversations',
  'network-read-conversations',
  'network-nearby-enabled',
  'network-nearby-location',
  'network-nearby-radius',
  'network-nearby-invites',
  'network-nearby-allow-invites',
  'network-nearby-share-approximate',
  'network-organizer-profile',
  'network-organizer-event-meta',
  'network-organizer-attendees',
  'network-organizer-speakers',
  'network-organizer-exhibitors',
  'network-organizer-sponsors',
  'network-organizer-announcements',
  'network-organizer-selected-event',
]);

export function getActiveLocalAccountId(): string {
  const raw = localDataGateway.getText(ACTIVE_ACCOUNT_KEY, 'local-primary') || 'local-primary';
  try {
    const parsed = JSON.parse(raw) as unknown;
    return typeof parsed === 'string' && parsed ? parsed : raw;
  } catch {
    return raw;
  }
}

export function accountStorageKey(baseKey: string, accountId: string): string {
  const safeId = encodeURIComponent(accountId || 'local-primary');
  const suffix = baseKey.startsWith('network-') ? baseKey.slice('network-'.length) : baseKey;
  return `network-user-${safeId}-${suffix}`;
}

function legacyOwnerId(): string {
  const saved = localDataGateway.getText(LEGACY_OWNER_MARKER);
  if (saved) return saved;
  const owner = getActiveLocalAccountId();
  localDataGateway.setText(LEGACY_OWNER_MARKER, owner);
  return owner;
}

/** Read scoped value; migrate the old unscoped value only to its original owner. */
export function readAccountJSON<T>(baseKey: string, accountId: string, fallback: T): T {
  const scopedKey = accountStorageKey(baseKey, accountId);
  const scopedRaw = localDataGateway.getText(scopedKey);
  if (scopedRaw !== '') {
    try { return JSON.parse(scopedRaw) as T; } catch { return fallback; }
  }

  if (accountId === legacyOwnerId()) {
    const legacyRaw = localDataGateway.getText(baseKey);
    if (legacyRaw !== '') {
      try {
        const parsed = JSON.parse(legacyRaw) as T;
        localDataGateway.setJSON(scopedKey, parsed);
        return parsed;
      } catch {
        // Some early versions stored plain text rather than JSON.
        localDataGateway.setJSON(scopedKey, legacyRaw as T);
        return legacyRaw as T;
      }
    }
  }
  return fallback;
}

export function writeAccountJSON(baseKey: string, accountId: string, value: unknown): void {
  localDataGateway.setJSON(accountStorageKey(baseKey, accountId), value);
}

/** Seed a newly-created local identity with a clean private workspace. */
export function initialiseAccountWorkspace(accountId: string, seeds: Record<string, unknown>): void {
  for (const [baseKey, value] of Object.entries(seeds)) {
    const scopedKey = accountStorageKey(baseKey, accountId);
    if (localDataGateway.getText(scopedKey) === '') localDataGateway.setJSON(scopedKey, value);
  }
}

export function removeAccountWorkspace(accountId: string): void {
  const prefix = `network-user-${encodeURIComponent(accountId || 'local-primary')}-`;
  const keys = localDataGateway.getAppKeys().filter((key) => key.startsWith(prefix));
  localDataGateway.removeMany(keys);
}

export function getWorkspaceDiagnostics(accountId: string): { accountId: string; scopedEntries: number; estimatedBytes: number; estimatedSizeLabel: string } {
  const prefix = `network-user-${encodeURIComponent(accountId || 'local-primary')}-`;
  const keys = localDataGateway.getAppKeys().filter((key) => key.startsWith(prefix));
  let estimatedBytes = 0;
  for (const key of keys) {
    const value = localDataGateway.getText(key);
    estimatedBytes += new TextEncoder().encode(key).length + new TextEncoder().encode(value).length;
  }
  const estimatedSizeLabel = estimatedBytes < 1024
    ? `${estimatedBytes} B`
    : estimatedBytes < 1024 * 1024
      ? `${(estimatedBytes / 1024).toFixed(1)} KB`
      : `${(estimatedBytes / (1024 * 1024)).toFixed(2)} MB`;
  return { accountId, scopedEntries: keys.length, estimatedBytes, estimatedSizeLabel };
}
