import { parseFrontmatter } from "@/domains/editor/shared/utils/frontmatterField";
import { BUILT_IN_NOTE_TEMPLATES } from "@/domains/editor/shared/utils/noteTemplateBuilder";
import { cloudVaultService } from "@/domains/vault/shared/api/CloudVaultService";
import { NoteService } from "@/domains/vault/shared/api/NoteService";
import { SIDRA_CONFIG_REL_PATH, sidraBundleService } from "@/domains/vault/shared/api/SidraBundleService";
import { getVaultManager } from "@/domains/vault/shared/api/VaultManagerSingleton";
import type { GraphLink } from "@/domains/graph/shared/api/RelationshipMapper";
import { IDEAL_WORKING_VAULT_NAMES } from "@/domains/vault/shared/utils/idealWorkingVaultsMeta";
import type { Json, TablesInsert } from "@/global/api/supabaseTypes";
import { isMissingColumnOrSchemaError } from "@/global/api/supabaseSchemaFallback";
import { supabase } from "@/global/api/supabaseClient";

function isSchemaOrSlugFallbackError(
  error: { code?: string; message?: string; details?: string; hint?: string } | null | undefined,
): boolean {
  if (!error) return false;
  if (isMissingColumnOrSchemaError(error)) return true;
  return /null value in column\s+["']?slug["']?/i.test(error.message ?? "");
}

async function upsertCloudVaultRow(
  coreRow: Record<string, unknown>,
  slug: string,
): Promise<void> {
  const candidates: Array<Record<string, unknown>> = [
    { ...coreRow, slug, visibility: "public_listed", default_license: "CC BY-SA 4.0" },
    { ...coreRow, slug },
    { ...coreRow, visibility: "public_listed", default_license: "CC BY-SA 4.0" },
    coreRow,
  ];

  let lastErr: { code?: string; message: string } | null = null;
  for (const candidate of candidates) {
    const { error } = await supabase
      .from("user_vaults")
      .upsert(candidate as unknown as TablesInsert<"user_vaults">, { onConflict: "id" });
    if (!error) return;
    lastErr = error;
    if (!isSchemaOrSlugFallbackError(error)) {
      throw new Error(error.message);
    }
  }
  if (lastErr) {
    throw new Error(lastErr.message);
  }
}

export interface ProvisionReferencePackResult {
  createdCount: number;
  updatedCount: number;
  total: number;
  vaultIds: string[];
  errors: string[];
}

function extractFrontmatterRecord(content: string): Record<string, unknown> {
  const parsed = parseFrontmatter(content);
  const record: Record<string, unknown> = {};
  for (const prop of parsed.properties) {
    record[prop.key] = prop.value;
  }
  return record;
}

/**
 * Layanan provisioning 5 Ideal Working Vaults resmi (Freeform Guide, Atlas Riset,
 * Studio Editorial, Academy Skill Tree, Template Fishbone) ke akun pengguna & VaultManager.
 */
export class IdealWorkingVaultsService {
  static readonly BLUEPRINT_NAMES: readonly string[] = IDEAL_WORKING_VAULT_NAMES;

  static countInstalledBlueprints(existingVaultNames: readonly string[]): number {
    const normalized = new Set(existingVaultNames.map((n) => n.trim().toLowerCase()));
    return this.BLUEPRINT_NAMES.filter((name) => normalized.has(name.toLowerCase())).length;
  }

  static async provisionOfficialReferencePack(opts?: {
    ownerHandle?: string;
    onProgress?: (label: string, index: number, total: number) => void;
  }): Promise<ProvisionReferencePackResult> {
    const { data: authData } = await supabase.auth.getUser();
    const user = authData?.user;
    if (!user) {
      return {
        createdCount: 0,
        updatedCount: 0,
        total: IDEAL_WORKING_VAULT_NAMES.length,
        vaultIds: [],
        errors: ["Silakan masuk ke akun Anda terlebih dahulu untuk memasang vault referensi."],
      };
    }

    const { buildBlueprintVaultArtifacts, IDEAL_WORKING_VAULT_BLUEPRINTS } = await import(
      "@/domains/vault/shared/utils/idealWorkingVaultsBlueprint"
    );

    let profileUsername: string | null = null;
    try {
      const { data: profileRow, error: profileErr } = await supabase
        .from("profiles")
        .select("username, display_name, is_public")
        .eq("user_id", user.id)
        .maybeSingle();

      if (!profileErr && profileRow) {
        profileUsername = profileRow.username ?? null;
        if (!profileRow.is_public) {
          await supabase
            .from("profiles")
            .update({ is_public: true })
            .eq("user_id", user.id);
        }
      } else if (profileErr && isMissingColumnOrSchemaError(profileErr)) {
        const { data: fallbackProfile } = await supabase
          .from("profiles")
          .select("username, display_name")
          .eq("user_id", user.id)
          .maybeSingle();
        profileUsername = fallbackProfile?.username ?? null;
      }
    } catch {
      // Abaikan kegagalan kolom opsional profil agar provisioning tetap berjalan
    }

    const resolvedHandle =
      opts?.ownerHandle?.trim() ||
      profileUsername ||
      user.email?.split("@")[0] ||
      "sidra.owner";
    const normalizedHandle = resolvedHandle.startsWith("@")
      ? resolvedHandle
      : `@${resolvedHandle.replace(/^@+/, "")}`;

    const { data: existingCloudVaults } = await supabase
      .from("user_vaults")
      .select("id, name")
      .eq("user_id", user.id);

    const cloudByName = new Map<string, string>(
      (existingCloudVaults ?? []).map((v) => [v.name.trim().toLowerCase(), v.id]),
    );

    const manager = getVaultManager();
    await manager.initialize();

    let createdCount = 0;
    let updatedCount = 0;
    const vaultIds: string[] = [];
    const errors: string[] = [];
    const total = IDEAL_WORKING_VAULT_BLUEPRINTS.length;

    for (let idx = 0; idx < total; idx += 1) {
      const bp = IDEAL_WORKING_VAULT_BLUEPRINTS[idx];
      opts?.onProgress?.(bp.name, idx + 1, total);

      try {
        const existingCloudId = cloudByName.get(bp.name.trim().toLowerCase());
        const existingLocal = manager
          .getAllVaults()
          .find((v) => v.name.trim().toLowerCase() === bp.name.trim().toLowerCase());
        const isExisting = Boolean(existingCloudId);
        const vaultId = existingCloudId || existingLocal?.cloudId || crypto.randomUUID();

        const { config, nodes, links, schema } = buildBlueprintVaultArtifacts(
          bp,
          normalizedHandle,
          vaultId,
        );
        const graphLinks: GraphLink[] = links.map((link) => ({
          source: typeof link.source === "string" ? link.source : link.source.id,
          target: typeof link.target === "string" ? link.target : link.target.id,
          type: link.type === "hierarchy" ? "hierarchy" : "semantic",
        }));

        const graphConfigPayload: Record<string, unknown> = {
          schema,
          sidra_manifest_v4: config,
          visibility: "public_listed",
          default_license: "CC BY-SA 4.0",
          reference_pack_key: bp.key,
          topic: bp.topic,
        };

        const nowIso = new Date().toISOString();
        const coreRow = {
          id: vaultId,
          user_id: user.id,
          name: bp.name,
          description: bp.description,
          graph_data: { nodes, links } as unknown as Json,
          graph_config: graphConfigPayload as unknown as Json,
          last_synced_at: nowIso,
          updated_at: nowIso,
        };

        await upsertCloudVaultRow(coreRow, bp.key);

        // Sinkronkan ke VaultManager lokal (IndexedDB) + .sidra/config.json
        if (!manager.getVault(vaultId)) {
          await manager.createCloudVault(bp.name, true, vaultId);
        }
        const localVault = manager.getVault(vaultId);
        if (localVault) {
          localVault.cloudSync = true;
          localVault.cloudId = vaultId;
          localVault.graphService.clearGraph();
          nodes.forEach((n) => localVault.graphService.setNode(n));
          localVault.graphService.setLinks(graphLinks);
          localVault.history.addState(nodes, graphLinks);
          await manager.setGraphConfig(vaultId, graphConfigPayload);
          await manager.setCloudId(vaultId, vaultId);
        }

        await sidraBundleService.saveTextAsset(
          vaultId,
          SIDRA_CONFIG_REL_PATH,
          JSON.stringify(config, null, 2),
        );
        for (const tpl of BUILT_IN_NOTE_TEMPLATES) {
          await sidraBundleService.saveTextAsset(vaultId, tpl.relPath, tpl.markdown);
        }

        const existingBackups = await manager.getBackups(vaultId);
        if (existingBackups.length === 0) {
          await manager.createBackup(vaultId);
          await cloudVaultService.createBackup(
            vaultId,
            nodes,
            links,
            "v1.0-initial-baseline",
          );
        }

        // Publikasikan folder & catatan ke tabel public.notes dalam batch paralel agar /explore & /:username cepat terisi
        const BATCH_SIZE = 6;
        for (let i = 0; i < nodes.length; i += BATCH_SIZE) {
          const batch = nodes.slice(i, i + BATCH_SIZE);
          await Promise.all(
            batch.map(async (n) => {
              const fm =
                n.type === "folder"
                  ? { type: "folder", is_folder: true, parentId: n.parentId, depth: n.depth }
                  : {
                      ...extractFrontmatterRecord(n.content),
                      type: "file",
                      parentId: n.parentId,
                      depth: n.depth,
                      tags: n.tags,
                    };
              await NoteService.publishOrUpdateNote({
                vaultId,
                nodeId: n.id,
                title: n.name,
                content: n.content,
                status: "published",
                frontmatter: fm,
              });
            }),
          );
        }

        if (isExisting) updatedCount += 1;
        else createdCount += 1;
        vaultIds.push(vaultId);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        errors.push(`${bp.name}: ${msg}`);
      }
    }

    return { createdCount, updatedCount, total, vaultIds, errors };
  }
}
