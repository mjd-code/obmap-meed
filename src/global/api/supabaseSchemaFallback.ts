export interface PostgrestLikeError {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
  status?: number;
}

const MISSING_SCHEMA_CODES = new Set([
  "42703", // Postgres undefined_column
  "42P01", // Postgres undefined_table
  "42883", // Postgres undefined_function
  "PGRST202", // PostgREST missing RPC in schema cache
  "PGRST204", // PostgREST missing column in schema cache
  "PGRST205", // PostgREST missing table in schema cache
]);

/**
 * Detects Postgres/PostgREST schema-cache mismatch errors (column/table/RPC not yet deployed)
 * so client services can fall back to core schema columns without treating RLS/auth errors as fallbacks.
 */
export function isMissingColumnOrSchemaError(
  error: PostgrestLikeError | null | undefined,
): boolean {
  if (!error) return false;
  if (error.code && MISSING_SCHEMA_CODES.has(error.code)) {
    return true;
  }
  const combined = `${error.message ?? ""} ${error.details ?? ""} ${error.hint ?? ""}`;
  return /does not exist|could not find|schema cache/i.test(combined);
}
