/**
 * Hydrates 4-Scope configuration on workspace mount:
 * - Scope A (`useUserPreferencesStore`) synchronously + IndexedDB/cloud sync
 * - Scope B (`unifiedConfigEngine`) cached manifest + flush hooks
 */

import { useEffect, useRef } from 'react';
import { useAuth } from '@/domains/auth/shared/hooks/useAuth';
import { unifiedConfigEngine } from '@/domains/settings/shared/api/UnifiedConfigEngine';
import { useUserPreferencesStore } from '@/domains/settings/shared/stores/useUserPreferencesStore';
import type { ConfigSyncState } from '@/domains/settings/shared/utils/config.types';

export function useConfigSync(): ConfigSyncState {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const pulledUserIdRef = useRef<string | null>(null);
  const syncState = useUserPreferencesStore((s) => s.syncState);

  useEffect(() => {
    useUserPreferencesStore.getState().hydrateSync();
    unifiedConfigEngine.hydrateBootSync();
    void useUserPreferencesStore.getState().hydrateAsync();

    const flush = () => void unifiedConfigEngine.flush();
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('beforeunload', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('beforeunload', flush);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  useEffect(() => {
    if (!userId) {
      pulledUserIdRef.current = null;
      return;
    }
    if (pulledUserIdRef.current === userId) return;
    pulledUserIdRef.current = userId;
    void useUserPreferencesStore.getState().pullFromCloud();
  }, [userId]);

  return syncState;
}

export function useConfigSyncState(): ConfigSyncState {
  return useUserPreferencesStore((s) => s.syncState);
}
