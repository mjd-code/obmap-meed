ALTER FUNCTION public.get_vault_role(uuid, uuid) SET search_path = '';
ALTER FUNCTION public.can_read_vault(uuid, uuid) SET search_path = '';

DROP POLICY IF EXISTS "Authenticated users can search profiles" ON public.profiles;
DROP POLICY IF EXISTS "Public can view profiles with usernames" ON public.profiles;

CREATE OR REPLACE FUNCTION public.get_public_profile_by_handle(p_handle text)
RETURNS TABLE (
  user_id uuid,
  username text,
  display_name text,
  full_name text,
  avatar_url text,
  bio text,
  affiliation text,
  orcid_id text,
  headline text,
  is_public boolean,
  account_status text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    p.user_id,
    p.username,
    p.display_name,
    p.display_name AS full_name,
    p.avatar_url,
    p.bio,
    NULL::text AS affiliation,
    NULL::text AS orcid_id,
    NULL::text AS headline,
    p.is_public,
    'approved'::text AS account_status
  FROM public.profiles AS p
  WHERE (
    pg_catalog.lower(pg_catalog.btrim(p.username)) = pg_catalog.lower(pg_catalog.btrim(p_handle))
    OR p.user_id::text = pg_catalog.btrim(p_handle)
  )
    AND (p.username IS NOT NULL OR p.is_public IS TRUE)
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_public_profile_by_handle(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_profile_by_handle(text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.search_collaborator_profiles(p_query text)
RETURNS TABLE (
  user_id uuid,
  email text,
  display_name text,
  avatar_url text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p.user_id, p.email, p.display_name, p.avatar_url
  FROM public.profiles AS p
  WHERE auth.uid() IS NOT NULL
    AND pg_catalog.length(pg_catalog.btrim(p_query)) >= 2
    AND p.user_id <> auth.uid()
    AND (
      pg_catalog.strpos(pg_catalog.lower(coalesce(p.email, '')), pg_catalog.lower(pg_catalog.btrim(p_query))) > 0
      OR pg_catalog.strpos(pg_catalog.lower(coalesce(p.display_name, '')), pg_catalog.lower(pg_catalog.btrim(p_query))) > 0
    )
  ORDER BY p.display_name NULLS LAST, p.user_id
  LIMIT 10;
$$;

REVOKE ALL ON FUNCTION public.search_collaborator_profiles(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.search_collaborator_profiles(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.lookup_user_by_email(p_email text)
RETURNS TABLE (
  user_id uuid,
  email text,
  display_name text,
  avatar_url text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p.user_id, p.email, p.display_name, p.avatar_url
  FROM public.profiles AS p
  WHERE auth.uid() IS NOT NULL
    AND pg_catalog.lower(pg_catalog.btrim(p.email)) = pg_catalog.lower(pg_catalog.btrim(p_email))
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.lookup_user_by_email(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.lookup_user_by_email(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.resolve_username_redirect(p_handle text)
RETURNS TABLE (
  user_id uuid,
  old_username text,
  current_username text,
  expires_at timestamp with time zone
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT r.user_id, r.old_username, p.username AS current_username, r.expires_at
  FROM public.username_redirects AS r
  JOIN public.profiles AS p ON p.user_id = r.user_id
  WHERE pg_catalog.lower(r.old_username) = pg_catalog.lower(pg_catalog.btrim(p_handle))
    AND r.expires_at > pg_catalog.now()
    AND (p.username IS NOT NULL OR p.is_public IS TRUE)
  ORDER BY r.created_at DESC
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.resolve_username_redirect(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_username_redirect(text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_vault_member_profiles(p_vault_id uuid)
RETURNS TABLE (
  user_id uuid,
  email text,
  display_name text,
  avatar_url text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p.user_id, p.email, p.display_name, p.avatar_url
  FROM public.profiles AS p
  WHERE auth.uid() IS NOT NULL
    AND public.has_vault_permission(p_vault_id, 'viewer'::public.vault_member_role)
    AND (
      p.user_id = (
        SELECT v.user_id
        FROM public.user_vaults AS v
        WHERE v.id = p_vault_id
      )
      OR p.user_id IN (
        SELECT m.user_id
        FROM public.vault_members AS m
        WHERE m.vault_id = p_vault_id
      )
    );
$$;

REVOKE ALL ON FUNCTION public.get_vault_member_profiles(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_vault_member_profiles(uuid) TO authenticated;

DROP POLICY IF EXISTS "Authenticated users can upload vault-media assets" ON storage.objects;
CREATE POLICY "Authenticated users can upload their own vault-media assets"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'vault-media'
  AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
);