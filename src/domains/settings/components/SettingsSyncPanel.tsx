/** Sync and offline storage controls: queue state, manual retry, cache usage. */

import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Trash2 } from "lucide-react";
import { Button } from "@/global/ui/button";
import {
  syncEngine,
  type SyncEngineStatus,
} from "@/domains/sync/shared/api/SyncEngine";
import {
  clearAllCaches,
  formatBytes,
  getCacheStorageInfo,
} from "@/domains/vault/shared/api/offline-storage";
import { useOfflineStore } from "@/global/stores";
import { toast } from "sonner";

export function SyncPanel({ embedded = false }: { embedded?: boolean }) {
  const isOnline = useOfflineStore((s) => s.isOnline);
  const [status, setStatus] = useState<SyncEngineStatus>(() =>
    syncEngine.getStatus(),
  );
  const [pending, setPending] = useState(() => syncEngine.getPendingCount());
  const [cache, setCache] = useState<{ usage: number; quota: number } | null>(
    null,
  );

  useEffect(() => {
    const offStatus = syncEngine.onStatusChange(setStatus);
    const offPending = syncEngine.onPendingChange(setPending);
    void getCacheStorageInfo().then((info) => info && setCache(info));
    return () => {
      offStatus();
      offPending();
    };
  }, []);

  const retry = useCallback(async () => {
    await syncEngine.replayQueue();
    toast.success("Sync retried");
  }, []);

  const clearCache = useCallback(async () => {
    await clearAllCaches();
    const info = await getCacheStorageInfo();
    setCache(info);
    toast.success("Offline cache cleared");
  }, []);

  return (
    <section aria-labelledby={embedded ? undefined : "sync-heading"} className="space-y-3">
      {!embedded && (
        <h2 id="sync-heading" className="text-sm font-semibold">
          Sync &amp; offline
        </h2>
      )}
      <dl className="divide-y divide-border/60 rounded-lg border border-border/70 bg-background/50 text-xs">
        <div className="flex items-center justify-between px-3.5 py-2.5">
          <dt className="text-muted-foreground">Connection</dt>
          <dd className="font-medium text-foreground">{isOnline ? "Online" : "Offline"}</dd>
        </div>
        <div className="flex items-center justify-between px-3.5 py-2.5">
          <dt className="text-muted-foreground">Sync status</dt>
          <dd className="font-mono text-foreground">{status}</dd>
        </div>
        <div className="flex items-center justify-between px-3.5 py-2.5">
          <dt className="text-muted-foreground">Waiting to upload</dt>
          <dd className="font-medium text-foreground">
            {pending} change{pending === 1 ? "" : "s"}
          </dd>
        </div>
        {cache && (
          <div className="flex items-center justify-between px-3.5 py-2.5">
            <dt className="text-muted-foreground">Offline cache</dt>
            <dd className="font-mono text-foreground">
              {formatBytes(cache.usage)} of {formatBytes(cache.quota)}
            </dd>
          </div>
        )}
      </dl>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={() => void retry()}
          disabled={!isOnline}
          className="h-8 text-xs"
        >
          <RefreshCw className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
          Retry now
        </Button>
        <Button size="sm" variant="outline" onClick={() => void clearCache()} className="h-8 text-xs">
          <Trash2 className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
          Clear offline cache
        </Button>
      </div>
    </section>
  );
}
