-- =============================================================================
-- Migration: Hierarchical Publishing (Folder + Subtree Sovereignty)
-- Phase: 5E (v0.5.7) — Chronological Migration (Baseline remains frozen)
-- =============================================================================
-- Safe & additive schema upgrade:
-- 1. Adds hierarchy columns to public.notes (local_node_id, node_type,
--    parent_note_id, parent_local_id, depth) with JSONB frontmatter backfill.
-- 2. Adds work_scope to public.published_works ('vault' | 'folder' | 'note').
-- 3. Adds RLS-enforced SECURITY INVOKER RPC public.set_note_subtree_status.
-- =============================================================================

-- 1. Additive columns on public.notes
ALTER TABLE public.notes
  ADD COLUMN IF NOT EXISTS local_node_id TEXT;

ALTER TABLE public.notes
  ADD COLUMN IF NOT EXISTS node_type TEXT NOT NULL DEFAULT 'file';

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'notes_node_type_check'
      AND conrelid = 'public.notes'::regclass
  ) THEN
    ALTER TABLE public.notes
      ADD CONSTRAINT notes_node_type_check
      CHECK (node_type IN ('folder', 'file', 'media', 'pdf'));
  END IF;
END $$;

ALTER TABLE public.notes
  ADD COLUMN IF NOT EXISTS parent_note_id UUID REFERENCES public.notes(id) ON DELETE SET NULL;

ALTER TABLE public.notes
  ADD COLUMN IF NOT EXISTS parent_local_id TEXT;

ALTER TABLE public.notes
  ADD COLUMN IF NOT EXISTS depth INTEGER NOT NULL DEFAULT 0;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'notes_depth_non_negative_check'
      AND conrelid = 'public.notes'::regclass
  ) THEN
    ALTER TABLE public.notes
      ADD CONSTRAINT notes_depth_non_negative_check
      CHECK (depth >= 0);
  END IF;
END $$;

-- 2. Idempotent backfill from frontmatter JSONB (never overwrites non-null hierarchy values)
WITH ranked_local_ids AS (
  SELECT
    id,
    NULLIF(btrim(frontmatter->>'local_node_id'), '') AS candidate_local_id,
    ROW_NUMBER() OVER (
      PARTITION BY vault_id, NULLIF(btrim(frontmatter->>'local_node_id'), '')
      ORDER BY updated_at DESC, created_at DESC, id ASC
    ) AS rn
  FROM public.notes
  WHERE local_node_id IS NULL
    AND NULLIF(btrim(frontmatter->>'local_node_id'), '') IS NOT NULL
)
UPDATE public.notes AS n
SET local_node_id = r.candidate_local_id
FROM ranked_local_ids AS r
WHERE n.id = r.id
  AND r.rn = 1
  AND n.local_node_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM public.notes AS existing
    WHERE existing.vault_id = n.vault_id
      AND existing.local_node_id = r.candidate_local_id
  );

UPDATE public.notes
SET
  node_type = CASE
    WHEN COALESCE(frontmatter->>'type', '') = 'folder'
      OR lower(COALESCE(frontmatter->>'is_folder', '')) IN ('true', 't', '1') THEN 'folder'
    WHEN COALESCE(frontmatter->>'type', '') = 'media' THEN 'media'
    WHEN COALESCE(frontmatter->>'type', '') = 'pdf' THEN 'pdf'
    ELSE node_type
  END,
  parent_local_id = COALESCE(
    parent_local_id,
    NULLIF(btrim(frontmatter->>'parentId'), ''),
    NULLIF(btrim(frontmatter->>'parent_local_id'), '')
  ),
  depth = GREATEST(
    0,
    COALESCE(
      CASE
        WHEN COALESCE(btrim(frontmatter->>'depth'), '') ~ '^\d+$'
          THEN (btrim(frontmatter->>'depth'))::integer
        ELSE NULL
      END,
      depth,
      0
    )
  )
WHERE frontmatter IS NOT NULL;

UPDATE public.notes AS child
SET parent_note_id = parent.id
FROM public.notes AS parent
WHERE child.parent_note_id IS NULL
  AND child.parent_local_id IS NOT NULL
  AND parent.vault_id = child.vault_id
  AND parent.local_node_id = child.parent_local_id
  AND parent.id <> child.id;

-- 3. Tree & lookup indexes on public.notes
CREATE UNIQUE INDEX IF NOT EXISTS idx_notes_vault_local_node_id
  ON public.notes (vault_id, local_node_id)
  WHERE local_node_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_notes_vault_parent_note_id
  ON public.notes (vault_id, parent_note_id);

CREATE INDEX IF NOT EXISTS idx_notes_vault_node_type
  ON public.notes (vault_id, node_type);

-- 4. Additive scope metadata on public.published_works
ALTER TABLE public.published_works
  ADD COLUMN IF NOT EXISTS work_scope TEXT NOT NULL DEFAULT 'vault';

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'published_works_work_scope_check'
      AND conrelid = 'public.published_works'::regclass
  ) THEN
    ALTER TABLE public.published_works
      ADD CONSTRAINT published_works_work_scope_check
      CHECK (work_scope IN ('vault', 'folder', 'note'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_published_works_vault_scope
  ON public.published_works (vault_id, work_scope, published_at DESC);

-- 5. Recursive subtree status RPC (SECURITY INVOKER -> strictly enforces caller's RLS)
CREATE OR REPLACE FUNCTION public.set_note_subtree_status(
  p_root UUID,
  p_status public.note_status
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_count INTEGER := 0;
BEGIN
  IF p_root IS NULL THEN
    RETURN 0;
  END IF;

  WITH RECURSIVE subtree AS (
    SELECT n.id, ARRAY[n.id] AS path
    FROM public.notes AS n
    WHERE n.id = p_root
    UNION ALL
    SELECT c.id, s.path || c.id
    FROM public.notes AS c
    JOIN subtree AS s ON c.parent_note_id = s.id
    WHERE NOT (c.id = ANY(s.path))
  )
  UPDATE public.notes
  SET
    status = p_status,
    published_at = CASE
      WHEN p_status = 'published'::public.note_status THEN COALESCE(published_at, now())
      WHEN p_status = 'draft'::public.note_status THEN NULL
      ELSE published_at
    END,
    updated_at = now()
  WHERE id IN (SELECT id FROM subtree);

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN COALESCE(v_count, 0);
END;
$$;

-- 6. Explicit GRANT symmetry (never callable by anon/PUBLIC)
REVOKE ALL ON FUNCTION public.set_note_subtree_status(UUID, public.note_status) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_note_subtree_status(UUID, public.note_status) TO authenticated, service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.notes TO authenticated;
GRANT ALL ON public.notes TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.published_works TO authenticated;
GRANT ALL ON public.published_works TO service_role;

-- =============================================================================
-- DOWN MIGRATION (manual rollback only; do not execute automatically)
-- =============================================================================
-- REVOKE ALL ON FUNCTION public.set_note_subtree_status(UUID, public.note_status) FROM authenticated, service_role;
-- DROP FUNCTION IF EXISTS public.set_note_subtree_status(UUID, public.note_status);
-- DROP INDEX IF EXISTS public.idx_published_works_vault_scope;
-- ALTER TABLE public.published_works DROP CONSTRAINT IF EXISTS published_works_work_scope_check;
-- ALTER TABLE public.published_works DROP COLUMN IF EXISTS work_scope;
-- DROP INDEX IF EXISTS public.idx_notes_vault_node_type;
-- DROP INDEX IF EXISTS public.idx_notes_vault_parent_note_id;
-- DROP INDEX IF EXISTS public.idx_notes_vault_local_node_id;
-- ALTER TABLE public.notes DROP CONSTRAINT IF EXISTS notes_depth_non_negative_check;
-- ALTER TABLE public.notes DROP CONSTRAINT IF EXISTS notes_node_type_check;
-- ALTER TABLE public.notes DROP COLUMN IF EXISTS depth;
-- ALTER TABLE public.notes DROP COLUMN IF EXISTS parent_local_id;
-- ALTER TABLE public.notes DROP COLUMN IF EXISTS parent_note_id;
-- ALTER TABLE public.notes DROP COLUMN IF EXISTS node_type;
-- ALTER TABLE public.notes DROP COLUMN IF EXISTS local_node_id;
