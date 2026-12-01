import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockFrom } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
}));

vi.mock("@/global/api/supabaseClient", () => ({
  supabase: {
    from: mockFrom,
  },
}));

import {
  SocialWorksService,
  resetSocialWorksSchemaCache,
} from "@/domains/community/shared/api/SocialWorksService";

function createChain(result: { data: unknown; error: unknown }) {
  const chain: Record<string, unknown> = {};
  for (const m of ["select", "insert", "update", "upsert", "delete", "eq", "ilike", "in", "order", "limit"]) {
    chain[m] = vi.fn(() => chain);
  }
  chain.maybeSingle = vi.fn(async () => result);
  chain.single = vi.fn(async () => result);
  chain.then = (resolve: (val: unknown) => void) => Promise.resolve(result).then(resolve);
  return chain;
}

describe("Fase 4A (v0.4.4): SocialWorksService Immutable Snapshots, Evidence Gate & Fallbacks", () => {
  beforeEach(() => {
    mockFrom.mockReset();
    resetSocialWorksSchemaCache();
  });

  it("computes 64-char SHA-256 and appends next version_number on publishWorkSnapshot", async () => {
    const insertedPayloads: Array<Record<string, unknown>> = [];
    let selectCalled = false;

    mockFrom.mockImplementation((table: string) => {
      if (table === "published_works") {
        const chain = createChain({ data: null, error: null });
        chain.maybeSingle = vi.fn(async () => {
          selectCalled = true;
          return { data: { version_number: 2 }, error: null };
        });
        chain.insert = vi.fn((payload: Record<string, unknown>) => {
          insertedPayloads.push(payload);
          const singleRow = {
            id: "pw-v3",
            created_at: "2026-11-23T08:00:00Z",
            updated_at: "2026-11-23T08:00:00Z",
            published_at: "2026-11-23T08:00:00Z",
            ...payload,
          };
          return createChain({ data: singleRow, error: null });
        });
        return chain;
      }
      return createChain({ data: [], error: null });
    });

    const result = await SocialWorksService.publishWorkSnapshot({
      authorId: "u-1",
      vaultId: "v-1",
      slug: "epistemology-map",
      title: "Epistemology Map",
      excerpt: "Structural claim verification",
      publicFormat: "atlas",
      topic: "Epistemology",
      snapshotPayload: { markdown: "# Epistemology Map\n[[Evidence]]" },
    });

    expect(selectCalled).toBe(true);
    expect(result.error).toBeUndefined();
    expect(result.work?.version_number).toBe(3);
    expect(insertedPayloads[0]?.version_number).toBe(3);
    expect(String(insertedPayloads[0]?.content_sha256)).toMatch(/^[0-9a-f]{64}$/);
  });

  it("blocks invalid evidence-gated mastery transitions before hitting Supabase", async () => {
    const missingArtifact = await SocialWorksService.upsertLearnerProgress({
      actorUserId: "u-learner",
      learnerUserId: "u-learner",
      courseWorkId: "cw-1",
      courseAuthorId: "u-author",
      unitSlug: "module-1",
      masteryTier: "applied",
      artifactWorkId: null,
      verificationSource: "self_directed_artifact",
    });

    expect(missingArtifact.blockedByPolicy).toBe(true);
    expect(missingArtifact.error).toBe("applied_requires_artifact");
    expect(mockFrom).not.toHaveBeenCalled();

    const nonAuthorVerify = await SocialWorksService.upsertLearnerProgress({
      actorUserId: "u-learner",
      learnerUserId: "u-learner",
      courseWorkId: "cw-1",
      courseAuthorId: "u-author",
      unitSlug: "module-1",
      masteryTier: "applied",
      artifactWorkId: "pw-artifact-1",
      verificationSource: "instructor_verified",
    });

    expect(nonAuthorVerify.blockedByPolicy).toBe(true);
    expect(nonAuthorVerify.error).toBe("instructor_verified_author_only");
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("prevents self-follow and handles graceful unmigrated schema fallback", async () => {
    const selfRes = await SocialWorksService.toggleFollowUser("u-1", "u-1");
    expect(selfRes.following).toBe(false);
    expect(selfRes.error).toContain("cannot follow themselves");
    expect(mockFrom).not.toHaveBeenCalled();

    mockFrom.mockImplementation(() =>
      createChain({
        data: null,
        error: { code: "PGRST205", message: "Could not find the table 'public.published_works' in the schema cache" },
      }),
    );

    const listed = await SocialWorksService.listPublishedWorks({ visibility: "public_listed" });
    expect(listed).toEqual([]);

    const counts = await SocialWorksService.getWorkCounts(["w-1"]);
    expect(counts).toEqual({ sparksByWorkId: null, forksByWorkId: null });
  });
});
