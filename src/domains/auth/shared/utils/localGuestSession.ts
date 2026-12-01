/**
 * Pure Local-First Guest Session & Sandbox Draft Persistence (`Wave 3C · v0.4.0`).
 * Stored exclusively in `localStorage` without backend calls or cross-domain imports.
 */

export type SandboxModeId = "freeform" | "atlas" | "studio" | "study";

export const SIDRA_LOCAL_GUEST_KEY = "sidra_local_guest_mode";
export const SIDRA_SANDBOX_DRAFT_KEY = "sidra_sandbox_draft_v1";
export const SIDRA_ONBOARDING_RECORD_KEY = "sidra_onboarding_v1";

export interface SandboxDraftSnapshot {
  title: string;
  content: string;
  mode: SandboxModeId;
  updatedAt: number;
  importedIntoVaultId?: string;
}

export interface OnboardingCompletionRecord {
  personaId: string;
  interfaceProfile: "minimal" | "balanced" | "pro";
  workspaceMode: SandboxModeId;
  vaultId: string;
  completedAt: number;
}

function readStorage(key: string): string | null {
  if (typeof localStorage === "undefined") return null;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(key, value);
  } catch {
    /* ignore private-mode storage errors */
  }
}

function removeStorage(key: string): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

export function isLocalGuestSessionActive(): boolean {
  return readStorage(SIDRA_LOCAL_GUEST_KEY) === "true";
}

export function enableLocalGuestSession(): void {
  writeStorage(SIDRA_LOCAL_GUEST_KEY, "true");
}

export function clearLocalGuestSession(): void {
  removeStorage(SIDRA_LOCAL_GUEST_KEY);
}

export function saveSandboxDraft(
  draft: Omit<SandboxDraftSnapshot, "updatedAt">,
): SandboxDraftSnapshot {
  const existing = loadSandboxDraft();
  const contentChanged = existing?.content !== draft.content || existing?.title !== draft.title;
  const snapshot: SandboxDraftSnapshot = {
    title: draft.title.trim() || "Sandbox Note",
    content: draft.content,
    mode: draft.mode,
    updatedAt: Date.now(),
    importedIntoVaultId: contentChanged ? undefined : draft.importedIntoVaultId,
  };
  writeStorage(SIDRA_SANDBOX_DRAFT_KEY, JSON.stringify(snapshot));
  return snapshot;
}

export function loadSandboxDraft(): SandboxDraftSnapshot | null {
  const raw = readStorage(SIDRA_SANDBOX_DRAFT_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<SandboxDraftSnapshot>;
    if (typeof parsed.content !== "string" || typeof parsed.title !== "string") return null;
    const mode: SandboxModeId =
      parsed.mode === "atlas" ||
      parsed.mode === "studio" ||
      parsed.mode === "study" ||
      parsed.mode === "freeform"
        ? parsed.mode
        : "freeform";
    return {
      title: parsed.title,
      content: parsed.content,
      mode,
      updatedAt: typeof parsed.updatedAt === "number" ? parsed.updatedAt : Date.now(),
      importedIntoVaultId:
        typeof parsed.importedIntoVaultId === "string" ? parsed.importedIntoVaultId : undefined,
    };
  } catch {
    return null;
  }
}

export function markSandboxDraftImported(vaultId: string): void {
  const draft = loadSandboxDraft();
  if (!draft) return;
  writeStorage(
    SIDRA_SANDBOX_DRAFT_KEY,
    JSON.stringify({
      ...draft,
      importedIntoVaultId: vaultId,
    } satisfies SandboxDraftSnapshot),
  );
}

export function clearSandboxDraft(): void {
  removeStorage(SIDRA_SANDBOX_DRAFT_KEY);
}

export function saveOnboardingRecord(record: OnboardingCompletionRecord): void {
  writeStorage(SIDRA_ONBOARDING_RECORD_KEY, JSON.stringify(record));
}

export function loadOnboardingRecord(): OnboardingCompletionRecord | null {
  const raw = readStorage(SIDRA_ONBOARDING_RECORD_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as OnboardingCompletionRecord;
  } catch {
    return null;
  }
}

export function resetLocalGuestStateForTesting(): void {
  clearLocalGuestSession();
  clearSandboxDraft();
  removeStorage(SIDRA_ONBOARDING_RECORD_KEY);
}
