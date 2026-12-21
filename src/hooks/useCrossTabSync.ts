import { useEffect, useRef } from 'react';

export type SyncState = {
  isOpen: boolean;
  activeAgent: string | null;
  conversationId: string | undefined;
  message: string;
};

const SYNC_KEYS: (keyof SyncState)[] = [
  'isOpen',
  'activeAgent',
  'conversationId',
  'message',
];

export function useCrossTabSync(
  currentState: SyncState,
  onReceiveSync: (state: Partial<SyncState>) => void
) {
  const channelRef = useRef<BroadcastChannel | null>(null);
  const onReceiveSyncRef = useRef(onReceiveSync);
  const pendingReceivedRef = useRef<Partial<SyncState>>({});
  const prevStateRef = useRef<SyncState>(currentState);

  onReceiveSyncRef.current = onReceiveSync;

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel('blxckchat-mini-sync');
    channelRef.current = channel;

    channel.onmessage = (event) => {
      if (event.data && event.data.type === 'SYNC_STATE' && event.data.state) {
        const incoming = event.data.state as Partial<SyncState>;
        pendingReceivedRef.current = {
          ...pendingReceivedRef.current,
          ...incoming,
        };
        onReceiveSyncRef.current(incoming);
      }
    };

    return () => {
      channel.close();
      channelRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!channelRef.current) {
      prevStateRef.current = currentState;
      return;
    }

    const changes: Partial<SyncState> = {};
    let hasChanges = false;
    const pending = pendingReceivedRef.current;

    for (const key of SYNC_KEYS) {
      if (currentState[key] !== prevStateRef.current[key]) {
        if (key in pending && pending[key] === currentState[key]) {
          delete pending[key];
          continue;
        }
        delete pending[key];
        (changes as Record<string, unknown>)[key] = currentState[key];
        hasChanges = true;
      }
    }

    if (hasChanges) {
      channelRef.current.postMessage({
        type: 'SYNC_STATE',
        state: changes,
      });
    }

    prevStateRef.current = currentState;
  }, [currentState]);
}
