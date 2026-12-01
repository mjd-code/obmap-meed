-- =============================================================================
-- Migration: Notion-Style Page History, Author/AI Attribution & Site Config
-- Chronological Migration (00000000000000_sidra_v0_baseline.sql remains frozen)
-- =============================================================================
-- Safe & additive schema upgrade:
-- 1. Creates public.note_revisions for cloud-synced per-note Page History with
--    Author / AI Agent / System attribution, diff stats, & restore backups.
-- 2. Adds additive attribution & summary columns on public.vcs_commits.
-- 3. Adds site_config JSONB on public.published_works for Public Site settings.
-- 4. Symmetric RLS via public.has_vault_permission + explicit GRANTs.
-- =============================================================================

-- 1. Cloud Page History table: public.note_revisions
CREATE TABLE IF NOT EXISTS public.note_revisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vault_id UUID NOT NULL REFERENCES public.user_vaults(id) ON DELETE CASCADE,
  note_id UUID REFERENCES public.notes(id) ON DELETE CASCADE,
  local_node_id TEXT NOT NULL,
  branch_id UUID REFERENCES public.vault_branches(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  author_id UUID REFERENCES public.profiles(user_id) ON DELETE SET NULL,
  author_type TEXT NOT NULL DEFAULT 'user',
  author_label TEXT NOT NULL DEFAULT 'Author',
  summary TEXT,
  diff_stats JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_restore_backup BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'note_revisions_author_type_check'
      AND conrelid = 'public.note_revisions'::regclass
  ) THEN
    ALTER TABLE public.note_revisions
      ADD CONSTRAINT note_revisions_author_type_check
      CHECK (author_type IN ('user', 'ai_agent', 'system'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_note_revisions_vault_local_created
  ON public.note_revisions (vault_id, local_node_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_note_revisions_note_created
  ON public.note_revisions (note_id, created_at DESC)
  WHERE note_id IS NOT NULL;

ALTER TABLE public.note_revisions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Vault members can read note revisions" ON public.note_revisions;
CREATE POLICY "Vault members can read note revisions"
  ON public.note_revisions FOR SELECT
  TO authenticated
  USING (public.has_vault_permission(vault_id, 'viewer'::public.vault_member_role));

DROP POLICY IF EXISTS "Contributors and above can create note revisions" ON public.note_revisions;
CREATE POLICY "Contributors and above can create note revisions"
  ON public.note_revisions FOR INSERT
  TO authenticated
  WITH CHECK (public.has_vault_permission(vault_id, 'contributor'::public.vault_member_role));

DROP POLICY IF EXISTS "Contributors and above can update own note revisions" ON public.note_revisions;
CREATE POLICY "Contributors and above can update own note revisions"
  ON public.note_revisions FOR UPDATE
  TO authenticated
  USING (
    public.has_vault_permission(vault_id, 'editor'::public.vault_member_role)
    OR (
      author_id = auth.uid()
      AND public.has_vault_permission(vault_id, 'contributor'::public.vault_member_role)
    )
  )
  WITH CHECK (
    public.has_vault_permission(vault_id, 'editor'::public.vault_member_role)
    OR (
      author_id = auth.uid()
      AND public.has_vault_permission(vault_id, 'contributor'::public.vault_member_role)
    )
  );

DROP POLICY IF EXISTS "Admins can delete note revisions" ON public.note_revisions;
CREATE POLICY "Admins can delete note revisions"
  ON public.note_revisions FOR DELETE
  TO authenticated
  USING (public.has_vault_permission(vault_id, 'admin'::public.vault_member_role));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.note_revisions TO authenticated;
GRANT ALL ON public.note_revisions TO service_role;

-- 2. Additive attribution & diff metadata on public.vcs_commits
ALTER TABLE public.vcs_commits
  ADD COLUMN IF NOT EXISTS author_type TEXT NOT NULL DEFAULT 'user';

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'vcs_commits_author_type_check'
      AND conrelid = 'public.vcs_commits'::regclass
  ) THEN
    ALTER TABLE public.vcs_commits
      ADD CONSTRAINT vcs_commits_author_type_check
      CHECK (author_type IN ('user', 'ai_agent', 'system'));
  END IF;
END $$;

ALTER TABLE public.vcs_commits
  ADD COLUMN IF NOT EXISTS author_label TEXT;

ALTER TABLE public.vcs_commits
  ADD COLUMN IF NOT EXISTS change_summary TEXT;

ALTER TABLE public.vcs_commits
  ADD COLUMN IF NOT EXISTS diff_stats JSONB NOT NULL DEFAULT '{}'::jsonb;

-- 3. Additive site_config JSONB on public.published_works (Public Site Customization)
ALTER TABLE public.published_works
  ADD COLUMN IF NOT EXISTS site_config JSONB NOT NULL DEFAULT '{}'::jsonb;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.vcs_commits TO authenticated;
GRANT ALL ON public.vcs_commits TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.published_works TO authenticated;
GRANT ALL ON public.published_works TO service_role;

-- =============================================================================
-- DOWN MIGRATION (manual rollback only; do not execute automatically)
-- =============================================================================
-- ALTER TABLE public.published_works DROP COLUMN IF EXISTS site_config;
-- ALTER TABLE public.vcs_commits DROP COLUMN IF EXISTS diff_stats;
-- ALTER TABLE public.vcs_commits DROP COLUMN IF EXISTS change_summary;
-- ALTER TABLE public.vcs_commits DROP COLUMN IF EXISTS author_label;
-- ALTER TABLE public.vcs_commits DROP CONSTRAINT IF EXISTS vcs_commits_author_type_check;
-- ALTER TABLE public.vcs_commits DROP COLUMN IF EXISTS author_type;
-- DROP INDEX IF EXISTS public.idx_note_revisions_note_created;
-- DROP INDEX IF EXISTS public.idx_note_revisions_vault_local_created;
-- DROP TABLE IF EXISTS public.note_revisions;
