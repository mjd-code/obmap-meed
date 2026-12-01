import { useCallback, useEffect, useState } from "react";
import { Check, Copy, Globe, Link2, Lock, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import { SettingsSectionCard } from "@/domains/settings/components/SettingsSectionCard";
import { useAuth } from "@/domains/auth/shared/hooks/useAuth";
import { PublicReaderService } from "@/domains/community/shared/api/PublicReaderService";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import { getVaultManager } from "@/domains/vault/shared/api/VaultManagerSingleton";
import { useVaultStore } from "@/global/stores";
import {
  generalAccessToVisibility,
  LINK_EXPIRY_OPTIONS,
  NOTION_ROLE_OPTIONS,
  visibilityToGeneralAccess,
  type GeneralAccessLevel,
} from "@/domains/collaboration/shared/utils/shareRoleLabels";
import type { VaultMemberRole } from "@/types/collaboration";

interface ActiveShareLinkRow {
  id: string;
  url: string;
  role: VaultMemberRole;
  expiresAt: string | null;
  source: "cloud" | "local";
}

/**
 * Active Share Links & General Access Manager inside SettingsHub (`vault_sharing` -> Share & Access).
 */
export function SettingsShareLinksCard() {
  const { user } = useAuth();
  const currentVaultId = useVaultStore((s) => s.currentVaultId);
  const configVaultId = useSidraConfigStore((s) => s.vaultId);
  const visibility = useSidraConfigStore((s) => s.config.publishing.visibility);
  const patchPublishing = useSidraConfigStore((s) => s.patchPublishing);

  const effectiveVaultId = currentVaultId || configVaultId || "local-default";
  const cloudVaultId =
    getVaultManager().getVault(effectiveVaultId)?.cloudId ||
    (/^[0-9a-f-]{36}$/i.test(effectiveVaultId) ? effectiveVaultId : null);

  const [links, setLinks] = useState<ActiveShareLinkRow[]>([]);
  const [linkRole, setLinkRole] = useState<VaultMemberRole>("viewer");
  const [linkHours, setLinkHours] = useState<number>(168);
  const [creating, setCreating] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const generalAccess = visibilityToGeneralAccess(visibility);

  const loadLinks = useCallback(async () => {
    if (!user?.id || !cloudVaultId) return;
    const rows = await PublicReaderService.listShareLinks(cloudVaultId);
    const origin = typeof window !== "undefined" ? window.location.origin : "https://sidra.app";
    setLinks(
      rows.map((row) => ({
        id: row.id,
        url: `${origin}/share/${row.token_hash}`,
        role: row.role,
        expiresAt: row.expires_at,
        source: "cloud",
      })),
    );
  }, [cloudVaultId, user?.id]);

  useEffect(() => {
    void loadLinks();
  }, [loadLinks]);

  const handleCreateLink = async () => {
    setCreating(true);
    try {
      if (user?.id && cloudVaultId) {
        const res = await PublicReaderService.createShareLink(
          cloudVaultId,
          null,
          linkRole,
          user.id,
          linkHours,
        );
        if (res?.token) {
          toast.success("Temporary share link generated.");
          await loadLinks();
          return;
        }
      }
      toast.info("Cloud sync required to generate remote revocable share links.");
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = async (linkId: string) => {
    const ok = await PublicReaderService.revokeShareLink(linkId);
    if (ok) {
      setLinks((prev) => prev.filter((l) => l.id !== linkId));
      toast.info("Share link revoked.");
    } else {
      toast.error("Failed to revoke share link.");
    }
  };

  const handleCopy = (id: string, url: string) => {
    void navigator.clipboard?.writeText(url).catch(() => undefined);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1400);
  };

  const GENERAL_OPTIONS: Array<{ id: GeneralAccessLevel; label: string; desc: string; Icon: typeof Lock }> = [
    { id: "invited", label: "Only people invited", desc: "Strictly private to owner & invited people.", Icon: Lock },
    { id: "workspace", label: "Everyone in workspace", desc: "Accessible by all vault members.", Icon: Users },
    { id: "anyone", label: "Anyone on the web with link", desc: "Viewable via direct public or share link.", Icon: Globe },
  ];

  return (
    <SettingsSectionCard
      id="active-share-links"
      icon={Link2}
      title="General Access & Active Share Links"
      description="Control default vault-wide access and generate or revoke time-limited invitation links."
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {GENERAL_OPTIONS.map((opt) => {
            const active = generalAccess === opt.id;
            const Icon = opt.Icon;
            return (
              <button
                key={opt.id}
                type="button"
                data-settings-general-access={opt.id}
                onClick={() => {
                  const next = generalAccessToVisibility(opt.id, visibility);
                  patchPublishing({ visibility: next });
                  toast.success(`General access set to "${opt.label}".`);
                }}
                className={`text-left rounded-lg border p-3 transition-colors space-y-1 ${
                  active
                    ? "border-primary bg-primary/10"
                    : "border-border bg-background hover:bg-muted/40"
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <Icon className="h-3.5 w-3.5 text-primary shrink-0" />
                  <span>{opt.label}</span>
                </div>
                <p className="sidra-text-2xs text-muted-foreground">{opt.desc}</p>
              </button>
            );
          })}
        </div>

        <div className="rounded-lg border border-border/80 bg-card/50 p-3 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="New share link role"
              value={linkRole}
              onChange={(e) => setLinkRole(e.target.value as VaultMemberRole)}
              className="h-8 rounded-md border border-border bg-background px-2 text-xs text-foreground"
            >
              {NOTION_ROLE_OPTIONS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
            <select
              aria-label="New share link expiration"
              value={linkHours}
              onChange={(e) => setLinkHours(Number(e.target.value))}
              className="h-8 rounded-md border border-border bg-background px-2 text-xs text-foreground"
            >
              {LINK_EXPIRY_OPTIONS.map((opt) => (
                <option key={opt.hours} value={opt.hours}>
                  Expires in {opt.fullLabel}
                </option>
              ))}
            </select>
            <Button
              type="button"
              size="sm"
              disabled={creating}
              data-testid="settings-create-share-link-btn"
              onClick={() => void handleCreateLink()}
              className="h-8 text-xs gap-1.5"
            >
              <Link2 className="h-3.5 w-3.5" />
              Generate Share Link
            </Button>
          </div>

          {links.length === 0 ? (
            <p className="sidra-text-2xs text-muted-foreground py-2">
              No active revocable share links for this vault yet.
            </p>
          ) : (
            <div className="space-y-1.5">
              {links.map((lnk) => (
                <div
                  key={lnk.id}
                  className="flex items-center justify-between gap-2 rounded-md border border-border/70 bg-background/70 px-2.5 py-1.5"
                >
                  <div className="min-w-0">
                    <p className="sidra-text-2xs font-mono truncate text-foreground">{lnk.url}</p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <Badge variant="outline" className="sidra-text-2xs capitalize">
                        {lnk.role}
                      </Badge>
                      {lnk.expiresAt && (
                        <span className="sidra-text-2xs text-muted-foreground">
                          Expires {new Date(lnk.expiresAt).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7"
                      aria-label="Copy link"
                      onClick={() => handleCopy(lnk.id, lnk.url)}
                    >
                      {copiedId === lnk.id ? (
                        <Check className="h-3.5 w-3.5 text-success" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 text-muted-foreground hover:text-destructive"
                      aria-label="Revoke share link"
                      onClick={() => void handleRevoke(lnk.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </SettingsSectionCard>
  );
}
