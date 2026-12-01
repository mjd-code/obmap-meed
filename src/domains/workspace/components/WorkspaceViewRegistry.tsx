/**
 * Maps a leaf view type to its registered component via `viewRegistry` (ADR-0021)
 * with isolated per-surface error boundary protection.
 */

import { Suspense } from 'react';
import {
  useChromeRegistryVersion,
  viewRegistry,
  type LeafViewProps,
} from '@/domains/workspace/shared/api/WorkspaceChromeRegistries';
import { ChromeSurfaceErrorBoundary } from '@/domains/workspace/components/ChromeSurfaceErrorBoundary';

export type { LeafViewProps };

export function LeafView({ leaf, isActive = true }: LeafViewProps) {
  useChromeRegistryVersion();
  const descriptor = viewRegistry.getView(leaf.view.type);
  const Component = descriptor.Component;

  return (
    <ChromeSurfaceErrorBoundary surface="view" itemId={leaf.view.type}>
      <Suspense
        fallback={
          <div className="h-full flex items-center justify-center text-sm text-muted-foreground">
            Loading…
          </div>
        }
      >
        <Component leaf={leaf} isActive={isActive} />
      </Suspense>
    </ChromeSurfaceErrorBoundary>
  );
}
