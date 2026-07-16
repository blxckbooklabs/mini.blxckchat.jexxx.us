import { useEffect, useRef } from 'react';

export type SyncState = {
  isOpen: boolean;
  activeAgent: string | null;
  conversationId: string | undefined;
  message: string;
};

export function useCrossTabSync(
  currentState: SyncState,
  onReceiveSync: (state: Partial<SyncState>) => void
) {
  const channelRef = useRef<BroadcastChannel | null>(null);
  const isReceivingRef = useRef(false);
  const prevStateRef = useRef<SyncState>(currentState);

  useEffect(() => {
    const channel = new BroadcastChannel('blxckchat-mini-sync');
    channelRef.current = channel;

    channel.onmessage = (event) => {
      if (event.data && event.data.type === 'SYNC_STATE') {
        isReceivingRef.current = true;
        onReceiveSync(event.data.state);
        // Reset the flag after a short delay to allow React to process the state update
        setTimeout(() => {
          isReceivingRef.current = false;
        }, 50);
      }
    };

    return () => {
      channel.close();
    };
  }, [onReceiveSync]);

  useEffect(() => {
    if (isReceivingRef.current || !channelRef.current) {
      prevStateRef.current = currentState;
      return;
    }

    // Only broadcast what actually changed to avoid spamming
    const changes: Partial<SyncState> = {};
    let hasChanges = false;

    if (currentState.isOpen !== prevStateRef.current.isOpen) {
      changes.isOpen = currentState.isOpen;
      hasChanges = true;
    }
    if (currentState.activeAgent !== prevStateRef.current.activeAgent) {
      changes.activeAgent = currentState.activeAgent;
      hasChanges = true;
    }
    if (currentState.conversationId !== prevStateRef.current.conversationId) {
      changes.conversationId = currentState.conversationId;
      hasChanges = true;
    }
    if (currentState.message !== prevStateRef.current.message) {
      changes.message = currentState.message;
      hasChanges = true;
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
