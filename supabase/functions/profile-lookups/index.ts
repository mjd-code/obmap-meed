import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

type ProfileRow = {
  user_id: string;
  email: string | null;
  display_name: string | null;
  avatar_url: string | null;
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HANDLE_PATTERN = /^[a-z0-9_-]{3,30}$/;
const MEMBER_ROLES = new Set(["admin", "editor", "contributor", "viewer"]);

function respond(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function normalizeHandle(value: string): string {
  return value.trim().replace(/^@+/, "").toLowerCase();
}

function isPublicHandle(value: string): boolean {
  return UUID_PATTERN.test(value) || HANDLE_PATTERN.test(value);
}

async function getAuthenticatedUserId(
  request: Request,
  supabaseUrl: string,
  anonKey: string,
): Promise<string | null> {
  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return null;

  const token = authorization.slice("Bearer ".length).trim();
  if (!token) return null;

  const verifier = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data, error } = await verifier.auth.getClaims(token);
  const claims = data?.claims as Record<string, unknown> | undefined;
  const userId = claims?.sub;
  if (
    error ||
    typeof userId !== "string" ||
    !UUID_PATTERN.test(userId) ||
    claims?.role !== "authenticated" ||
    claims?.is_anonymous === true
  ) {
    return null;
  }
  return userId;
}

async function publicProfile(admin: ReturnType<typeof createClient>, rawHandle: string) {
  const handle = normalizeHandle(rawHandle);
  if (!isPublicHandle(handle)) return { profile: null };

  let query = admin
    .from("profiles")
    .select("user_id, username, display_name, avatar_url, bio, is_public");
  query = UUID_PATTERN.test(handle)
    ? query.eq("user_id", handle)
    : query.eq("username", handle);

  const { data, error } = await query.limit(1).maybeSingle();
  if (error) return null;
  if (!data || (!data.username && data.is_public !== true)) return { profile: null };

  return {
    profile: {
      user_id: data.user_id,
      username: data.username ?? null,
      display_name: data.display_name ?? null,
      full_name: data.display_name ?? null,
      avatar_url: data.avatar_url ?? null,
      bio: data.bio ?? null,
      affiliation: null,
      orcid_id: null,
      headline: null,
      is_public: data.is_public === true,
      account_status: "approved",
    },
  };
}

async function usernameRedirect(admin: ReturnType<typeof createClient>, rawHandle: string) {
  const handle = normalizeHandle(rawHandle);
  if (!HANDLE_PATTERN.test(handle)) return { redirect: null };

  const { data: redirect, error } = await admin
    .from("username_redirects")
    .select("user_id, old_username, expires_at, created_at")
    .eq("old_username", handle)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) return null;
  if (!redirect) return { redirect: null };

  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("username, is_public")
    .eq("user_id", redirect.user_id)
    .maybeSingle();
  if (profileError || !profile || (!profile.username && profile.is_public !== true)) {
    return { redirect: null };
  }

  return {
    redirect: {
      user_id: redirect.user_id,
      old_username: redirect.old_username,
      current_username: profile.username ?? null,
      expires_at: redirect.expires_at,
    },
  };
}

async function searchUsers(
  admin: ReturnType<typeof createClient>,
  userId: string,
  rawQuery: string,
) {
  const query = rawQuery.trim().replace(/[\\%_*]/g, "");
  if (query.length < 2 || query.length > 100) return { users: [] };
  const pattern = `%${query}%`;

  const [emailMatches, nameMatches] = await Promise.all([
    admin
      .from("profiles")
      .select("user_id, email, display_name, avatar_url")
      .neq("user_id", userId)
      .ilike("email", pattern)
      .order("display_name", { ascending: true })
      .limit(10),
    admin
      .from("profiles")
      .select("user_id, email, display_name, avatar_url")
      .neq("user_id", userId)
      .ilike("display_name", pattern)
      .order("display_name", { ascending: true })
      .limit(10),
  ]);

  if (emailMatches.error || nameMatches.error) return null;
  const unique = new Map<string, ProfileRow>();
  for (const row of [...(emailMatches.data ?? []), ...(nameMatches.data ?? [])]) {
    unique.set(row.user_id, row);
  }
  return { users: Array.from(unique.values()).slice(0, 10) };
}

async function userByEmail(admin: ReturnType<typeof createClient>, rawEmail: string) {
  const email = rawEmail.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { user: null };
  }

  const { data, error } = await admin
    .from("profiles")
    .select("user_id, email, display_name, avatar_url")
    .ilike("email", email)
    .limit(1)
    .maybeSingle();
  if (error) return null;
  return { user: data as ProfileRow | null };
}

async function vaultMemberProfiles(
  admin: ReturnType<typeof createClient>,
  userId: string,
  vaultId: string,
) {
  if (!UUID_PATTERN.test(vaultId)) return { profiles: [] };

  const { data: vault, error: vaultError } = await admin
    .from("user_vaults")
    .select("user_id")
    .eq("id", vaultId)
    .maybeSingle();
  if (vaultError) return null;
  if (!vault) return { profiles: [] };

  const { data: membership, error: membershipError } = await admin
    .from("vault_members")
    .select("role")
    .eq("vault_id", vaultId)
    .eq("user_id", userId)
    .maybeSingle();
  if (membershipError) return null;

  const { data: superadmin, error: roleError } = await admin
    .from("user_roles")
    .select("user_id")
    .eq("user_id", userId)
    .eq("role", "superadmin")
    .limit(1)
    .maybeSingle();
  if (roleError) return null;

  const authorized =
    vault.user_id === userId ||
    (membership?.role != null && MEMBER_ROLES.has(membership.role)) ||
    superadmin != null;
  if (!authorized) return { profiles: [] };

  const { data: members, error: membersError } = await admin
    .from("vault_members")
    .select("user_id")
    .eq("vault_id", vaultId);
  if (membersError) return null;

  const userIds = Array.from(new Set([vault.user_id, ...(members ?? []).map((member) => member.user_id)]));
  const { data: profiles, error: profileError } = await admin
    .from("profiles")
    .select("user_id, email, display_name, avatar_url")
    .in("user_id", userIds);
  if (profileError) return null;
  return { profiles: profiles ?? [] };
}

Deno.serve(async (request: Request): Promise<Response> => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return respond({ error: "Method not allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return respond({ error: "Service unavailable" }, 500);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return respond({ error: "Invalid request" }, 400);
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return respond({ error: "Invalid request" }, 400);
  }

  const payload = body as Record<string, unknown>;
  const action = payload.action;
  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  try {
    if (action === "public-profile") {
      if (typeof payload.handle !== "string" || payload.handle.length > 100) {
        return respond({ error: "Invalid handle" }, 400);
      }
      const result = await publicProfile(admin, payload.handle);
      return result ? respond(result) : respond({ error: "Lookup failed" }, 500);
    }

    if (action === "username-redirect") {
      if (typeof payload.handle !== "string" || payload.handle.length > 100) {
        return respond({ error: "Invalid handle" }, 400);
      }
      const result = await usernameRedirect(admin, payload.handle);
      return result ? respond(result) : respond({ error: "Lookup failed" }, 500);
    }

    if (
      action !== "search-users" &&
      action !== "lookup-email" &&
      action !== "vault-member-profiles"
    ) {
      return respond({ error: "Unknown action" }, 400);
    }

    const userId = await getAuthenticatedUserId(request, supabaseUrl, anonKey);
    if (!userId) return respond({ error: "Unauthorized" }, 401);

    if (action === "search-users") {
      if (typeof payload.query !== "string") return respond({ error: "Invalid query" }, 400);
      const result = await searchUsers(admin, userId, payload.query);
      return result ? respond(result) : respond({ error: "Lookup failed" }, 500);
    }

    if (action === "lookup-email") {
      if (typeof payload.email !== "string") return respond({ error: "Invalid email" }, 400);
      const result = await userByEmail(admin, payload.email);
      return result ? respond(result) : respond({ error: "Lookup failed" }, 500);
    }

    if (typeof payload.vaultId !== "string") return respond({ error: "Invalid vault" }, 400);
    const result = await vaultMemberProfiles(admin, userId, payload.vaultId);
    return result ? respond(result) : respond({ error: "Lookup failed" }, 500);
  } catch {
    return respond({ error: "Lookup failed" }, 500);
  }
});