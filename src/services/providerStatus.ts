import { localDataGateway } from './dataGateway';
import { localRealtime } from './realtime';

export type ProviderReadiness = {
  activeDataProvider: 'browser-local-demo';
  remoteApi: 'not-configured';
  realtimeProvider: 'local-event-bus';
  storageMode: ReturnType<typeof localDataGateway.mode>;
  sameBrowserTabEvents: boolean;
  crossDeviceSync: false;
  note: string;
};

/** A read-only capability summary; no remote service is contacted. */
export function getProviderReadiness(): ProviderReadiness {
  const realtime = localRealtime.diagnostics();
  return {
    activeDataProvider: 'browser-local-demo',
    remoteApi: 'not-configured',
    realtimeProvider: realtime.provider,
    storageMode: localDataGateway.mode(),
    sameBrowserTabEvents: realtime.sameBrowserTabs,
    crossDeviceSync: false,
    note: 'Local prototype mode. Remote API and cross-device delivery are intentionally disabled.',
  };
}
