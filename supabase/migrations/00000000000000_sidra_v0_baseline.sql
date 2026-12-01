-- =============================================================================
-- Sidra v0.0.0 Baseline Schema (Squashed from 7 Pre-Release Migrations)
-- =============================================================================
-- Generated during Fresh Cutover v0.0.0 from chronological v1 migrations.
-- Historical individual migrations are archived read-only in:
--   docs/_archive/v1/supabase-migrations/
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Section 1: Core Profiles, User Storage Quota & Avatar Bucket Policies
-- Archived Source: 20251207180819_e7543200-4d7a-4415-b876-ec6ffb158cc0.sql
-- -----------------------------------------------------------------------------
-- Create profiles table for user management
CREATE TABLE public.profiles (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  display_name TEXT,
  avatar_url TEXT,
  bio TEXT,
  is_public BOOLEAN NOT NULL DEFAULT true,
  preferences JSONB DEFAULT '{}',
  login_attempts INTEGER NOT NULL DEFAULT 0,
  last_login_attempt TIMESTAMP WITH TIME ZONE,
  email_verified BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Users can view their own profile
CREATE POLICY "Users can view own profile"
ON public.profiles FOR SELECT
USING (auth.uid() = user_id);

-- Users can view public profiles
CREATE POLICY "Anyone can view public profiles"
ON public.profiles FOR SELECT
USING (is_public = true);

-- Users can update their own profile
CREATE POLICY "Users can update own profile"
ON public.profiles FOR UPDATE
USING (auth.uid() = user_id);

-- Users can insert their own profile
CREATE POLICY "Users can insert own profile"
ON public.profiles FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Users can delete their own profile
CREATE POLICY "Users can delete own profile"
ON public.profiles FOR DELETE
USING (auth.uid() = user_id);

-- Create function to handle new user registration
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, email, display_name, email_verified)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name', split_part(NEW.email, '@', 1)),
    COALESCE((NEW.raw_user_meta_data ->> 'email_verified')::boolean, false)
  );
  RETURN NEW;
END;
$$;

-- Trigger to create profile on user signup
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Function to update timestamps
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Trigger for automatic timestamp updates
CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Create avatars storage bucket
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('avatars', 'avatars', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

-- Storage policies for avatars
CREATE POLICY "Avatar images are publicly accessible"
ON storage.objects FOR SELECT
USING (bucket_id = 'avatars');

CREATE POLICY "Users can upload their own avatar"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can update their own avatar"
ON storage.objects FOR UPDATE
USING (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can delete their own avatar"
ON storage.objects FOR DELETE
USING (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);

-- -----------------------------------------------------------------------------
-- Section 2: Vaults, Notes, Links, Media Storage & Core Sync
-- Archived Source: 20251207183100_cd9323ad-684f-498a-8ca7-853e472c6083.sql
-- -----------------------------------------------------------------------------
-- Create user_vaults table for cloud-synced vaults with user isolation
CREATE TABLE public.user_vaults (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    graph_data JSONB NOT NULL DEFAULT '{"nodes": [], "links": []}'::jsonb,
    graph_config JSONB DEFAULT '{}'::jsonb,
    backup_config JSONB DEFAULT '{}'::jsonb,
    is_encrypted BOOLEAN NOT NULL DEFAULT false,
    encryption_key_hash TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    last_synced_at TIMESTAMP WITH TIME ZONE,
    CONSTRAINT unique_user_vault_name UNIQUE (user_id, name)
);

-- Create user_api_keys table for secure per-user API key management
CREATE TABLE public.user_api_keys (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL,
    name TEXT NOT NULL,
    key_hash TEXT NOT NULL,
    key_prefix TEXT NOT NULL,
    permissions JSONB NOT NULL DEFAULT '["read"]'::jsonb,
    last_used_at TIMESTAMP WITH TIME ZONE,
    expires_at TIMESTAMP WITH TIME ZONE,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create vault_history table for undo/redo with user isolation
CREATE TABLE public.vault_history (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    vault_id UUID NOT NULL REFERENCES public.user_vaults(id) ON DELETE CASCADE,
    user_id UUID NOT NULL,
    snapshot JSONB NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create vault_backups table with user isolation
CREATE TABLE public.vault_backups (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    vault_id UUID NOT NULL REFERENCES public.user_vaults(id) ON DELETE CASCADE,
    user_id UUID NOT NULL,
    nodes JSONB NOT NULL DEFAULT '[]'::jsonb,
    links JSONB NOT NULL DEFAULT '[]'::jsonb,
    reason TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on all tables
ALTER TABLE public.user_vaults ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vault_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vault_backups ENABLE ROW LEVEL SECURITY;

-- RLS Policies for user_vaults (complete data isolation)
CREATE POLICY "Users can view own vaults" ON public.user_vaults
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can create own vaults" ON public.user_vaults
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own vaults" ON public.user_vaults
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own vaults" ON public.user_vaults
    FOR DELETE USING (auth.uid() = user_id);

-- RLS Policies for user_api_keys (complete data isolation)
CREATE POLICY "Users can view own API keys" ON public.user_api_keys
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can create own API keys" ON public.user_api_keys
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own API keys" ON public.user_api_keys
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own API keys" ON public.user_api_keys
    FOR DELETE USING (auth.uid() = user_id);

-- RLS Policies for vault_history (complete data isolation)
CREATE POLICY "Users can view own vault history" ON public.vault_history
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can create own vault history" ON public.vault_history
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own vault history" ON public.vault_history
    FOR DELETE USING (auth.uid() = user_id);

-- RLS Policies for vault_backups (complete data isolation)
CREATE POLICY "Users can view own vault backups" ON public.vault_backups
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can create own vault backups" ON public.vault_backups
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own vault backups" ON public.vault_backups
    FOR DELETE USING (auth.uid() = user_id);

-- Create indexes for performance
CREATE INDEX idx_user_vaults_user_id ON public.user_vaults(user_id);
CREATE INDEX idx_user_api_keys_user_id ON public.user_api_keys(user_id);
CREATE INDEX idx_vault_history_vault_id ON public.vault_history(vault_id);
CREATE INDEX idx_vault_backups_vault_id ON public.vault_backups(vault_id);

-- Triggers for updated_at
CREATE TRIGGER update_user_vaults_updated_at
    BEFORE UPDATE ON public.user_vaults
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_user_api_keys_updated_at
    BEFORE UPDATE ON public.user_api_keys
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

-- -----------------------------------------------------------------------------
-- Section 3: Vault Graph Config & Visual Workspace Metadata
-- Archived Source: 20260918120633_ad98b0f0-2227-46ea-99b2-5d569a098975.sql
-- -----------------------------------------------------------------------------
CREATE TABLE public.user_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  vault_id uuid REFERENCES public.user_vaults(id) ON DELETE CASCADE,
  section text NOT NULL,
  version integer NOT NULL DEFAULT 1,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  device_id text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_settings TO authenticated;
GRANT ALL ON public.user_settings TO service_role;

ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own settings"
ON public.user_settings
FOR ALL
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

CREATE UNIQUE INDEX user_settings_unique_scope
  ON public.user_settings (user_id, section, COALESCE(vault_id, '00000000-0000-0000-0000-000000000000'::uuid));

CREATE INDEX user_settings_user_idx ON public.user_settings (user_id);

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER update_user_settings_updated_at
BEFORE UPDATE ON public.user_settings
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- -----------------------------------------------------------------------------
-- Section 4: Collaboration, Vault Members, Revisions, Merge Requests & Publishing
-- Archived Source: 20261031000000_v4_collaboration_and_publishing.sql
-- -----------------------------------------------------------------------------
-- ==============================================================================
-- TAHAP 1: FONDASI DATABASE & KONTROL AKSES (COLLABORATION & PUBLISHING)
-- ==============================================================================

-- 1. ENUMS
DO $$ BEGIN
  CREATE TYPE public.app_role AS ENUM ('superadmin', 'member');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE public.vault_member_role AS ENUM ('admin', 'editor', 'contributor', 'viewer');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE public.note_status AS ENUM ('draft', 'in_review', 'published', 'archived');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- 2. TABEL: user_roles (Platform-level roles)
CREATE TABLE IF NOT EXISTS public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL DEFAULT 'member',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  CONSTRAINT unique_user_platform_role UNIQUE (user_id, role)
);

-- 3. TABEL: vault_members (Per-vault collaboration roles)
CREATE TABLE IF NOT EXISTS public.vault_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vault_id UUID NOT NULL REFERENCES public.user_vaults(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  role public.vault_member_role NOT NULL DEFAULT 'viewer',
  invited_by UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  CONSTRAINT unique_vault_member UNIQUE (vault_id, user_id)
);

-- 4. TABEL: notes (Granular note storage)
CREATE TABLE IF NOT EXISTS public.notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vault_id UUID NOT NULL REFERENCES public.user_vaults(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT 'Untitled',
  content TEXT NOT NULL DEFAULT '',
  frontmatter JSONB NOT NULL DEFAULT '{}'::jsonb,
  status public.note_status NOT NULL DEFAULT 'draft',
  version INTEGER NOT NULL DEFAULT 1,
  author_id UUID NOT NULL,
  published_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  CONSTRAINT unique_vault_note_slug UNIQUE (vault_id, slug)
);

-- 5. TABEL: note_revisions (Audit riwayat perubahan & visual diff)
CREATE TABLE IF NOT EXISTS public.note_revisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  note_id UUID NOT NULL REFERENCES public.notes(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  frontmatter JSONB NOT NULL DEFAULT '{}'::jsonb,
  diff_summary TEXT,
  created_by UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- 6. TABEL: note_links (Indeks relasi graf visual [[wiki-links]])
CREATE TABLE IF NOT EXISTS public.note_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vault_id UUID NOT NULL REFERENCES public.user_vaults(id) ON DELETE CASCADE,
  source_note_id UUID NOT NULL REFERENCES public.notes(id) ON DELETE CASCADE,
  target_slug TEXT NOT NULL,
  target_note_id UUID REFERENCES public.notes(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  CONSTRAINT unique_source_target_link UNIQUE (source_note_id, target_slug)
);

-- 7. TABEL: audit_logs (Kepatuhan & jejak audit superadmin)
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID NOT NULL,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Indexing untuk query cepat
CREATE INDEX IF NOT EXISTS idx_user_roles_user_id ON public.user_roles(user_id);
CREATE INDEX IF NOT EXISTS idx_vault_members_vault_user ON public.vault_members(vault_id, user_id);
CREATE INDEX IF NOT EXISTS idx_notes_vault_status ON public.notes(vault_id, status);
CREATE INDEX IF NOT EXISTS idx_notes_slug ON public.notes(slug);
CREATE INDEX IF NOT EXISTS idx_note_revisions_note_id ON public.note_revisions(note_id);
CREATE INDEX IF NOT EXISTS idx_note_links_vault_id ON public.note_links(vault_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_action ON public.audit_logs(actor_id, action);

-- Trigger updated_at otomatis
CREATE TRIGGER update_user_roles_updated_at
  BEFORE UPDATE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_vault_members_updated_at
  BEFORE UPDATE ON public.vault_members
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_notes_updated_at
  BEFORE UPDATE ON public.notes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ==============================================================================
-- 8. FUNGSI KEAMANAN (SECURITY DEFINER)
-- ==============================================================================

-- Cek apakah user saat ini adalah superadmin
CREATE OR REPLACE FUNCTION public.is_superadmin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'superadmin'
  );
$$;

-- Cek hierarki izin per-vault
CREATE OR REPLACE FUNCTION public.has_vault_permission(
  _vault_id UUID,
  _required_role public.vault_member_role
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _user_id UUID := auth.uid();
  _is_owner BOOLEAN;
  _member_role public.vault_member_role;
BEGIN
  IF _user_id IS NULL THEN
    RETURN FALSE;
  END IF;

  -- 1. Pemilik vault (user_vaults.user_id) otomatis memiliki hak penuh (Admin)
  SELECT EXISTS(
    SELECT 1 FROM public.user_vaults
    WHERE id = _vault_id AND user_id = _user_id
  ) INTO _is_owner;

  IF _is_owner THEN
    RETURN TRUE;
  END IF;

  -- 2. Evaluasi keanggotaan di vault_members
  SELECT role INTO _member_role
  FROM public.vault_members
  WHERE vault_id = _vault_id AND user_id = _user_id;

  IF _member_role IS NULL THEN
    RETURN FALSE;
  END IF;

  -- 3. Cek hierarki role
  CASE _required_role
    WHEN 'viewer' THEN
      RETURN _member_role IN ('admin', 'editor', 'contributor', 'viewer');
    WHEN 'contributor' THEN
      RETURN _member_role IN ('admin', 'editor', 'contributor');
    WHEN 'editor' THEN
      RETURN _member_role IN ('admin', 'editor');
    WHEN 'admin' THEN
      RETURN _member_role = 'admin';
    ELSE
      RETURN FALSE;
  END CASE;
END;
$$;

-- ==============================================================================
-- 9. ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vault_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.note_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.note_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Policies: user_roles
CREATE POLICY "Users can view own role or superadmin can view all"
  ON public.user_roles FOR SELECT
  USING (auth.uid() = user_id OR public.is_superadmin());

CREATE POLICY "Only superadmin can modify user_roles"
  ON public.user_roles FOR ALL
  TO authenticated
  USING (public.is_superadmin())
  WITH CHECK (public.is_superadmin());

-- Policies: vault_members
CREATE POLICY "Members can view vault membership"
  ON public.vault_members FOR SELECT
  TO authenticated
  USING (public.has_vault_permission(vault_id, 'viewer') OR public.is_superadmin());

CREATE POLICY "Admins can manage vault membership"
  ON public.vault_members FOR ALL
  TO authenticated
  USING (public.has_vault_permission(vault_id, 'admin') OR public.is_superadmin())
  WITH CHECK (public.has_vault_permission(vault_id, 'admin') OR public.is_superadmin());

-- Policies: notes
-- Catatan 'published' dapat diakses anon/siapa saja (Portal Pembaca Publik /p/:slug)
CREATE POLICY "Public read for published notes or member read for drafts"
  ON public.notes FOR SELECT
  USING (status = 'published' OR public.has_vault_permission(vault_id, 'viewer') OR public.is_superadmin());

CREATE POLICY "Contributors can create notes"
  ON public.notes FOR INSERT
  TO authenticated
  WITH CHECK (
    (public.has_vault_permission(vault_id, 'contributor') AND auth.uid() = author_id)
    OR public.is_superadmin()
  );

CREATE POLICY "Editors can update any note, contributors can update own drafts"
  ON public.notes FOR UPDATE
  TO authenticated
  USING (
    public.has_vault_permission(vault_id, 'editor')
    OR (public.has_vault_permission(vault_id, 'contributor') AND author_id = auth.uid() AND status != 'published')
    OR public.is_superadmin()
  );

CREATE POLICY "Admins can delete notes"
  ON public.notes FOR DELETE
  TO authenticated
  USING (public.has_vault_permission(vault_id, 'admin') OR public.is_superadmin());

-- Policies: note_revisions
CREATE POLICY "Members can view revisions"
  ON public.note_revisions FOR SELECT
  TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.notes WHERE notes.id = note_revisions.note_id AND public.has_vault_permission(notes.vault_id, 'viewer'))
    OR public.is_superadmin()
  );

CREATE POLICY "Contributors can create revisions"
  ON public.note_revisions FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.notes WHERE notes.id = note_revisions.note_id AND public.has_vault_permission(notes.vault_id, 'contributor'))
    OR public.is_superadmin()
  );

-- Policies: note_links
CREATE POLICY "Public read for links of published notes or members read all"
  ON public.note_links FOR SELECT
  USING (
    public.has_vault_permission(vault_id, 'viewer')
    OR EXISTS (SELECT 1 FROM public.notes WHERE notes.id = note_links.source_note_id AND notes.status = 'published')
    OR public.is_superadmin()
  );

CREATE POLICY "Editors can manage note links"
  ON public.note_links FOR ALL
  TO authenticated
  USING (public.has_vault_permission(vault_id, 'editor') OR public.is_superadmin())
  WITH CHECK (public.has_vault_permission(vault_id, 'editor') OR public.is_superadmin());

-- Policies: audit_logs
CREATE POLICY "Users can view own actions, superadmins view all"
  ON public.audit_logs FOR SELECT
  TO authenticated
  USING (actor_id = auth.uid() OR public.is_superadmin());

CREATE POLICY "Authenticated users can record audit logs"
  ON public.audit_logs FOR INSERT
  TO authenticated
  WITH CHECK (actor_id = auth.uid() OR public.is_superadmin());

-- ==============================================================================
-- 10. GRANTS PERMISSIONS
-- ==============================================================================

GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.vault_members TO authenticated;
GRANT ALL ON public.vault_members TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.notes TO authenticated;
GRANT SELECT ON public.notes TO anon; -- Izin akses baca untuk publik
GRANT ALL ON public.notes TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.note_revisions TO authenticated;
GRANT ALL ON public.note_revisions TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.note_links TO authenticated;
GRANT SELECT ON public.note_links TO anon; -- Izin render graf untuk publik
GRANT ALL ON public.note_links TO service_role;

GRANT SELECT, INSERT ON public.audit_logs TO authenticated;
GRANT ALL ON public.audit_logs TO service_role;

-- ==============================================================================
-- 11. STORAGE BUCKET: vault-media
-- ==============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'vault-media',
  'vault-media',
  true,
  10485760, -- Batas maks 10MB
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml']
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public read for vault-media assets"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'vault-media');

CREATE POLICY "Authenticated users can upload vault-media assets"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'vault-media');

CREATE POLICY "Authenticated users can update their uploaded assets"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'vault-media' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Authenticated users can delete their uploaded assets"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'vault-media' AND auth.uid()::text = (storage.foldername(name))[1]);

-- -----------------------------------------------------------------------------
-- Section 5: Community Canonical Namespace, Reserved Slugs & Profile Enhancements
-- Archived Source: 20261114000000_v4_1_step_01_1_and_01_2_schema_and_reserved_slugs.sql
-- -----------------------------------------------------------------------------
-- ==============================================================================
-- V4.1 (STEP-01.1 & STEP-01.2): SCHEMA PARITY, USERNAME REDIRECTS, VCS CLOUD,
-- AND RESERVED_SLUGS HANDLE PROTECTION
-- ==============================================================================

-- 1. EXTEND public.profiles WITH username & full_name + RESERVED_SLUGS GUARD
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS username TEXT,
  ADD COLUMN IF NOT EXISTS full_name TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_username_lower_unique
  ON public.profiles (LOWER(username))
  WHERE username IS NOT NULL;

DO $$ BEGIN
  ALTER TABLE public.profiles
    DROP CONSTRAINT IF EXISTS profiles_username_format_and_reserved_check;
  ALTER TABLE public.profiles
    ADD CONSTRAINT profiles_username_format_and_reserved_check
    CHECK (
      username IS NULL OR (
        username ~ '^[a-z0-9_-]{3,30}$'
        AND LOWER(username) NOT IN (
          'app', 'vaults', 'editor', 'auth', 'admin', 'explore', 'install',
          'settings', 'api', 'assets', 'p', 'pricing', 'docs',
          'help', 'legal', 'about', 'login', 'signup',
          'profile', 'public', 'vault', 'graph', 'root',
          'register', 'dashboard', 'static', 'system',
          'terms', 'privacy', 'status'
        )
      )
    );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- 2. TABEL: public.username_redirects (14-day redirect reservation)
CREATE TABLE IF NOT EXISTS public.username_redirects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  old_username TEXT NOT NULL,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_username_redirects_old_lower
  ON public.username_redirects (LOWER(old_username));
CREATE INDEX IF NOT EXISTS idx_username_redirects_expires_at
  ON public.username_redirects (expires_at);

ALTER TABLE public.username_redirects ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read active username redirects" ON public.username_redirects;
CREATE POLICY "Public can read active username redirects"
  ON public.username_redirects FOR SELECT
  TO anon, authenticated
  USING (expires_at > now());

DROP POLICY IF EXISTS "Users can manage own username redirects" ON public.username_redirects;
CREATE POLICY "Users can manage own username redirects"
  ON public.username_redirects FOR ALL
  TO authenticated
  USING (auth.uid() = user_id OR public.is_superadmin())
  WITH CHECK (auth.uid() = user_id OR public.is_superadmin());

GRANT SELECT ON public.username_redirects TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.username_redirects TO authenticated, service_role;

-- 3. TABEL: public.vault_branches (VCS Cloud branches)
CREATE TABLE IF NOT EXISTS public.vault_branches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vault_id UUID NOT NULL REFERENCES public.user_vaults(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT false,
  is_protected BOOLEAN NOT NULL DEFAULT false,
  is_archived BOOLEAN NOT NULL DEFAULT false,
  auto_delete_on_merge BOOLEAN NOT NULL DEFAULT false,
  created_by UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  CONSTRAINT unique_vault_branch_name UNIQUE (vault_id, name)
);

CREATE INDEX IF NOT EXISTS idx_vault_branches_vault_id ON public.vault_branches(vault_id);

DROP TRIGGER IF EXISTS update_vault_branches_updated_at ON public.vault_branches;
CREATE TRIGGER update_vault_branches_updated_at
  BEFORE UPDATE ON public.vault_branches
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.vault_branches ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Vault members can read branches" ON public.vault_branches;
CREATE POLICY "Vault members can read branches"
  ON public.vault_branches FOR SELECT
  TO authenticated
  USING (public.has_vault_permission(vault_id, 'viewer'::public.vault_member_role));

DROP POLICY IF EXISTS "Editors and admins can manage branches" ON public.vault_branches;
CREATE POLICY "Editors and admins can manage branches"
  ON public.vault_branches FOR ALL
  TO authenticated
  USING (public.has_vault_permission(vault_id, 'editor'::public.vault_member_role))
  WITH CHECK (public.has_vault_permission(vault_id, 'editor'::public.vault_member_role));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.vault_branches TO authenticated, service_role;

-- 4. TABEL: public.vcs_blobs (Content-addressable deduplicated document blobs)
CREATE TABLE IF NOT EXISTS public.vcs_blobs (
  blob_hash TEXT PRIMARY KEY,
  vault_id UUID NOT NULL REFERENCES public.user_vaults(id) ON DELETE CASCADE,
  content_text TEXT NOT NULL,
  mime_type TEXT NOT NULL DEFAULT 'text/markdown',
  size_bytes INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_vcs_blobs_vault_id ON public.vcs_blobs(vault_id);

ALTER TABLE public.vcs_blobs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Vault members can read vcs blobs" ON public.vcs_blobs;
CREATE POLICY "Vault members can read vcs blobs"
  ON public.vcs_blobs FOR SELECT
  TO authenticated
  USING (public.has_vault_permission(vault_id, 'viewer'::public.vault_member_role));

DROP POLICY IF EXISTS "Contributors and above can create vcs blobs" ON public.vcs_blobs;
CREATE POLICY "Contributors and above can create vcs blobs"
  ON public.vcs_blobs FOR INSERT
  TO authenticated
  WITH CHECK (public.has_vault_permission(vault_id, 'contributor'::public.vault_member_role));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.vcs_blobs TO authenticated, service_role;

-- 5. TABEL: public.vcs_commits (Explicit named VCS commits)
CREATE TABLE IF NOT EXISTS public.vcs_commits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vault_id UUID NOT NULL REFERENCES public.user_vaults(id) ON DELETE CASCADE,
  branch_id UUID NOT NULL REFERENCES public.vault_branches(id) ON DELETE CASCADE,
  commit_hash TEXT NOT NULL,
  parent_commit_id UUID REFERENCES public.vcs_commits(id) ON DELETE SET NULL,
  message TEXT NOT NULL,
  scope TEXT NOT NULL DEFAULT 'vault',
  target_path TEXT,
  author_id UUID NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  is_revert BOOLEAN NOT NULL DEFAULT false,
  reverted_commit_id UUID REFERENCES public.vcs_commits(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_vcs_commits_vault_branch ON public.vcs_commits(vault_id, branch_id, created_at DESC);

ALTER TABLE public.vcs_commits ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Vault members can read vcs commits" ON public.vcs_commits;
CREATE POLICY "Vault members can read vcs commits"
  ON public.vcs_commits FOR SELECT
  TO authenticated
  USING (public.has_vault_permission(vault_id, 'viewer'::public.vault_member_role));

DROP POLICY IF EXISTS "Contributors and above can write vcs commits" ON public.vcs_commits;
CREATE POLICY "Contributors and above can write vcs commits"
  ON public.vcs_commits FOR ALL
  TO authenticated
  USING (public.has_vault_permission(vault_id, 'contributor'::public.vault_member_role))
  WITH CHECK (public.has_vault_permission(vault_id, 'contributor'::public.vault_member_role));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.vcs_commits TO authenticated, service_role;

-- 6. TABEL: public.vcs_commit_items (Snapshot manifest items per commit)
CREATE TABLE IF NOT EXISTS public.vcs_commit_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  commit_id UUID NOT NULL REFERENCES public.vcs_commits(id) ON DELETE CASCADE,
  path TEXT NOT NULL,
  blob_hash TEXT NOT NULL REFERENCES public.vcs_blobs(blob_hash) ON DELETE RESTRICT,
  item_type TEXT NOT NULL DEFAULT 'file',
  title TEXT NOT NULL,
  change_type TEXT NOT NULL DEFAULT 'modified',
  size_bytes INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_vcs_commit_items_commit_id ON public.vcs_commit_items(commit_id);

ALTER TABLE public.vcs_commit_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Vault members can read vcs commit items" ON public.vcs_commit_items;
CREATE POLICY "Vault members can read vcs commit items"
  ON public.vcs_commit_items FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.vcs_commits c
      WHERE c.id = commit_id
        AND public.has_vault_permission(c.vault_id, 'viewer'::public.vault_member_role)
    )
  );

DROP POLICY IF EXISTS "Contributors and above can write vcs commit items" ON public.vcs_commit_items;
CREATE POLICY "Contributors and above can write vcs commit items"
  ON public.vcs_commit_items FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.vcs_commits c
      WHERE c.id = commit_id
        AND public.has_vault_permission(c.vault_id, 'contributor'::public.vault_member_role)
    )
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON public.vcs_commit_items TO authenticated, service_role;

-- 7. TABEL: public.vcs_merge_requests (Branch merge proposals)
CREATE TABLE IF NOT EXISTS public.vcs_merge_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vault_id UUID NOT NULL REFERENCES public.user_vaults(id) ON DELETE CASCADE,
  source_branch_id UUID NOT NULL REFERENCES public.vault_branches(id) ON DELETE CASCADE,
  target_branch_id UUID NOT NULL REFERENCES public.vault_branches(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  author_id UUID NOT NULL,
  merged_by UUID,
  merged_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_vcs_merge_requests_vault_id ON public.vcs_merge_requests(vault_id);

DROP TRIGGER IF EXISTS update_vcs_merge_requests_updated_at ON public.vcs_merge_requests;
CREATE TRIGGER update_vcs_merge_requests_updated_at
  BEFORE UPDATE ON public.vcs_merge_requests
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.vcs_merge_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Vault members can read merge requests" ON public.vcs_merge_requests;
CREATE POLICY "Vault members can read merge requests"
  ON public.vcs_merge_requests FOR SELECT
  TO authenticated
  USING (public.has_vault_permission(vault_id, 'viewer'::public.vault_member_role));

DROP POLICY IF EXISTS "Contributors and above can create merge requests" ON public.vcs_merge_requests;
CREATE POLICY "Contributors and above can create merge requests"
  ON public.vcs_merge_requests FOR INSERT
  TO authenticated
  WITH CHECK (public.has_vault_permission(vault_id, 'contributor'::public.vault_member_role));

DROP POLICY IF EXISTS "Editors and admins can update merge requests" ON public.vcs_merge_requests;
CREATE POLICY "Editors and admins can update merge requests"
  ON public.vcs_merge_requests FOR UPDATE
  TO authenticated
  USING (public.has_vault_permission(vault_id, 'editor'::public.vault_member_role));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.vcs_merge_requests TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Section 6: Release Stage Gate, Partner Invitations, Policy Engine & Audit Logs
-- Archived Source: 20261114010000_v4_2_step_01_3_to_01_4_stage_gate_and_policy_engine.sql
-- -----------------------------------------------------------------------------
-- Sidra v0.0.0 — Stage Gate & Policy Engine (STEP-01.3 & STEP-01.4)
-- Implements:
--   1. Release Stage Gate & Individual Per-User Admin Approval Queue (ADR-0009, FR-STAGE-001..003)
--   2. 4-State Vault Visibility State Machine, Default CC BY-SA 4.0 License, Share Links,
--      Extended Vault Roles ('commenter', 'guest'), and Symmetric can_access_resource() (ADR-0009, ADR-0010)

-- ---------------------------------------------------------------------------
-- 1. Release Stage & Account Status Enums + Profiles Account Status
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'release_stage' AND typnamespace = 'public'::regnamespace) THEN
    CREATE TYPE public.release_stage AS ENUM (
      'stage_1_partner',
      'stage_2_community_beta',
      'stage_3_commercial_ga'
    );
  END IF;
END$$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'account_status' AND typnamespace = 'public'::regnamespace) THEN
    CREATE TYPE public.account_status AS ENUM (
      'pending_approval',
      'approved',
      'suspended'
    );
  END IF;
END$$;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS account_status public.account_status NOT NULL DEFAULT 'approved';

CREATE INDEX IF NOT EXISTS idx_profiles_account_status
  ON public.profiles(account_status);

-- ---------------------------------------------------------------------------
-- 2. Platform Settings (release_stage runtime switch, seeded Stage 1)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.platform_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by UUID,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.platform_settings (key, value)
VALUES ('release_stage', '"stage_1_partner"'::jsonb)
ON CONFLICT (key) DO NOTHING;

ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "platform_settings_public_read" ON public.platform_settings;
CREATE POLICY "platform_settings_public_read"
  ON public.platform_settings
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "platform_settings_superadmin_write" ON public.platform_settings;
CREATE POLICY "platform_settings_superadmin_write"
  ON public.platform_settings
  FOR ALL
  TO authenticated
  USING (public.is_superadmin())
  WITH CHECK (public.is_superadmin());

GRANT SELECT ON public.platform_settings TO anon;
GRANT ALL ON public.platform_settings TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3. Partner Invitations (Stage 1 Closed Partner Pilot)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.partner_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  invite_code TEXT UNIQUE NOT NULL,
  invited_by UUID NOT NULL,
  accepted_by UUID,
  accepted_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'revoked', 'expired')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_partner_invitations_code
  ON public.partner_invitations(invite_code);
CREATE INDEX IF NOT EXISTS idx_partner_invitations_email
  ON public.partner_invitations(lower(email));

ALTER TABLE public.partner_invitations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "partner_invitations_superadmin_all" ON public.partner_invitations;
CREATE POLICY "partner_invitations_superadmin_all"
  ON public.partner_invitations
  FOR ALL
  TO authenticated
  USING (public.is_superadmin())
  WITH CHECK (public.is_superadmin());

DROP POLICY IF EXISTS "partner_invitations_redeem_self" ON public.partner_invitations;
CREATE POLICY "partner_invitations_redeem_self"
  ON public.partner_invitations
  FOR SELECT
  TO authenticated
  USING (
    status = 'pending'
    AND (
      lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
      OR accepted_by = auth.uid()
    )
  );

DROP POLICY IF EXISTS "partner_invitations_accept_self" ON public.partner_invitations;
CREATE POLICY "partner_invitations_accept_self"
  ON public.partner_invitations
  FOR UPDATE
  TO authenticated
  USING (
    status = 'pending'
    AND expires_at > now()
    AND (
      lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
      OR accepted_by IS NULL
    )
  )
  WITH CHECK (
    status = 'accepted'
    AND accepted_by = auth.uid()
  );

GRANT ALL ON public.partner_invitations TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 4. Extended Vault Roles & 4-State Visibility + Default CC BY-SA 4.0 License
-- ---------------------------------------------------------------------------
ALTER TYPE public.vault_member_role ADD VALUE IF NOT EXISTS 'commenter';
ALTER TYPE public.vault_member_role ADD VALUE IF NOT EXISTS 'guest';

ALTER TABLE public.user_vaults
  ADD COLUMN IF NOT EXISTS visibility TEXT NOT NULL DEFAULT 'private'
    CHECK (visibility IN ('private', 'shared', 'public_unlisted', 'public_listed'));

ALTER TABLE public.user_vaults
  ADD COLUMN IF NOT EXISTS default_license TEXT NOT NULL DEFAULT 'CC BY-SA 4.0';

CREATE INDEX IF NOT EXISTS idx_user_vaults_visibility
  ON public.user_vaults(visibility);

-- ---------------------------------------------------------------------------
-- 5. Share Links Table (Secret Capability Tokens for Shared Vaults/Notes)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.share_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vault_id UUID NOT NULL REFERENCES public.user_vaults(id) ON DELETE CASCADE,
  note_id UUID REFERENCES public.notes(id) ON DELETE CASCADE,
  token_hash TEXT UNIQUE NOT NULL,
  role public.vault_member_role NOT NULL DEFAULT 'guest',
  expires_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_share_links_vault_id
  ON public.share_links(vault_id);
CREATE INDEX IF NOT EXISTS idx_share_links_token_hash
  ON public.share_links(token_hash);

ALTER TABLE public.share_links ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "share_links_owner_admin_manage" ON public.share_links;
CREATE POLICY "share_links_owner_admin_manage"
  ON public.share_links
  FOR ALL
  TO authenticated
  USING (
    public.is_superadmin()
    OR EXISTS (
      SELECT 1 FROM public.user_vaults uv
      WHERE uv.id = share_links.vault_id AND uv.user_id = auth.uid()
    )
    OR public.has_vault_permission(share_links.vault_id, 'admin'::public.vault_member_role)
  )
  WITH CHECK (
    public.is_superadmin()
    OR EXISTS (
      SELECT 1 FROM public.user_vaults uv
      WHERE uv.id = share_links.vault_id AND uv.user_id = auth.uid()
    )
    OR public.has_vault_permission(share_links.vault_id, 'admin'::public.vault_member_role)
  );

GRANT ALL ON public.share_links TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 6. Symmetric Two-Layer RBAC Helper: public.can_access_resource
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.can_access_resource(
  _user_id UUID,
  _vault_id UUID,
  _action TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_owner_id UUID;
  v_visibility TEXT;
  v_member_role TEXT;
  v_account_status TEXT;
  v_is_superadmin BOOLEAN := FALSE;
BEGIN
  IF _vault_id IS NULL THEN
    RETURN FALSE;
  END IF;

  SELECT uv.user_id, uv.visibility
    INTO v_owner_id, v_visibility
  FROM public.user_vaults uv
  WHERE uv.id = _vault_id;

  IF v_owner_id IS NULL THEN
    RETURN FALSE;
  END IF;

  IF _user_id IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = _user_id AND ur.role = 'superadmin'
    ) INTO v_is_superadmin;

    IF v_is_superadmin THEN
      RETURN TRUE;
    END IF;

    SELECT p.account_status::TEXT
      INTO v_account_status
    FROM public.profiles p
    WHERE p.user_id = _user_id;

    -- Layer 1: Deny mutations/workspace access if account is pending_approval or suspended
    IF v_account_status IS NOT NULL AND v_account_status <> 'approved' THEN
      IF _action <> 'note:read_public' THEN
        RETURN FALSE;
      END IF;
    END IF;

    -- Layer 2: Vault owner
    IF v_owner_id = _user_id THEN
      RETURN TRUE;
    END IF;

    -- Layer 2: Vault member role
    SELECT vm.role::TEXT
      INTO v_member_role
    FROM public.vault_members vm
    WHERE vm.vault_id = _vault_id AND vm.user_id = _user_id;

    IF v_member_role IS NOT NULL THEN
      IF _action IN ('vault:read', 'read', 'note:read_public') THEN
        RETURN TRUE;
      ELSIF _action IN ('vault:comment', 'comment') THEN
        RETURN v_member_role IN ('commenter', 'contributor', 'editor', 'admin');
      ELSIF _action IN ('vault:edit', 'edit') THEN
        RETURN v_member_role IN ('contributor', 'editor', 'admin');
      ELSIF _action IN ('vault:review', 'vault:publish', 'review', 'publish') THEN
        RETURN v_member_role IN ('editor', 'admin');
      ELSIF _action IN ('vault:manage_members', 'vault:manage_visibility', 'manage_members') THEN
        RETURN v_member_role = 'admin';
      END IF;
    END IF;
  END IF;

  -- Anonymous or non-member public read check
  IF _action IN ('vault:read', 'read', 'note:read_public')
     AND v_visibility IN ('public_unlisted', 'public_listed') THEN
    SELECT p.account_status::TEXT
      INTO v_account_status
    FROM public.profiles p
    WHERE p.user_id = v_owner_id;

    RETURN coalesce(v_account_status, 'approved') = 'approved';
  END IF;

  RETURN FALSE;
END;
$$;

GRANT EXECUTE ON FUNCTION public.can_access_resource(UUID, UUID, TEXT) TO anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Section 7: Security Hardening Wave 1 (RLS, Signed URLs, Role & Invitation Guards)
-- Archived Source: 20261116140000_harden_security_wave1.sql
-- -----------------------------------------------------------------------------
-- ==============================================================================
-- WAVE 1 SECURITY HARDENING & ROBUST PUBLIC /@username ROUTING MIGRATION
-- Closes 5 Lovable/Supabase Security Findings + Unblocks /:username & /@:username
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. SCHEMA PARITY & BACKFILL GUARDS
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type
    WHERE typname = 'account_status'
      AND typnamespace = 'public'::regnamespace
  ) THEN
    CREATE TYPE public.account_status AS ENUM (
      'pending_approval',
      'approved',
      'suspended'
    );
  END IF;
END $$;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS username TEXT,
  ADD COLUMN IF NOT EXISTS full_name TEXT,
  ADD COLUMN IF NOT EXISTS account_status public.account_status NOT NULL DEFAULT 'approved';

UPDATE public.profiles
SET full_name = COALESCE(full_name, display_name)
WHERE full_name IS NULL
  AND display_name IS NOT NULL;

ALTER TABLE public.user_vaults
  ADD COLUMN IF NOT EXISTS visibility TEXT NOT NULL DEFAULT 'private',
  ADD COLUMN IF NOT EXISTS default_license TEXT NOT NULL DEFAULT 'CC BY-SA 4.0';

-- Promote legacy vaults that already have published notes so /:username routes resolve cleanly
UPDATE public.user_vaults uv
SET visibility = 'public_listed',
    updated_at = now()
WHERE uv.visibility = 'private'
  AND EXISTS (
    SELECT 1
    FROM public.notes n
    WHERE n.vault_id = uv.id
      AND n.status = 'published'
  );

-- ------------------------------------------------------------------------------
-- 2. PIN search_path ON SECURITY DEFINER FUNCTIONS (Findings #1 & #2)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_vault_role(
  p_user_id UUID,
  p_vault_id UUID
)
RETURNS TEXT
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_is_owner BOOLEAN;
  v_role TEXT;
BEGIN
  IF p_user_id IS NULL OR p_vault_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.user_vaults uv
    WHERE uv.id = p_vault_id
      AND uv.user_id = p_user_id
  ) INTO v_is_owner;

  IF v_is_owner THEN
    RETURN 'admin';
  END IF;

  SELECT vm.role::TEXT
    INTO v_role
  FROM public.vault_members vm
  WHERE vm.vault_id = p_vault_id
    AND vm.user_id = p_user_id
  LIMIT 1;

  RETURN v_role;
END;
$$;

CREATE OR REPLACE FUNCTION public.can_read_vault(
  p_user_id UUID,
  p_vault_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_visibility TEXT;
BEGIN
  IF p_vault_id IS NULL THEN
    RETURN FALSE;
  END IF;

  SELECT uv.visibility
    INTO v_visibility
  FROM public.user_vaults uv
  WHERE uv.id = p_vault_id;

  IF NOT FOUND THEN
    RETURN FALSE;
  END IF;

  IF v_visibility IN ('public_listed', 'public_unlisted') THEN
    RETURN TRUE;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.notes n
    WHERE n.vault_id = p_vault_id
      AND n.status = 'published'
  ) THEN
    RETURN TRUE;
  END IF;

  IF p_user_id IS NULL THEN
    RETURN FALSE;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.user_roles ur
    WHERE ur.user_id = p_user_id
      AND ur.role = 'superadmin'
  ) THEN
    RETURN TRUE;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.user_vaults uv
    WHERE uv.id = p_vault_id
      AND uv.user_id = p_user_id
  ) THEN
    RETURN TRUE;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.vault_members vm
    WHERE vm.vault_id = p_vault_id
      AND vm.user_id = p_user_id
  );
END;
$$;

ALTER FUNCTION public.get_vault_role(UUID, UUID) SET search_path = public, pg_catalog;
ALTER FUNCTION public.can_read_vault(UUID, UUID) SET search_path = public, pg_catalog;
ALTER FUNCTION public.is_superadmin() SET search_path = public, pg_catalog;
ALTER FUNCTION public.has_vault_permission(UUID, public.vault_member_role) SET search_path = public, pg_catalog;
ALTER FUNCTION public.can_access_resource(UUID, UUID, TEXT) SET search_path = public, pg_catalog;

GRANT EXECUTE ON FUNCTION public.get_vault_role(UUID, UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.can_read_vault(UUID, UUID) TO anon, authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 3. HARDEN public.profiles RLS & CREATE SANITIZED RPCs (Finding #3)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.shares_vault_with(p_target_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
  SELECT CASE
    WHEN auth.uid() IS NULL OR p_target_user_id IS NULL THEN FALSE
    WHEN auth.uid() = p_target_user_id THEN TRUE
    ELSE EXISTS (
      SELECT 1
      FROM public.user_vaults uv
      WHERE (
        uv.user_id = auth.uid()
        OR EXISTS (
          SELECT 1
          FROM public.vault_members vm_actor
          WHERE vm_actor.vault_id = uv.id
            AND vm_actor.user_id = auth.uid()
        )
      )
      AND (
        uv.user_id = p_target_user_id
        OR EXISTS (
          SELECT 1
          FROM public.vault_members vm_target
          WHERE vm_target.vault_id = uv.id
            AND vm_target.user_id = p_target_user_id
        )
      )
    )
  END;
$$;

GRANT EXECUTE ON FUNCTION public.shares_vault_with(UUID) TO authenticated, service_role;

DROP POLICY IF EXISTS "Profiles are readable by authenticated users" ON public.profiles;
DROP POLICY IF EXISTS "Anyone can view public profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users, co-members, and superadmins can view profiles" ON public.profiles;

CREATE POLICY "Users, co-members, and superadmins can view profiles"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (
    auth.uid() = user_id
    OR public.is_superadmin()
    OR public.shares_vault_with(user_id)
  );

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users and superadmins can update profiles" ON public.profiles;

CREATE POLICY "Users and superadmins can update profiles"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id OR public.is_superadmin())
  WITH CHECK (auth.uid() = user_id OR public.is_superadmin());

REVOKE ALL ON public.profiles FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated, service_role;

-- Sanitized collaborator search RPC (authenticated only, min query length >= 2, limit 10)
CREATE OR REPLACE FUNCTION public.search_collaborator_profiles(p_query TEXT)
RETURNS TABLE (
  user_id UUID,
  email TEXT,
  display_name TEXT,
  avatar_url TEXT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_raw TEXT := trim(coalesce(p_query, ''));
  v_escaped TEXT;
  v_is_uuid BOOLEAN := FALSE;
BEGIN
  IF auth.uid() IS NULL OR length(v_raw) < 2 THEN
    RETURN;
  END IF;

  v_is_uuid := v_raw ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
  v_escaped := replace(replace(replace(lower(v_raw), '\', '\\'), '%', '\%'), '_', '\_');

  RETURN QUERY
  SELECT
    p.user_id,
    p.email,
    p.display_name,
    p.avatar_url
  FROM public.profiles p
  WHERE p.account_status <> 'suspended'
    AND (
      lower(coalesce(p.email, '')) LIKE '%' || v_escaped || '%' ESCAPE '\'
      OR lower(coalesce(p.display_name, '')) LIKE '%' || v_escaped || '%' ESCAPE '\'
      OR lower(coalesce(p.username, '')) LIKE '%' || v_escaped || '%' ESCAPE '\'
      OR (v_is_uuid AND p.user_id = v_raw::UUID)
    )
  ORDER BY
    CASE WHEN lower(coalesce(p.email, '')) = lower(v_raw) THEN 0 ELSE 1 END,
    p.display_name ASC NULLS LAST
  LIMIT 10;
END;
$$;

REVOKE ALL ON FUNCTION public.search_collaborator_profiles(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_collaborator_profiles(TEXT) TO authenticated, service_role;

-- Exact-email collaborator lookup RPC (authenticated only)
CREATE OR REPLACE FUNCTION public.lookup_user_by_email(p_email TEXT)
RETURNS TABLE (
  user_id UUID,
  email TEXT,
  display_name TEXT,
  avatar_url TEXT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_clean TEXT := lower(trim(coalesce(p_email, '')));
BEGIN
  IF auth.uid() IS NULL OR v_clean = '' THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    p.user_id,
    p.email,
    p.display_name,
    p.avatar_url
  FROM public.profiles p
  WHERE lower(coalesce(p.email, '')) = v_clean
    AND p.account_status <> 'suspended'
  LIMIT 1;
END;
$$;

REVOKE ALL ON FUNCTION public.lookup_user_by_email(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.lookup_user_by_email(TEXT) TO authenticated, service_role;

-- Anon-safe public scholar profile lookup (returns ZERO email/PII columns)
CREATE OR REPLACE FUNCTION public.get_public_profile_by_handle(p_handle TEXT)
RETURNS TABLE (
  user_id UUID,
  username TEXT,
  display_name TEXT,
  full_name TEXT,
  avatar_url TEXT,
  bio TEXT,
  is_public BOOLEAN,
  account_status TEXT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_clean TEXT := lower(regexp_replace(trim(coalesce(p_handle, '')), '^@+', ''));
  v_is_uuid BOOLEAN := FALSE;
BEGIN
  IF v_clean = '' THEN
    RETURN;
  END IF;

  v_is_uuid := v_clean ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';

  RETURN QUERY
  SELECT
    p.user_id,
    p.username,
    p.display_name,
    COALESCE(p.full_name, p.display_name) AS full_name,
    p.avatar_url,
    p.bio,
    p.is_public,
    p.account_status::TEXT
  FROM public.profiles p
  WHERE (v_is_uuid AND p.user_id = v_clean::UUID)
     OR (NOT v_is_uuid AND lower(coalesce(p.username, '')) = v_clean)
  LIMIT 1;
END;
$$;

REVOKE ALL ON FUNCTION public.get_public_profile_by_handle(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_profile_by_handle(TEXT) TO anon, authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 4. HARDEN public.username_redirects RLS & POINT-LOOKUP RPC (Finding #4)
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can view redirects" ON public.username_redirects;
DROP POLICY IF EXISTS "Public can read active username redirects" ON public.username_redirects;
DROP POLICY IF EXISTS "Users can view own username redirects" ON public.username_redirects;

CREATE POLICY "Users can view own username redirects"
  ON public.username_redirects FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id OR public.is_superadmin());

REVOKE SELECT ON public.username_redirects FROM anon;

CREATE OR REPLACE FUNCTION public.resolve_username_redirect(p_handle TEXT)
RETURNS TABLE (
  user_id UUID,
  old_username TEXT,
  current_username TEXT,
  expires_at TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_clean TEXT := lower(regexp_replace(trim(coalesce(p_handle, '')), '^@+', ''));
BEGIN
  IF v_clean = '' THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    ur.user_id,
    ur.old_username,
    p.username AS current_username,
    ur.expires_at
  FROM public.username_redirects ur
  LEFT JOIN public.profiles p
    ON p.user_id = ur.user_id
  WHERE lower(ur.old_username) = v_clean
    AND ur.expires_at > now()
  ORDER BY ur.created_at DESC
  LIMIT 1;
END;
$$;

REVOKE ALL ON FUNCTION public.resolve_username_redirect(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.resolve_username_redirect(TEXT) TO anon, authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 5. ENABLE PUBLIC & COLLABORATOR READ ACCESS ON public.user_vaults
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public and members can view accessible vaults" ON public.user_vaults;

CREATE POLICY "Public and members can view accessible vaults"
  ON public.user_vaults FOR SELECT
  TO anon, authenticated
  USING (
    auth.uid() = user_id
    OR public.is_superadmin()
    OR public.has_vault_permission(id, 'viewer'::public.vault_member_role)
    OR visibility IN ('public_listed', 'public_unlisted')
    OR EXISTS (
      SELECT 1
      FROM public.notes n
      WHERE n.vault_id = user_vaults.id
        AND n.status = 'published'
    )
  );

GRANT SELECT ON public.user_vaults TO anon, authenticated;

-- ------------------------------------------------------------------------------
-- 6. HARDEN storage.objects POLICIES ON BUCKET vault-media (Finding #5)
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Authenticated users can upload vault-media assets" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can update their uploaded assets" ON storage.objects;

CREATE POLICY "Authenticated users can upload vault-media assets"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'vault-media'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Authenticated users can update their uploaded assets"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'vault-media'
    AND (storage.foldername(name))[1] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id = 'vault-media'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
