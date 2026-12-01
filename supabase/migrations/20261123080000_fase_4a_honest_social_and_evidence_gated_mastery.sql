-- =============================================================================
-- Sidra Fase 4A (v0.4.4): Honest Social SQL, Evidence-Gated Mastery & Upstream Metadata
-- =============================================================================
-- Chronological migration after v0.0.0 baseline (`00000000000000_sidra_v0_baseline.sql`).
-- Implements ADR-0027 & ADR-0032:
--   1. Academic identity columns on public.profiles (`affiliation`, `orcid_id`, `headline`) + RPC parity
--   2. public.published_works (immutable ?v=N snapshots, SHA-256, curriculum_source_work_id lineage)
--   3. public.cross_vault_citations (semantic cites|supports|refutes|extends + context_excerpt)
--   4. public.course_enrollments (private-by-default Active/Parked/Completed curriculum slots)
--   5. public.learner_progress (hard CHECK applied -> artifact_work_id, Author-only instructor_verified RLS)
--   6. public.work_sparks (spark_intent enum, no "Lens", UNIQUE anti-spam)
--   7. public.vault_forks (fork_mode full|selective|remix, upstream_version_number)
--   8. public.user_follows & read-only derived view public.learner_mentor_status
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. EXTEND public.profiles WITH ACADEMIC IDENTITY COLUMNS & UPDATE PUBLIC RPC
-- -----------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS affiliation TEXT,
  ADD COLUMN IF NOT EXISTS orcid_id TEXT,
  ADD COLUMN IF NOT EXISTS headline TEXT;

DO $$ BEGIN
  ALTER TABLE public.profiles
    DROP CONSTRAINT IF EXISTS profiles_orcid_id_format_check;
  ALTER TABLE public.profiles
    ADD CONSTRAINT profiles_orcid_id_format_check
    CHECK (
      orcid_id IS NULL
      OR orcid_id = ''
      OR orcid_id ~ '^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$'
    );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DROP FUNCTION IF EXISTS public.get_public_profile_by_handle(TEXT);
CREATE FUNCTION public.get_public_profile_by_handle(p_handle TEXT)
RETURNS TABLE (
  user_id UUID,
  username TEXT,
  display_name TEXT,
  full_name TEXT,
  avatar_url TEXT,
  bio TEXT,
  is_public BOOLEAN,
  account_status TEXT,
  affiliation TEXT,
  orcid_id TEXT,
  headline TEXT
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
    p.account_status::TEXT,
    p.affiliation,
    p.orcid_id,
    p.headline
  FROM public.profiles p
  WHERE (v_is_uuid AND p.user_id = v_clean::UUID)
     OR (NOT v_is_uuid AND lower(coalesce(p.username, '')) = v_clean)
  LIMIT 1;
END;
$$;

REVOKE ALL ON FUNCTION public.get_public_profile_by_handle(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_profile_by_handle(TEXT) TO anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 2. SOCIAL & EPISTEMIC ENUMS (ADR-0023, ADR-0032)
-- -----------------------------------------------------------------------------
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'public_format' AND typnamespace = 'public'::regnamespace) THEN
    CREATE TYPE public.public_format AS ENUM ('atlas', 'publication', 'course', 'template');
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'citation_relation_type' AND typnamespace = 'public'::regnamespace) THEN
    CREATE TYPE public.citation_relation_type AS ENUM ('cites', 'supports', 'refutes', 'extends');
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'enrollment_slot_status' AND typnamespace = 'public'::regnamespace) THEN
    CREATE TYPE public.enrollment_slot_status AS ENUM ('active', 'parked', 'completed');
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'mastery_tier' AND typnamespace = 'public'::regnamespace) THEN
    CREATE TYPE public.mastery_tier AS ENUM ('explored', 'synthesized', 'applied');
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'mastery_verification_source' AND typnamespace = 'public'::regnamespace) THEN
    CREATE TYPE public.mastery_verification_source AS ENUM ('self_directed_artifact', 'instructor_verified');
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'spark_intent' AND typnamespace = 'public'::regnamespace) THEN
    CREATE TYPE public.spark_intent AS ENUM (
      'clear_explanation',
      'novel_connection',
      'alternative_perspective',
      'resource_tip'
    );
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'fork_mode' AND typnamespace = 'public'::regnamespace) THEN
    CREATE TYPE public.fork_mode AS ENUM ('full', 'selective', 'remix');
  END IF;
END $$;

-- -----------------------------------------------------------------------------
-- 3. TABLE: public.published_works (Immutable Snapshots ?v=N & Proof Lineage)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.published_works (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  vault_id UUID NOT NULL REFERENCES public.user_vaults(id) ON DELETE CASCADE,
  root_note_id UUID REFERENCES public.notes(id) ON DELETE SET NULL,
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  excerpt TEXT,
  public_format public.public_format NOT NULL DEFAULT 'atlas',
  topic TEXT,
  visibility TEXT NOT NULL DEFAULT 'public_listed'
    CHECK (visibility IN ('private', 'shared', 'public_unlisted', 'public_listed')),
  license TEXT NOT NULL DEFAULT 'CC BY-SA 4.0',
  allow_citation BOOLEAN NOT NULL DEFAULT true,
  allow_fork BOOLEAN NOT NULL DEFAULT true,
  version_number INTEGER NOT NULL DEFAULT 1 CHECK (version_number >= 1),
  content_sha256 TEXT NOT NULL CHECK (content_sha256 ~ '^[0-9a-f]{64}$'),
  curriculum_source_work_id UUID REFERENCES public.published_works(id) ON DELETE SET NULL,
  snapshot_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT unique_published_work_vault_slug_version UNIQUE (vault_id, slug, version_number),
  CONSTRAINT published_works_no_self_curriculum_source CHECK (
    curriculum_source_work_id IS NULL OR curriculum_source_work_id <> id
  )
);

CREATE INDEX IF NOT EXISTS idx_published_works_visibility_published_at
  ON public.published_works (visibility, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_published_works_author_id
  ON public.published_works (author_id, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_published_works_topic_lower
  ON public.published_works (LOWER(topic))
  WHERE topic IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_published_works_curriculum_source
  ON public.published_works (curriculum_source_work_id)
  WHERE curriculum_source_work_id IS NOT NULL;

DROP TRIGGER IF EXISTS update_published_works_updated_at ON public.published_works;
CREATE TRIGGER update_published_works_updated_at
  BEFORE UPDATE ON public.published_works
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.published_works ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public and authorized users can view published_works" ON public.published_works;
CREATE POLICY "Public and authorized users can view published_works"
  ON public.published_works FOR SELECT
  TO anon, authenticated
  USING (
    (
      visibility IN ('public_listed', 'public_unlisted')
      AND NOT EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.user_id = author_id AND p.account_status <> 'approved'
      )
    )
    OR (
      auth.uid() IS NOT NULL
      AND (
        author_id = auth.uid()
        OR public.has_vault_permission(vault_id, 'viewer'::public.vault_member_role)
        OR public.is_superadmin()
      )
    )
  );

DROP POLICY IF EXISTS "Editors and owners can insert published_works" ON public.published_works;
CREATE POLICY "Editors and owners can insert published_works"
  ON public.published_works FOR INSERT
  TO authenticated
  WITH CHECK (
    (
      author_id = auth.uid()
      AND public.can_access_resource(auth.uid(), vault_id, 'vault:publish')
    )
    OR public.is_superadmin()
  );

DROP POLICY IF EXISTS "Editors and owners can update published_works" ON public.published_works;
CREATE POLICY "Editors and owners can update published_works"
  ON public.published_works FOR UPDATE
  TO authenticated
  USING (
    (
      author_id = auth.uid()
      AND public.can_access_resource(auth.uid(), vault_id, 'vault:publish')
    )
    OR public.is_superadmin()
  )
  WITH CHECK (
    (
      author_id = auth.uid()
      AND public.can_access_resource(auth.uid(), vault_id, 'vault:publish')
    )
    OR public.is_superadmin()
  );

DROP POLICY IF EXISTS "Admins and owners can delete published_works" ON public.published_works;
CREATE POLICY "Admins and owners can delete published_works"
  ON public.published_works FOR DELETE
  TO authenticated
  USING (
    (
      author_id = auth.uid()
      AND public.has_vault_permission(vault_id, 'admin'::public.vault_member_role)
    )
    OR public.is_superadmin()
  );

GRANT SELECT ON public.published_works TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.published_works TO authenticated;
GRANT ALL ON public.published_works TO service_role;

-- -----------------------------------------------------------------------------
-- 4. TABLE: public.cross_vault_citations (Semantic Cross-Vault Claims)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cross_vault_citations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_work_id UUID NOT NULL REFERENCES public.published_works(id) ON DELETE CASCADE,
  target_work_id UUID NOT NULL REFERENCES public.published_works(id) ON DELETE CASCADE,
  relation_type public.citation_relation_type NOT NULL DEFAULT 'cites',
  context_excerpt TEXT NOT NULL DEFAULT '',
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT cross_vault_citations_no_self CHECK (source_work_id <> target_work_id),
  CONSTRAINT unique_cross_vault_citation UNIQUE (source_work_id, target_work_id, relation_type)
);

CREATE INDEX IF NOT EXISTS idx_cross_vault_citations_source
  ON public.cross_vault_citations (source_work_id);
CREATE INDEX IF NOT EXISTS idx_cross_vault_citations_target
  ON public.cross_vault_citations (target_work_id);

ALTER TABLE public.cross_vault_citations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read for citations of public works" ON public.cross_vault_citations;
CREATE POLICY "Public read for citations of public works"
  ON public.cross_vault_citations FOR SELECT
  TO anon, authenticated
  USING (
    public.is_superadmin()
    OR created_by = auth.uid()
    OR (
      EXISTS (
        SELECT 1 FROM public.published_works sw
        WHERE sw.id = source_work_id
          AND (
            sw.visibility IN ('public_listed', 'public_unlisted')
            OR (auth.uid() IS NOT NULL AND sw.author_id = auth.uid())
          )
      )
      AND EXISTS (
        SELECT 1 FROM public.published_works tw
        WHERE tw.id = target_work_id
          AND (
            tw.visibility IN ('public_listed', 'public_unlisted')
            OR (auth.uid() IS NOT NULL AND tw.author_id = auth.uid())
          )
      )
    )
  );

DROP POLICY IF EXISTS "Authors can insert citations from own published works" ON public.cross_vault_citations;
CREATE POLICY "Authors can insert citations from own published works"
  ON public.cross_vault_citations FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_superadmin()
    OR (
      created_by = auth.uid()
      AND EXISTS (
        SELECT 1 FROM public.published_works sw
        WHERE sw.id = source_work_id
          AND public.can_access_resource(auth.uid(), sw.vault_id, 'vault:publish')
      )
      AND EXISTS (
        SELECT 1 FROM public.published_works tw
        WHERE tw.id = target_work_id
          AND tw.allow_citation = true
          AND (
            tw.visibility IN ('public_listed', 'public_unlisted')
            OR public.can_access_resource(auth.uid(), tw.vault_id, 'vault:read')
          )
      )
    )
  );

DROP POLICY IF EXISTS "Creators can delete own citations" ON public.cross_vault_citations;
CREATE POLICY "Creators can delete own citations"
  ON public.cross_vault_citations FOR DELETE
  TO authenticated
  USING (created_by = auth.uid() OR public.is_superadmin());

GRANT SELECT ON public.cross_vault_citations TO anon;
GRANT SELECT, INSERT, DELETE ON public.cross_vault_citations TO authenticated;
GRANT ALL ON public.cross_vault_citations TO service_role;

-- -----------------------------------------------------------------------------
-- 5. TABLE: public.course_enrollments (Private-by-default Active/Parked Slots)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.course_enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_work_id UUID NOT NULL REFERENCES public.published_works(id) ON DELETE CASCADE,
  slot_status public.enrollment_slot_status NOT NULL DEFAULT 'active',
  last_active_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  enrolled_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT unique_course_enrollment UNIQUE (user_id, course_work_id)
);

CREATE INDEX IF NOT EXISTS idx_course_enrollments_user_slot
  ON public.course_enrollments (user_id, slot_status, last_active_at DESC);

DROP TRIGGER IF EXISTS update_course_enrollments_updated_at ON public.course_enrollments;
CREATE TRIGGER update_course_enrollments_updated_at
  BEFORE UPDATE ON public.course_enrollments
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.course_enrollments ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.course_enrollments FROM anon;

DROP POLICY IF EXISTS "Learners manage own private course enrollments" ON public.course_enrollments;
CREATE POLICY "Learners manage own private course enrollments"
  ON public.course_enrollments FOR ALL
  TO authenticated
  USING (auth.uid() = user_id OR public.is_superadmin())
  WITH CHECK (
    public.is_superadmin()
    OR (
      auth.uid() = user_id
      AND NOT EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.user_id = auth.uid() AND p.account_status <> 'approved'
      )
      AND EXISTS (
        SELECT 1 FROM public.published_works pw
        WHERE pw.id = course_work_id
          AND (
            pw.visibility IN ('public_listed', 'public_unlisted')
            OR public.can_access_resource(auth.uid(), pw.vault_id, 'vault:read')
          )
      )
    )
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON public.course_enrollments TO authenticated;
GRANT ALL ON public.course_enrollments TO service_role;

-- -----------------------------------------------------------------------------
-- 6. SECURITY HELPER & TABLE: public.learner_progress (Evidence-Gated Mastery)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_course_work_author(
  p_course_work_id UUID,
  p_user_id UUID
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.published_works pw
    WHERE pw.id = p_course_work_id
      AND pw.author_id = p_user_id
  );
$$;

REVOKE ALL ON FUNCTION public.is_course_work_author(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_course_work_author(UUID, UUID) TO authenticated, service_role;

CREATE TABLE IF NOT EXISTS public.learner_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_work_id UUID NOT NULL REFERENCES public.published_works(id) ON DELETE CASCADE,
  unit_slug TEXT NOT NULL,
  mastery_tier public.mastery_tier NOT NULL DEFAULT 'explored',
  artifact_work_id UUID REFERENCES public.published_works(id) ON DELETE SET NULL,
  verification_source public.mastery_verification_source NOT NULL DEFAULT 'self_directed_artifact',
  verified_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  last_reinforced_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT unique_learner_progress_unit UNIQUE (user_id, course_work_id, unit_slug),
  CONSTRAINT learner_progress_applied_requires_artifact CHECK (
    mastery_tier <> 'applied' OR artifact_work_id IS NOT NULL
  ),
  CONSTRAINT learner_progress_instructor_verified_requires_verifier CHECK (
    verification_source <> 'instructor_verified' OR verified_by IS NOT NULL
  )
);

CREATE INDEX IF NOT EXISTS idx_learner_progress_user_course
  ON public.learner_progress (user_id, course_work_id);
CREATE INDEX IF NOT EXISTS idx_learner_progress_course_tier
  ON public.learner_progress (course_work_id, mastery_tier);

DROP TRIGGER IF EXISTS update_learner_progress_updated_at ON public.learner_progress;
CREATE TRIGGER update_learner_progress_updated_at
  BEFORE UPDATE ON public.learner_progress
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.learner_progress ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.learner_progress FROM anon;

DROP POLICY IF EXISTS "Learners and course authors view learner_progress" ON public.learner_progress;
CREATE POLICY "Learners and course authors view learner_progress"
  ON public.learner_progress FOR SELECT
  TO authenticated
  USING (
    auth.uid() = user_id
    OR public.is_course_work_author(course_work_id, auth.uid())
    OR public.is_superadmin()
  );

DROP POLICY IF EXISTS "Learners record self-directed progress; only course author writes instructor_verified" ON public.learner_progress;
CREATE POLICY "Learners record self-directed progress; only course author writes instructor_verified"
  ON public.learner_progress FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_superadmin()
    OR (
      auth.uid() = user_id
      AND verification_source = 'self_directed_artifact'
      AND verified_by IS NULL
      AND NOT EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.user_id = auth.uid() AND p.account_status <> 'approved'
      )
      AND (
        artifact_work_id IS NULL
        OR EXISTS (
          SELECT 1 FROM public.published_works aw
          WHERE aw.id = artifact_work_id AND aw.author_id = auth.uid()
        )
      )
    )
    OR (
      public.is_course_work_author(course_work_id, auth.uid())
      AND verification_source = 'instructor_verified'
      AND verified_by = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Learners update self-directed progress; only course author verifies instructor_verified" ON public.learner_progress;
CREATE POLICY "Learners update self-directed progress; only course author verifies instructor_verified"
  ON public.learner_progress FOR UPDATE
  TO authenticated
  USING (
    auth.uid() = user_id
    OR public.is_course_work_author(course_work_id, auth.uid())
    OR public.is_superadmin()
  )
  WITH CHECK (
    public.is_superadmin()
    OR (
      auth.uid() = user_id
      AND verification_source = 'self_directed_artifact'
      AND verified_by IS NULL
      AND NOT EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.user_id = auth.uid() AND p.account_status <> 'approved'
      )
      AND (
        artifact_work_id IS NULL
        OR EXISTS (
          SELECT 1 FROM public.published_works aw
          WHERE aw.id = artifact_work_id AND aw.author_id = auth.uid()
        )
      )
    )
    OR (
      public.is_course_work_author(course_work_id, auth.uid())
      AND verification_source = 'instructor_verified'
      AND verified_by = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Learners delete own progress" ON public.learner_progress;
CREATE POLICY "Learners delete own progress"
  ON public.learner_progress FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id OR public.is_superadmin());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.learner_progress TO authenticated;
GRANT ALL ON public.learner_progress TO service_role;

-- -----------------------------------------------------------------------------
-- 7. TABLE: public.work_sparks (Contextual Sparks without "Lens")
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.work_sparks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  work_id UUID NOT NULL REFERENCES public.published_works(id) ON DELETE CASCADE,
  spark_intent public.spark_intent NOT NULL,
  target_note_slug TEXT,
  note_excerpt TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT unique_user_work_spark_intent UNIQUE (user_id, work_id, spark_intent)
);

CREATE INDEX IF NOT EXISTS idx_work_sparks_work_id
  ON public.work_sparks (work_id, spark_intent);

ALTER TABLE public.work_sparks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read work_sparks on accessible works" ON public.work_sparks;
CREATE POLICY "Public read work_sparks on accessible works"
  ON public.work_sparks FOR SELECT
  TO anon, authenticated
  USING (
    public.is_superadmin()
    OR (auth.uid() IS NOT NULL AND auth.uid() = user_id)
    OR EXISTS (
      SELECT 1 FROM public.published_works pw
      WHERE pw.id = work_id
        AND pw.visibility IN ('public_listed', 'public_unlisted')
    )
  );

DROP POLICY IF EXISTS "Authenticated users manage own work_sparks" ON public.work_sparks;
CREATE POLICY "Authenticated users manage own work_sparks"
  ON public.work_sparks FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_superadmin()
    OR (
      auth.uid() = user_id
      AND NOT EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.user_id = auth.uid() AND p.account_status <> 'approved'
      )
      AND EXISTS (
        SELECT 1 FROM public.published_works pw
        WHERE pw.id = work_id
          AND (
            pw.visibility IN ('public_listed', 'public_unlisted')
            OR public.can_access_resource(auth.uid(), pw.vault_id, 'vault:read')
          )
      )
    )
  );

DROP POLICY IF EXISTS "Users update own work_sparks" ON public.work_sparks;
CREATE POLICY "Users update own work_sparks"
  ON public.work_sparks FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id OR public.is_superadmin())
  WITH CHECK (auth.uid() = user_id OR public.is_superadmin());

DROP POLICY IF EXISTS "Users delete own work_sparks" ON public.work_sparks;
CREATE POLICY "Users delete own work_sparks"
  ON public.work_sparks FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id OR public.is_superadmin());

GRANT SELECT ON public.work_sparks TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.work_sparks TO authenticated;
GRANT ALL ON public.work_sparks TO service_role;

-- -----------------------------------------------------------------------------
-- 8. TABLES: public.vault_forks & public.user_follows
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.vault_forks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_work_id UUID NOT NULL REFERENCES public.published_works(id) ON DELETE CASCADE,
  forked_vault_id UUID NOT NULL REFERENCES public.user_vaults(id) ON DELETE CASCADE,
  forked_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  fork_mode public.fork_mode NOT NULL DEFAULT 'full',
  upstream_version_number INTEGER NOT NULL DEFAULT 1 CHECK (upstream_version_number >= 1),
  detached_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT unique_vault_fork_target UNIQUE (forked_vault_id)
);

CREATE INDEX IF NOT EXISTS idx_vault_forks_source_work
  ON public.vault_forks (source_work_id);
CREATE INDEX IF NOT EXISTS idx_vault_forks_forked_by
  ON public.vault_forks (forked_by);

ALTER TABLE public.vault_forks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read fork lineage for accessible works" ON public.vault_forks;
CREATE POLICY "Public read fork lineage for accessible works"
  ON public.vault_forks FOR SELECT
  TO anon, authenticated
  USING (
    public.is_superadmin()
    OR (auth.uid() IS NOT NULL AND auth.uid() = forked_by)
    OR EXISTS (
      SELECT 1 FROM public.published_works pw
      WHERE pw.id = source_work_id
        AND pw.visibility IN ('public_listed', 'public_unlisted')
    )
  );

DROP POLICY IF EXISTS "Users record forks into own vaults" ON public.vault_forks;
CREATE POLICY "Users record forks into own vaults"
  ON public.vault_forks FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_superadmin()
    OR (
      auth.uid() = forked_by
      AND NOT EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.user_id = auth.uid() AND p.account_status <> 'approved'
      )
      AND EXISTS (
        SELECT 1 FROM public.user_vaults uv
        WHERE uv.id = forked_vault_id AND uv.user_id = auth.uid()
      )
      AND EXISTS (
        SELECT 1 FROM public.published_works pw
        WHERE pw.id = source_work_id
          AND pw.allow_fork = true
          AND (
            pw.visibility IN ('public_listed', 'public_unlisted')
            OR public.can_access_resource(auth.uid(), pw.vault_id, 'vault:read')
          )
      )
    )
  );

DROP POLICY IF EXISTS "Users update own fork metadata" ON public.vault_forks;
CREATE POLICY "Users update own fork metadata"
  ON public.vault_forks FOR UPDATE
  TO authenticated
  USING (auth.uid() = forked_by OR public.is_superadmin())
  WITH CHECK (auth.uid() = forked_by OR public.is_superadmin());

DROP POLICY IF EXISTS "Users delete own fork metadata" ON public.vault_forks;
CREATE POLICY "Users delete own fork metadata"
  ON public.vault_forks FOR DELETE
  TO authenticated
  USING (auth.uid() = forked_by OR public.is_superadmin());

GRANT SELECT ON public.vault_forks TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.vault_forks TO authenticated;
GRANT ALL ON public.vault_forks TO service_role;

CREATE TABLE IF NOT EXISTS public.user_follows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  follower_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  following_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT user_follows_no_self CHECK (follower_id <> following_id),
  CONSTRAINT unique_user_follow UNIQUE (follower_id, following_id)
);

CREATE INDEX IF NOT EXISTS idx_user_follows_following
  ON public.user_follows (following_id);
CREATE INDEX IF NOT EXISTS idx_user_follows_follower
  ON public.user_follows (follower_id);

ALTER TABLE public.user_follows ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can read follow graph edges" ON public.user_follows;
CREATE POLICY "Anyone can read follow graph edges"
  ON public.user_follows FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Authenticated users create own follows" ON public.user_follows;
CREATE POLICY "Authenticated users create own follows"
  ON public.user_follows FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_superadmin()
    OR (
      auth.uid() = follower_id
      AND NOT EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.user_id = auth.uid() AND p.account_status <> 'approved'
      )
    )
  );

DROP POLICY IF EXISTS "Authenticated users remove own follows" ON public.user_follows;
CREATE POLICY "Authenticated users remove own follows"
  ON public.user_follows FOR DELETE
  TO authenticated
  USING (auth.uid() = follower_id OR public.is_superadmin());

GRANT SELECT ON public.user_follows TO anon;
GRANT SELECT, INSERT, DELETE ON public.user_follows TO authenticated;
GRANT ALL ON public.user_follows TO service_role;

-- -----------------------------------------------------------------------------
-- 9. READ-ONLY VIEW: public.learner_mentor_status (Derived Read-Only Mentor)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.learner_mentor_status
WITH (security_invoker = true) AS
SELECT
  authors.user_id,
  COALESCE(ct.courses_taught_count, 0)::INTEGER AS courses_taught_count,
  COALESCE(ic.incoming_citations_count, 0)::INTEGER AS incoming_citations_count,
  COALESCE(df.downstream_forks_count, 0)::INTEGER AS downstream_forks_count,
  (
    COALESCE(ct.courses_taught_count, 0) > 0
    OR COALESCE(ic.incoming_citations_count, 0) >= 3
    OR COALESCE(df.downstream_forks_count, 0) >= 2
  ) AS is_mentor
FROM (
  SELECT DISTINCT pw.author_id AS user_id
  FROM public.published_works pw
  WHERE pw.visibility IN ('public_listed', 'public_unlisted')
) authors
LEFT JOIN (
  SELECT pw.author_id, COUNT(DISTINCT pw.vault_id) AS courses_taught_count
  FROM public.published_works pw
  WHERE pw.public_format = 'course'
    AND pw.visibility IN ('public_listed', 'public_unlisted')
  GROUP BY pw.author_id
) ct ON ct.author_id = authors.user_id
LEFT JOIN (
  SELECT pw.author_id, COUNT(DISTINCT cvc.id) AS incoming_citations_count
  FROM public.cross_vault_citations cvc
  JOIN public.published_works pw ON pw.id = cvc.target_work_id
  WHERE pw.visibility IN ('public_listed', 'public_unlisted')
  GROUP BY pw.author_id
) ic ON ic.author_id = authors.user_id
LEFT JOIN (
  SELECT pw.author_id, COUNT(DISTINCT vf.id) AS downstream_forks_count
  FROM public.vault_forks vf
  JOIN public.published_works pw ON pw.id = vf.source_work_id
  WHERE pw.visibility IN ('public_listed', 'public_unlisted')
  GROUP BY pw.author_id
) df ON df.author_id = authors.user_id;

GRANT SELECT ON public.learner_mentor_status TO anon, authenticated, service_role;
