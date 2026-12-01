/**
 * Vault schema store.
 *
 * The schema is persisted locally for instant availability and mirrored into
 * the vault's `graph_config.schema` so it travels with cloud sync.
 */

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { getVaultManager } from "@/domains/vault/shared/api/VaultManagerSingleton";
import { DEFAULT_SCHEMA, normalizeSchema } from "@/domains/settings/shared/api/schemaRegistry";
import { unifiedConfigEngine } from "@/domains/settings/shared/api/UnifiedConfigEngine";
import type { PropertyRule, SchemaPropertyType, VaultSchema } from "@/domains/settings/shared/utils/schema.types";
import {
  SIDRA_STORAGE_KEYS,
  createMigratingStateStorage,
} from "@/global/utils/storageKeyMigrator";

interface SchemaState {
  schema: VaultSchema;
  setStrictMode: (strict: boolean) => void;
  addProperty: (rule?: Partial<PropertyRule>) => void;
  updateProperty: (key: string, updates: Partial<PropertyRule>) => void;
  updatePropertyAtIndex: (index: number, updates: Partial<PropertyRule>) => void;
  removeProperty: (key: string) => void;
  moveProperty: (key: string, direction: -1 | 1) => void;
  resetSchema: () => void;
  applyConfigProjection: (payload: {
    strictMode: boolean;
    requiredYaml: string[];
    defaultTemplate?: string;
  }) => void;
  hydrateFromVault: (vaultId: string) => void;
  persistToVault: (vaultId: string) => Promise<void>;
}

function inferPropertyTypeForKey(key: string): SchemaPropertyType {
  switch (key.toLowerCase()) {
    case "tags":
      return "tags";
    case "prerequisites":
    case "aliases":
    case "cssclasses":
      return "list";
    case "estimated_minutes":
      return "number";
    case "created":
    case "updated":
      return "date";
    case "status":
    case "epistemic_status":
    case "academy_level":
    case "lms_status":
    case "visibility":
    case "claim_type":
    case "structure_class":
      return "select";
    default:
      return "text";
  }
}

function inferDefaultValueForKey(key: string): string | undefined {
  switch (key.toLowerCase()) {
    case "epistemic_status":
      return "seedling";
    case "status":
      return "draft";
    case "visibility":
      return "private";
    case "license":
      return "CC BY-SA 4.0";
    case "academy_level":
      return "silabus";
    case "lms_status":
      return "available";
    case "claim_type":
      return "claim";
    case "structure_class":
      return "mindmap";
    default:
      return undefined;
  }
}

function syncSchemaToUnifiedConfig(schema: VaultSchema): void {
  const requiredYaml = schema.properties
    .filter((p) => p.required)
    .map((p) => p.key.trim())
    .filter(Boolean);
  unifiedConfigEngine.patchSchemaFromSchemaStore({
    strictMode: schema.strictMode,
    requiredYaml,
  });
}

const cloneDefaults = (): VaultSchema => ({
  ...DEFAULT_SCHEMA,
  properties: DEFAULT_SCHEMA.properties.map((p) => ({ ...p })),
});

const uniqueKey = (properties: PropertyRule[]): string => {
  let i = 1;
  let key = "property";
  while (properties.some((p) => p.key === key)) {
    i += 1;
    key = `property_${i}`;
  }
  return key;
};

export const useSchemaStore = create<SchemaState>()(
  persist(
    (set, get) => ({
      schema: cloneDefaults(),

      setStrictMode: (strictMode) => {
        set((s) => ({ schema: { ...s.schema, strictMode } }));
        syncSchemaToUnifiedConfig(get().schema);
      },

      addProperty: (rule) => {
        set((s) => ({
          schema: {
            ...s.schema,
            properties: [
              ...s.schema.properties,
              {
                key: rule?.key?.trim() || uniqueKey(s.schema.properties),
                type: rule?.type ?? "text",
                required: rule?.required ?? false,
                visibility: rule?.visibility ?? "always",
                defaultValue: rule?.defaultValue,
                taxonomyPrefix: rule?.taxonomyPrefix,
                description: rule?.description,
                locked: rule?.locked,
              },
            ],
          },
        }));
        syncSchemaToUnifiedConfig(get().schema);
      },

      updateProperty: (key, updates) => {
        set((s) => ({
          schema: {
            ...s.schema,
            properties: s.schema.properties.map((p) =>
              p.key === key ? { ...p, ...updates } : p,
            ),
          },
        }));
        syncSchemaToUnifiedConfig(get().schema);
      },

      updatePropertyAtIndex: (index, updates) => {
        set((s) => ({
          schema: {
            ...s.schema,
            properties: s.schema.properties.map((p, i) =>
              i === index ? { ...p, ...updates } : p,
            ),
          },
        }));
        syncSchemaToUnifiedConfig(get().schema);
      },

      removeProperty: (key) => {
        set((s) => ({
          schema: {
            ...s.schema,
            properties: s.schema.properties.filter((p) => p.key !== key),
          },
        }));
        syncSchemaToUnifiedConfig(get().schema);
      },

      moveProperty: (key, direction) =>
        set((s) => {
          const properties = [...s.schema.properties];
          const index = properties.findIndex((p) => p.key === key);
          const target = index + direction;
          if (index < 0 || target < 0 || target >= properties.length) return s;
          [properties[index], properties[target]] = [
            properties[target],
            properties[index],
          ];
          return { schema: { ...s.schema, properties } };
        }),

      resetSchema: () => {
        const defaults = cloneDefaults();
        set({ schema: defaults });
        syncSchemaToUnifiedConfig(defaults);
      },

      applyConfigProjection: ({ strictMode, requiredYaml }) => {
        const current = get().schema;
        const requiredSet = new Set(requiredYaml.map((k) => k.trim().toLowerCase()).filter(Boolean));
        const existingMap = new Map(current.properties.map((p) => [p.key.toLowerCase(), p]));
        const nextProps: PropertyRule[] = current.properties.map((p) => {
          const k = p.key.toLowerCase();
          if (requiredSet.has(k)) {
            return p.required ? p : { ...p, required: true, visibility: "always" };
          }
          if (!p.locked && p.required) {
            return { ...p, required: false };
          }
          return p;
        });

        for (const reqKey of requiredYaml) {
          const clean = reqKey.trim();
          if (!clean) continue;
          if (!existingMap.has(clean.toLowerCase())) {
            nextProps.push({
              key: clean,
              type: inferPropertyTypeForKey(clean),
              required: true,
              visibility: "always",
              defaultValue: inferDefaultValueForKey(clean),
              description: `Aturan wajib dari .sidra/config.json (${clean}).`,
            });
          }
        }

        const nextSchema: VaultSchema = {
          ...current,
          strictMode,
          properties: nextProps,
        };
        if (JSON.stringify(current) === JSON.stringify(nextSchema)) return;
        set({ schema: nextSchema });
      },

      hydrateFromVault: (vaultId) => {
        try {
          const config = getVaultManager().getGraphConfig(vaultId);
          if (config?.schema) set({ schema: normalizeSchema(config.schema) });
          if (unifiedConfigEngine.getActiveVaultId() === vaultId) {
            const activeCfgSchema = unifiedConfigEngine.getActiveConfig().schema;
            get().applyConfigProjection({
              strictMode: activeCfgSchema.strict_frontmatter_validation,
              requiredYaml: activeCfgSchema.required_yaml,
              defaultTemplate: activeCfgSchema.default_template,
            });
          }
        } catch {
          // A missing or unreadable vault config just keeps the local schema.
        }
      },

      persistToVault: async (vaultId) => {
        try {
          const manager = getVaultManager();
          const config = manager.getGraphConfig(vaultId) || {};
          await manager.setGraphConfig(vaultId, {
            ...config,
            schema: get().schema,
          });
        } catch {
          // Offline / no vault selected — local persistence still holds the schema.
        }
      },
    }),
    {
      name: SIDRA_STORAGE_KEYS.LS_VAULT_SCHEMA,
      storage: createJSONStorage(() =>
        createMigratingStateStorage(SIDRA_STORAGE_KEYS.LS_VAULT_SCHEMA),
      ),
      partialize: (state) => ({ schema: state.schema }),
      merge: (persisted, current) => {
        const p = persisted as { schema?: unknown } | undefined;
        return {
          ...current,
          schema: p?.schema ? normalizeSchema(p.schema) : current.schema,
        };
      },
    },
  ),
);

unifiedConfigEngine.registerSchemaBridge((payload) => {
  useSchemaStore.getState().applyConfigProjection(payload);
});
