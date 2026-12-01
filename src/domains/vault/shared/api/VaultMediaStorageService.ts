import { supabase } from '@/global/api/supabaseClient';
import { computeSha256Hex } from '@/domains/vault/shared/api/SidraAssetsDB';

export const VAULT_MEDIA_BUCKET = 'vault-media';
export const DEFAULT_SIGNED_MEDIA_TTL_SECONDS = 3600;

const UUID_LIKE_SEGMENT = /^[a-zA-Z0-9][a-zA-Z0-9_-]{2,}$/;

export interface VaultMediaStoragePathInput {
  userId: string;
  vaultId: string;
  nodeId: string;
  fileName: string;
}

export interface UploadVaultMediaBinaryInput extends VaultMediaStoragePathInput {
  blob: Blob | Uint8Array;
  contentType?: string;
}

export interface VaultMediaUploadResult {
  storagePath: string;
  sha256: string;
  mimeType: string;
  sizeBytes: number;
}

function sanitizeFileSegment(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/\\/g, '/')
    .split('/')
    .pop()
    ?.replace(/[^a-zA-Z0-9._-]/g, '_') ?? 'media.bin';
  return cleaned.length > 0 ? cleaned : 'media.bin';
}

function sanitizeIdSegment(raw: string, label: string): string {
  const trimmed = raw.trim();
  if (!trimmed || !UUID_LIKE_SEGMENT.test(trimmed) || trimmed.includes('..')) {
    throw new Error(`Invalid ${label} for vault-media path: expected clean identifier.`);
  }
  return trimmed;
}

/**
 * Enforce Invariant #5: every `vault-media` object path MUST start with `<user_uuid>/...`
 * with zero traversal segments so storage RLS remains strictly user-isolated.
 */
export function buildVaultMediaStoragePath({
  userId,
  vaultId,
  nodeId,
  fileName,
}: VaultMediaStoragePathInput): string {
  const safeUserId = sanitizeIdSegment(userId, 'userId');
  const safeVaultId = sanitizeIdSegment(vaultId, 'vaultId');
  const safeNodeId = sanitizeIdSegment(nodeId, 'nodeId');
  const safeFile = sanitizeFileSegment(fileName);
  return `${safeUserId}/${safeVaultId}/media/${safeNodeId}-${safeFile}`;
}

export function assertVaultMediaStoragePath(storagePath: string, expectedUserId?: string): void {
  if (!storagePath || storagePath.includes('..') || storagePath.startsWith('/')) {
    throw new Error('Unsafe vault-media storage path rejected.');
  }
  const segments = storagePath.split('/');
  if (segments.length < 3 || !UUID_LIKE_SEGMENT.test(segments[0])) {
    throw new Error('Invariant #5 violation: vault-media path must start with <user_uuid>/...');
  }
  if (expectedUserId && segments[0] !== expectedUserId.trim()) {
    throw new Error('Invariant #5 violation: storage path user prefix mismatch.');
  }
}

async function toBytes(input: Blob | Uint8Array): Promise<Uint8Array> {
  if (input instanceof Uint8Array) return input;
  const buf = await input.arrayBuffer();
  return new Uint8Array(buf);
}

/**
 * Layer 1 Source Sovereignty: upload untouched raw binary to private `vault-media`
 * under `<user_uuid>/<vault_id>/media/...` without lossy rewriting.
 */
export async function uploadVaultMediaBinary(
  input: UploadVaultMediaBinaryInput,
): Promise<VaultMediaUploadResult> {
  const storagePath = buildVaultMediaStoragePath(input);
  assertVaultMediaStoragePath(storagePath, input.userId);
  const bytes = await toBytes(input.blob);
  const sha256 = await computeSha256Hex(bytes);
  const mimeType =
    input.contentType ||
    (input.blob instanceof Blob && input.blob.type) ||
    'application/octet-stream';

  const { error } = await supabase.storage
    .from(VAULT_MEDIA_BUCKET)
    .upload(storagePath, input.blob, {
      contentType: mimeType,
      upsert: true,
    });

  if (error) {
    throw new Error(error.message || 'Failed to upload binary to vault-media.');
  }

  return {
    storagePath,
    sha256,
    mimeType,
    sizeBytes: bytes.byteLength,
  };
}

/**
 * Invariant #5: private `vault-media` URLs MUST be minted via `createSignedUrl`
 * (never `getPublicUrl`).
 */
export async function createSignedMediaUrl(
  storagePath: string,
  expiresInSeconds = DEFAULT_SIGNED_MEDIA_TTL_SECONDS,
): Promise<string> {
  assertVaultMediaStoragePath(storagePath);
  const { data, error } = await supabase.storage
    .from(VAULT_MEDIA_BUCKET)
    .createSignedUrl(storagePath, expiresInSeconds);

  if (error || !data?.signedUrl) {
    throw new Error(error?.message || 'Failed to create signed URL for vault-media.');
  }
  return data.signedUrl;
}
