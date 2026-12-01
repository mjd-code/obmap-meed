/**
 * Shared pinned-vaults store so Dashboard and Community Scholar Profiles
 * share a single source of truth without importing each other's domains.
 */

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { toast } from "sonner";

function readLegacyPinnedVaults(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem("sidra-community-prefs");
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { state?: { pinnedVaultIds?: unknown } };
    const list = parsed?.state?.pinnedVaultIds;
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export interface PinnedVaultsState {
  pinnedVaultIds: string[];
  setPinnedVaultIds: (ids: string[]) => void;
  togglePinVault: (vaultId: string) => void;
  resetPinnedVaults: () => void;
}

export const usePinnedVaultsStore = create<PinnedVaultsState>()(
  persist(
    (set, get) => ({
      pinnedVaultIds: readLegacyPinnedVaults(),
      setPinnedVaultIds: (pinnedVaultIds) => set({ pinnedVaultIds }),
      togglePinVault: (vaultId) => {
        const current = get().pinnedVaultIds;
        const exists = current.includes(vaultId);
        const next = exists
          ? current.filter((x) => x !== vaultId)
          : [...current, vaultId];
        set({ pinnedVaultIds: next });
        toast.success(
          exists ? "Pin vault dilepas dari profil." : "Vault disematkan ke profil publik.",
        );
      },
      resetPinnedVaults: () => {
        if (typeof window !== "undefined") {
          try {
            window.localStorage.removeItem("sidra-pinned-vaults");
          } catch {
            // Ignore restricted storage errors.
          }
        }
        set({ pinnedVaultIds: [] });
      },
    }),
    {
      name: "sidra-pinned-vaults",
      partialize: (state) => ({ pinnedVaultIds: state.pinnedVaultIds }),
    },
  ),
);
