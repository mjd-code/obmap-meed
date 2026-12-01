/**
 * Zod + SPDX Extension Manifest Schema & Core Absorption Eligibility Checker (`@sidra/sdk` v1, ADR-0022).
 */

import { z } from 'zod';

export const extensionPermissionSchema = z.enum([
  'ui:only', 'vault:read', 'vault:write', 'metadata:read', 'graph:read', 'network:fetch',
]);
export type ExtensionPermission = z.infer<typeof extensionPermissionSchema>;

export const extensionTrustTierSchema = z.enum(['declarative', 'sandboxed', 'trusted', 'core']);
export type ExtensionTrustTier = z.infer<typeof extensionTrustTierSchema>;

export const extensionKindSchema = z.enum(['plugin', 'theme', 'font-pack', 'snippet-pack', 'preset-pack']);
export type ExtensionKind = z.infer<typeof extensionKindSchema>;

export const extensionContributesSchema = z
  .object({
    commands: z
      .array(
        z.object({
          id: z.string().min(1),
          title: z.string().min(1),
          defaultHotkey: z.string().optional(),
        }),
      )
      .default([]),
    ribbon: z
      .array(
        z.object({
          id: z.string().min(1),
          icon: z.string().optional(),
          tooltip: z.string().optional(),
          label: z.string().optional(),
          defaultSide: z.enum(['left', 'right']).optional(),
        }),
      )
      .default([]),
    sidebarDocks: z
      .array(
        z.object({
          id: z.string().min(1),
          title: z.string().min(1),
          defaultSide: z.enum(['left', 'right']).default('right'),
        }),
      )
      .default([]),
    views: z.array(z.object({ type: z.string().min(1), displayText: z.string().min(1) })).default([]),
    statusBar: z.array(z.object({ id: z.string().min(1), label: z.string().min(1) })).default([]),
    paneActions: z.array(z.object({ id: z.string().min(1), label: z.string().min(1) })).default([]),
    topBar: z.array(z.object({ id: z.string().min(1), label: z.string().min(1) })).default([]),
    settings: z
      .array(
        z.object({
          id: z.string().min(1),
          title: z.string().min(1),
          subSettingId: z.string().optional(),
        }),
      )
      .default([]),
    solvers: z.array(z.object({ id: z.string().min(1), label: z.string().min(1) })).default([]),
    themes: z.array(z.string().min(1)).default([]),
    snippets: z.array(z.string().min(1)).default([]),
  })
  .default({});

export const extensionAttributionSchema = z
  .object({
    repository: z.string().url().nullable().optional(),
    adoptedFrom: z.string().nullable().optional(),
    originalAuthor: z.string().optional(),
    adoptedAt: z.string().optional(),
  })
  .optional();

export const extensionManifestSchema = z.object({
  id: z.string().min(2).regex(/^[a-z0-9][a-z0-9._-]*$/, 'Invalid extension id slug'),
  name: z.string().min(1),
  version: z.string().regex(/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/, 'Must follow SemVer X.Y.Z'),
  kind: extensionKindSchema.default('plugin'),
  sdkVersion: z.literal('^1.0.0').or(z.string().regex(/^\^?1\.\d+\.\d+$/)).default('^1.0.0'),
  trustTier: extensionTrustTierSchema.default('sandboxed'),
  license: z.string().min(2),
  author: z.string().min(1),
  description: z.string().optional(),
  permissions: z.array(extensionPermissionSchema).default(['ui:only']),
  contributes: extensionContributesSchema,
  attribution: extensionAttributionSchema,
});

export type ExtensionManifest = z.infer<typeof extensionManifestSchema>;

export type ManifestValidationResult =
  | { valid: true; manifest: ExtensionManifest }
  | { valid: false; errors: string[] };

export function validateExtensionManifest(input: unknown): ManifestValidationResult {
  const res = extensionManifestSchema.safeParse(input);
  if (res.success) {
    return { valid: true, manifest: res.data };
  }
  return {
    valid: false,
    errors: res.error.issues.map((issue) => `${issue.path.join('.') || 'manifest'}: ${issue.message}`),
  };
}

const CORE_ADOPT_ALLOWED_LICENSES = new Set(['MIT', 'Apache-2.0', 'BSD-3-Clause', 'ISC']);

export function checkCoreAbsorptionEligibility(manifest: ExtensionManifest): {
  eligible: boolean;
  reasons: string[];
} {
  const reasons: string[] = [];
  if (!CORE_ADOPT_ALLOWED_LICENSES.has(manifest.license)) {
    reasons.push(`SPDX license "${manifest.license}" is not permissive (require MIT/Apache-2.0/BSD-3-Clause/ISC).`);
  }
  if (!manifest.attribution || (!manifest.attribution.repository && !manifest.attribution.originalAuthor && manifest.attribution.adoptedFrom === undefined)) {
    reasons.push('Missing `attribution` metadata (repository/originalAuthor/adoptedFrom).');
  }
  const c = manifest.contributes;
  const totalContributes =
    c.commands.length +
    c.ribbon.length +
    c.sidebarDocks.length +
    c.views.length +
    c.statusBar.length +
    c.paneActions.length +
    c.topBar.length +
    c.settings.length +
    c.solvers.length +
    c.themes.length +
    c.snippets.length;
  if (totalContributes === 0) {
    reasons.push('Manifest must declare static `contributes` entries before Core Absorption.');
  }
  return { eligible: reasons.length === 0, reasons };
}
