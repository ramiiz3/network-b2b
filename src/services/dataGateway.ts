/**
 * Provider-independent data access boundary for the networking app.
 *
 * V1.8 intentionally runs in local-demo mode: browser storage is the active
 * provider, while components call this gateway instead of localStorage
 * directly. A future API-backed provider can implement the same contract
 * without rewriting screen components.
 */

export type GatewayMode = 'browser-storage' | 'memory-fallback';

export interface DataGateway {
  mode(): GatewayMode;
  getText(key: string, fallback?: string): string;
  getJSON<T>(key: string, fallback: T): T;
  setText(key: string, value: string): { ok: boolean; mode: GatewayMode; error?: string };
  setJSON(key: string, value: unknown): { ok: boolean; mode: GatewayMode; error?: string };
  remove(key: string): void;
  removeMany(keys: string[]): void;
  getAppKeys(): string[];
  createBackup(): LocalBackupBundle;
  validateBackup(value: unknown): { valid: true; bundle: LocalBackupBundle; entryCount: number } | { valid: false; reason: string };
  restoreBackup(bundle: LocalBackupBundle): { restored: number; mode: GatewayMode };
  clearAppData(): void;
  getDiagnostics(): StorageDiagnostics;
  markBackupExported(at?: string): void;
}

export type LocalBackupBundle = {
  app: 'global-networking-app';
  backupVersion: 1;
  createdAt: string;
  appVersion: string;
  entries: Record<string, unknown>;
};

export type StorageDiagnostics = {
  mode: GatewayMode;
  entryCount: number;
  estimatedBytes: number;
  estimatedSizeLabel: string;
  lastBackupAt: string | null;
};

const APP_KEY_PREFIX = 'network-';
const BACKUP_LAST_EXPORTED_KEY = 'network-backup-last-exported-at';
const APP_VERSION = '2.3.0';
const MAX_BACKUP_BYTES = 25 * 1024 * 1024;
const memoryFallback = new Map<string, string>();

function browserStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function isAppKey(key: string): boolean {
  return key.startsWith(APP_KEY_PREFIX);
}

function getRaw(key: string): string | null {
  const storage = browserStorage();
  if (storage) {
    try {
      const value = storage.getItem(key);
      if (value !== null) return value;
    } catch {
      // Fall through to the in-memory safety layer.
    }
  }
  return memoryFallback.get(key) ?? null;
}

function setRaw(key: string, value: string): { ok: boolean; mode: GatewayMode; error?: string } {
  const storage = browserStorage();
  if (storage) {
    try {
      storage.setItem(key, value);
      memoryFallback.delete(key);
      return { ok: true, mode: 'browser-storage' };
    } catch (error) {
      memoryFallback.set(key, value);
      return {
        ok: false,
        mode: 'memory-fallback',
        error: error instanceof Error ? error.message : 'Browser storage is unavailable or full.',
      };
    }
  }
  memoryFallback.set(key, value);
  return { ok: false, mode: 'memory-fallback', error: 'Browser storage is unavailable in this context.' };
}

function listKeys(): string[] {
  const keys = new Set<string>();
  const storage = browserStorage();
  if (storage) {
    try {
      for (let index = 0; index < storage.length; index += 1) {
        const key = storage.key(index);
        if (key && isAppKey(key)) keys.add(key);
      }
    } catch {
      // Keep keys available from the memory fallback.
    }
  }
  for (const key of memoryFallback.keys()) if (isAppKey(key)) keys.add(key);
  return [...keys].sort();
}

function removeRaw(key: string): void {
  memoryFallback.delete(key);
  const storage = browserStorage();
  if (!storage) return;
  try { storage.removeItem(key); } catch { /* Best effort. */ }
}

function bytesOf(value: string): number {
  if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(value).length;
  return value.length * 2;
}

function humanSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const localDataGateway: DataGateway = {
  mode(): GatewayMode {
    return memoryFallback.size > 0 || !browserStorage() ? 'memory-fallback' : 'browser-storage';
  },

  getText(key: string, fallback = ''): string {
    return getRaw(key) ?? fallback;
  },

  getJSON<T>(key: string, fallback: T): T {
    const raw = getRaw(key);
    if (raw === null) return fallback;
    try { return JSON.parse(raw) as T; } catch { return fallback; }
  },

  setText(key: string, value: string): { ok: boolean; mode: GatewayMode; error?: string } {
    return setRaw(key, value);
  },

  setJSON(key: string, value: unknown): { ok: boolean; mode: GatewayMode; error?: string } {
    try { return setRaw(key, JSON.stringify(value)); }
    catch (error) {
      return { ok: false, mode: this.mode(), error: error instanceof Error ? error.message : 'Could not serialise this record.' };
    }
  },

  remove(key: string): void {
    removeRaw(key);
  },

  removeMany(keys: string[]): void {
    keys.forEach(removeRaw);
  },

  getAppKeys(): string[] {
    return listKeys();
  },

  createBackup(): LocalBackupBundle {
    const entries: Record<string, unknown> = {};
    for (const key of listKeys()) {
      const raw = getRaw(key);
      if (raw === null) continue;
      try { entries[key] = JSON.parse(raw) as unknown; }
      catch { entries[key] = raw; }
    }
    return {
      app: 'global-networking-app',
      backupVersion: 1,
      createdAt: new Date().toISOString(),
      appVersion: APP_VERSION,
      entries,
    };
  },

  validateBackup(value: unknown): { valid: true; bundle: LocalBackupBundle; entryCount: number } | { valid: false; reason: string } {
    if (!value || typeof value !== 'object') return { valid: false, reason: 'The selected file is not a valid backup.' };
    const candidate = value as Partial<LocalBackupBundle>;
    if (candidate.app !== 'global-networking-app' || candidate.backupVersion !== 1 || !candidate.entries || typeof candidate.entries !== 'object' || Array.isArray(candidate.entries)) {
      return { valid: false, reason: 'This file is not a supported Global Networking App backup.' };
    }
    const entries = candidate.entries as Record<string, unknown>;
    const keys = Object.keys(entries);
    if (keys.length > 250) return { valid: false, reason: 'The backup contains an unexpected number of records.' };
    if (keys.some((key) => !isAppKey(key))) return { valid: false, reason: 'The backup contains an unsupported storage key.' };
    const bundle: LocalBackupBundle = {
      app: 'global-networking-app',
      backupVersion: 1,
      createdAt: typeof candidate.createdAt === 'string' ? candidate.createdAt : new Date().toISOString(),
      appVersion: typeof candidate.appVersion === 'string' ? candidate.appVersion : 'unknown',
      entries,
    };
    const estimatedBytes = bytesOf(JSON.stringify(bundle));
    if (estimatedBytes > MAX_BACKUP_BYTES) return { valid: false, reason: 'The backup is larger than the 25 MB local import limit.' };
    return { valid: true, bundle, entryCount: keys.length };
  },

  restoreBackup(bundle: LocalBackupBundle): { restored: number; mode: GatewayMode } {
    const previous = this.createBackup();
    try {
      // Restore is a snapshot operation: keys absent from the backup are removed.
      this.removeMany(listKeys());
      let restored = 0;
      for (const [key, value] of Object.entries(bundle.entries)) {
        if (!isAppKey(key)) continue;
        this.setJSON(key, value);
        // If browser storage is unavailable, the gateway keeps a temporary in-memory copy.
        // Diagnostics makes that limitation visible to the member.
        restored += 1;
      }
      return { restored, mode: this.mode() };
    } catch (error) {
      // Best-effort rollback to the pre-import snapshot.
      this.removeMany(listKeys());
      for (const [key, value] of Object.entries(previous.entries)) this.setJSON(key, value);
      throw error;
    }
  },

  clearAppData(): void {
    this.removeMany(listKeys());
  },

  getDiagnostics(): StorageDiagnostics {
    const keys = listKeys();
    let estimatedBytes = 0;
    for (const key of keys) {
      const raw = getRaw(key);
      if (raw !== null) estimatedBytes += bytesOf(key) + bytesOf(raw);
    }
    return {
      mode: this.mode(),
      entryCount: keys.length,
      estimatedBytes,
      estimatedSizeLabel: humanSize(estimatedBytes),
      lastBackupAt: getRaw(BACKUP_LAST_EXPORTED_KEY),
    };
  },

  markBackupExported(at = new Date().toISOString()): void {
    setRaw(BACKUP_LAST_EXPORTED_KEY, at);
  },
};

export function safeReadStored<T>(key: string, fallback: T): T {
  const value = localDataGateway.getJSON<unknown>(key, fallback);
  if (Array.isArray(fallback)) return Array.isArray(value) ? value as T : fallback;
  if (fallback && typeof fallback === 'object' && value && typeof value === 'object' && !Array.isArray(value)) {
    return { ...(fallback as Record<string, unknown>), ...(value as Record<string, unknown>) } as T;
  }
  return value as T;
}

export function safeReadStoredArray<T>(key: string, fallback: T[]): T[] {
  const value = localDataGateway.getJSON<unknown>(key, fallback);
  return Array.isArray(value) ? value as T[] : fallback;
}
