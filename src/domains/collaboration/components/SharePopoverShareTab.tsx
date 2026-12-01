import { useState } from "react";
import { Check, Clock, Copy, Globe, Link2, Lock, Trash2, Users } from "lucide-react";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import { Input } from "@/global/ui/input";
import {
  LINK_EXPIRY_OPTIONS,
  NOTION_ROLE_OPTIONS,
  type GeneralAccessLevel,
} from "@/domains/collaboration/shared/utils/shareRoleLabels";
import type { CollaboratorRole } from "@/domains/settings/shared/utils/sidraConfigV4.schema";
import type { VaultMemberRole } from "@/types/collaboration";
import type { useShareAccessVersionsController } from "@/domains/collaboration/shared/hooks/useShareAccessVersionsController";

type Controller = ReturnType<typeof useShareAccessVersionsController>;

const GENERAL_ACCESS_META: Record<
  GeneralAccessLevel,
  { label: string; hint: string; Icon: typeof Lock }
> = {
  invited: {
    label: "Only people invited",
    hint: "Private to you and people explicitly invited above.",
    Icon: Lock,
  },
  workspace: {
    label: "Everyone in workspace",
    hint: "Members of this vault can open and collaborate.",
    Icon: Users,
  },
  anyone: {
    label: "Anyone on the web with link",
    hint: "Anyone with the link can view this page online.",
    Icon: Globe,
  },
};

export function SharePopoverShareTab({ c }: { c: Controller }) {
  const [linkHours, setLinkHours] = useState<number>(168);
  const [linkRole, setLinkRole] = useState<VaultMemberRole>("viewer");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedMain, setCopiedMain] = useState(false);

  const generalMeta = GENERAL_ACCESS_META[c.generalAccess];
  const GeneralIcon = generalMeta.Icon;

  const handleCopyToken = (id: string, url: string) => {
    void navigator.clipboard?.writeText(url).catch(() => undefined);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1400);
  };

  const handleMainCopy = () => {
    c.handleCopyActiveLink();
    setCopiedMain(true);
    window.setTimeout(() => setCopiedMain(false), 1400);
  };

  return (
    <div className="flex flex-col" data-testid="share-popover-share-tab">
      <div className="p-3.5 space-y-3.5 max-h-[380px] overflow-y-auto">
        {/* Invite Bar */}
        <form
          className="flex items-center gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            c.handleGrantAccess();
          }}
        >
          <Input
            value={c.inviteHandle}
            onChange={(e) => c.setInviteHandle(e.target.value)}
            aria-label="Email or handle to invite"
            placeholder="Email or @handle..."
            className="h-8 text-xs flex-1 min-w-0"
          />
          <select
            aria-label="Invite permission role"
            value={c.inviteRole}
            onChange={(e) => c.setInviteRole(e.target.value as CollaboratorRole)}
            className="h-8 rounded-md border border-border bg-background px-1.5 text-xs text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring shrink-0"
          >
            {NOTION_ROLE_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.shortLabel}
              </option>
            ))}
          </select>
          <Button
            type="submit"
            size="sm"
            data-testid="grant-access-submit"
            className="h-8 px-2.5 text-xs shrink-0"
          >
            Invite
          </Button>
        </form>

        {/* Access List */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 px-1 py-1 rounded-md">
            <div className="flex items-center gap-2 min-w-0">
              <div className="h-6 w-6 rounded-full bg-primary/15 text-primary flex items-center justify-center sidra-text-2xs font-semibold shrink-0 uppercase">
                {(c.resolvedAuthorName || "Y").slice(0, 1)}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-foreground truncate">
                  {c.resolvedAuthorName}{" "}
                  <span className="text-muted-foreground font-normal">(You)</span>
                </p>
                <p className="sidra-text-2xs text-muted-foreground truncate">
                  {c.resolvedOwnerHandle}
                </p>
              </div>
            </div>
            <span className="sidra-text-2xs text-muted-foreground shrink-0">Owner</span>
          </div>

          {c.accessGrants.map((grant) => (
            <div
              key={grant.id}
              data-access-grant-id={grant.id}
              className="flex items-center justify-between gap-2 px-1 py-1 rounded-md hover:bg-muted/40 transition-colors"
            >
              <div className="flex items-center gap-2 min-w-0">
                <div className="h-6 w-6 rounded-full bg-muted text-muted-foreground flex items-center justify-center sidra-text-2xs font-semibold shrink-0 uppercase">
                  {grant.handle.replace(/^@/, "").slice(0, 1) || "U"}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-foreground truncate">{grant.handle}</p>
                  <p className="sidra-text-2xs text-muted-foreground truncate">
                    {grant.targetLabel}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <select
                  aria-label={`Permission for ${grant.handle}`}
                  data-testid={`grant-role-select-${grant.id}`}
                  value={grant.role}
                  onChange={(e) =>
                    c.updateGrantRole(grant.id, e.target.value as CollaboratorRole)
                  }
                  className="h-6 rounded border border-transparent hover:border-border bg-transparent px-1 sidra-text-2xs text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring cursor-pointer"
                >
                  {NOTION_ROLE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.shortLabel}
                    </option>
                  ))}
                </select>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 text-muted-foreground hover:text-destructive"
                  aria-label={`Remove ${grant.handle}`}
                  onClick={() =>
                    c.setPendingConfirm({ kind: "revoke", id: grant.id, label: grant.handle })
                  }
                >
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
            </div>
          ))}
        </div>

        {/* General Access */}
        <div className="pt-2.5 border-t border-border/60 space-y-2">
          <p className="sidra-text-2xs font-medium text-muted-foreground">General access</p>
          <div className="flex items-start gap-2.5">
            <div className="h-7 w-7 rounded-md bg-muted/60 flex items-center justify-center text-muted-foreground shrink-0 mt-0.5">
              <GeneralIcon className="h-3.5 w-3.5" />
            </div>
            <div className="flex-1 min-w-0 space-y-1">
              <select
                aria-label="General access level"
                data-testid="general-access-select"
                value={c.generalAccess}
                onChange={(e) =>
                  c.handleGeneralAccessChange(e.target.value as GeneralAccessLevel)
                }
                className="w-full h-7 rounded-md border border-border/80 bg-background px-2 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                <option value="invited">{GENERAL_ACCESS_META.invited.label}</option>
                <option value="workspace">{GENERAL_ACCESS_META.workspace.label}</option>
                <option value="anyone">{GENERAL_ACCESS_META.anyone.label}</option>
              </select>
              <p className="sidra-text-2xs text-muted-foreground leading-snug">
                {generalMeta.hint}
              </p>
            </div>
          </div>

          {c.generalAccess === "anyone" && (
            <div
              data-testid="share-links-section"
              className="rounded-lg border border-border/70 bg-muted/30 p-2 space-y-2"
            >
              <div className="flex items-center gap-1.5">
                <select
                  aria-label="Share link role"
                  value={linkRole}
                  onChange={(e) => setLinkRole(e.target.value as VaultMemberRole)}
                  className="h-7 rounded border border-border bg-background px-1.5 sidra-text-2xs text-foreground flex-1"
                >
                  {NOTION_ROLE_OPTIONS.slice(1, 5).map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.shortLabel}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Share link expiration"
                  value={linkHours}
                  onChange={(e) => setLinkHours(Number(e.target.value))}
                  className="h-7 rounded border border-border bg-background px-1.5 sidra-text-2xs text-foreground"
                >
                  {LINK_EXPIRY_OPTIONS.map((opt) => (
                    <option key={opt.hours} value={opt.hours}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  data-testid="create-share-link-btn"
                  className="h-7 px-2 sidra-text-2xs gap-1 shrink-0"
                  onClick={() => void c.handleCreateShareLink(linkRole, linkHours)}
                >
                  <Link2 className="h-3 w-3" /> Link
                </Button>
              </div>
              {c.shareLinks.slice(0, 2).map((lnk) => (
                <div
                  key={lnk.id}
                  data-testid={`share-link-item-${lnk.id}`}
                  className="flex items-center justify-between gap-2 rounded bg-background/80 px-2 py-1 border border-border/60"
                >
                  <div className="min-w-0 flex items-center gap-1.5">
                    <span className="sidra-text-2xs font-mono truncate text-foreground">
                      {lnk.url}
                    </span>
                    <Badge variant="outline" className="sidra-text-2xs shrink-0">
                      {lnk.expiresLabel}
                    </Badge>
                  </div>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-6 w-6 shrink-0"
                    aria-label="Copy temporary share link"
                    onClick={() => handleCopyToken(lnk.id, lnk.url)}
                  >
                    {copiedId === lnk.id ? (
                      <Check className="h-3 w-3 text-success" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-t border-border/70 bg-muted/20">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          data-testid="share-open-history-btn"
          onClick={c.handleOpenVersionHistory}
          className="h-7 px-2 sidra-text-2xs text-muted-foreground hover:text-foreground gap-1.5"
        >
          <Clock className="h-3.5 w-3.5" />
          Version history
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          data-testid="share-copy-link-btn"
          onClick={handleMainCopy}
          className="h-7 px-2.5 text-xs gap-1.5"
        >
          {copiedMain ? <Check className="h-3.5 w-3.5 text-success" /> : <Link2 className="h-3.5 w-3.5" />}
          {copiedMain ? "Copied" : "Copy link"}
        </Button>
      </div>
    </div>
  );
}
