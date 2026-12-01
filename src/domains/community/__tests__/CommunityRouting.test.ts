import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  RESERVED_SLUGS,
  normalizePublicHandle,
  isReservedSlug,
} from "@/domains/community/shared/utils/reservedSlugs";

const { mockFrom, mockInvoke } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
  mockInvoke: vi.fn(),
}));

vi.mock("@/global/api/supabaseClient", () => ({
  supabase: {
    from: mockFrom,
    functions: { invoke: mockInvoke },
  },
}));

import { PublicReaderService } from "@/domains/community/shared/api/PublicReaderService";
import { ProfileService } from "@/domains/settings/shared/api/ProfileService";
import { VaultMemberService } from "@/domains/vault/shared/api/VaultMemberService";

interface MockQueryChain {
  select: ReturnType<typeof vi.fn>;
  eq: ReturnType<typeof vi.fn>;
  ilike: ReturnType<typeof vi.fn>;
  in: ReturnType<typeof vi.fn>;
  gt: ReturnType<typeof vi.fn>;
  order: ReturnType<typeof vi.fn>;
  limit: ReturnType<typeof vi.fn>;
  maybeSingle: ReturnType<typeof vi.fn>;
  then: (resolve: (val: unknown) => void) => Promise<void>;
}

function createQueryChain(result: { data: unknown; error: unknown }): MockQueryChain {
  const chain = {} as MockQueryChain;
  const methods: Array<keyof Omit<MockQueryChain, "maybeSingle" | "then">> = [
    "select",
    "eq",
    "ilike",
    "in",
    "gt",
    "order",
    "limit",
  ];
  for (const m of methods) {
    chain[m] = vi.fn(() => chain);
  }
  chain.maybeSingle = vi.fn(async () => result);
  chain.then = (resolve: (val: unknown) => void) => Promise.resolve(result).then(resolve);
  return chain;
}

describe("Community Routing & RESERVED_SLUGS (STEP-01.2)", () => {
  beforeEach(() => {
    mockFrom.mockReset();
    mockInvoke.mockReset();
  });

  it("normalizes @handle and plain username consistently", () => {
    expect(normalizePublicHandle("@scholar")).toBe("scholar");
    expect(normalizePublicHandle("  @Einstein_01  ")).toBe("einstein_01");
    expect(normalizePublicHandle("galileo")).toBe("galileo");
    expect(normalizePublicHandle("")).toBe("");
    expect(normalizePublicHandle(null)).toBe("");
  });

  it("blocks all core system reserved slugs and allows valid scholar handles", () => {
    const coreSystemSlugs = [
      "app",
      "vaults",
      "editor",
      "profile",
      "auth",
      "admin",
      "explore",
      "install",
      "settings",
      "api",
      "assets",
      "p",
      "pricing",
      "docs",
      "help",
      "legal",
      "about",
      "login",
      "signup",
    ];

    for (const slug of coreSystemSlugs) {
      expect(RESERVED_SLUGS.has(slug)).toBe(true);
      expect(isReservedSlug(slug)).toBe(true);
      expect(isReservedSlug(`@${slug}`)).toBe(true);
    }

    expect(isReservedSlug("einstein")).toBe(false);
    expect(isReservedSlug("@galileo")).toBe(false);
    expect(isReservedSlug("ada-lovelace")).toBe(false);
  });

  it("builds canonical /:username/:vaultSlug/:noteSlug URLs without /p/ prefix", () => {
    const plain = PublicReaderService.buildPublicUrl("alice", "Quantum Notes", "Wave Function");
    const withAt = PublicReaderService.buildPublicUrl("@alice", "Quantum Notes", "Wave Function");

    expect(plain).toBe("/alice/quantum-notes/wave-function");
    expect(withAt).toBe("/alice/quantum-notes/wave-function");
    expect(plain.startsWith("/p/")).toBe(false);

    expect(PublicReaderService.buildProfileUrl("@alice")).toBe("/alice");
    expect(PublicReaderService.buildProfileUrl("alice", true)).toBe("/@alice");
  });

  it("immediately rejects /p/* and other reserved slugs without querying Supabase", async () => {
    const legacyResult = await PublicReaderService.resolvePublicRoute("p", "alice", "my-vault");
    expect(legacyResult.status).toBe("not_found");
    expect(mockFrom).not.toHaveBeenCalled();

    const reservedAtResult = await PublicReaderService.resolvePublicRoute("@admin");
    expect(reservedAtResult.status).toBe("not_found");
    expect(mockFrom).not.toHaveBeenCalled();

    const vaultsResult = await PublicReaderService.resolvePublicRoute("vaults");
    expect(vaultsResult.status).toBe("not_found");
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("enforces RESERVED_SLUGS inside ProfileService.validateUsernameFormat", () => {
    expect(ProfileService.validateUsernameFormat("p").valid).toBe(false);
    expect(ProfileService.validateUsernameFormat("@vaults").valid).toBe(false);
    expect(ProfileService.validateUsernameFormat("explore").valid).toBe(false);

    const validResult = ProfileService.validateUsernameFormat("@mada-dev");
    expect(validResult.valid).toBe(true);
    expect(validResult.normalized).toBe("mada-dev");
  });

  it("routes collaborator lookups through restricted server-side requests", async () => {
    mockInvoke.mockResolvedValueOnce({
      data: { users: [
        { user_id: "u-1", email: "alice@example.com", display_name: "Alice", avatar_url: null },
        { user_id: "u-2", email: "alex@example.com", display_name: "Alex", avatar_url: null },
      ] },
      error: null,
    });

    const searchRes = await VaultMemberService.searchUsers("  AL  ", ["u-1"]);
    expect(mockInvoke).toHaveBeenCalledWith("profile-lookups", {
      body: { action: "search-users", query: "al" },
    });
    expect(searchRes).toEqual([
      { id: "u-2", email: "alex@example.com", display_name: "Alex", avatar_url: null },
    ]);

    mockInvoke.mockResolvedValueOnce({
      data: { user: { user_id: "u-1", email: "alice@example.com", display_name: "Alice", avatar_url: null } },
      error: null,
    });

    const lookupRes = await VaultMemberService.lookupUserByEmail("  Alice@Example.com ");
    expect(mockInvoke).toHaveBeenCalledWith("profile-lookups", {
      body: { action: "lookup-email", email: "alice@example.com" },
    });
    expect(lookupRes).toEqual({
      id: "u-1",
      email: "alice@example.com",
      display_name: "Alice",
      avatar_url: null,
    });
  });

  it("fails closed rather than reading profile rows when the lookup endpoint fails", async () => {
    mockInvoke.mockResolvedValueOnce({ data: null, error: { message: "Unavailable" } });

    await expect(VaultMemberService.searchUsers("ada")).resolves.toEqual([]);
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("enforces the 14-day username redirect through a handle-only lookup", async () => {
    const redirect = {
      user_id: "u-owner",
      old_username: "old_janki",
      current_username: "janki",
      expires_at: "2099-01-01T00:00:00Z",
    };
    mockInvoke
      .mockResolvedValueOnce({ data: { profile: null }, error: null })
      .mockResolvedValueOnce({ data: { redirect }, error: null });

    const blockedForOther = await ProfileService.checkUsernameAvailability("@old_janki", "u-other");
    expect(blockedForOther.available).toBe(false);
    expect(mockInvoke).toHaveBeenNthCalledWith(1, "profile-lookups", {
      body: { action: "public-profile", handle: "old_janki" },
    });
    expect(mockInvoke).toHaveBeenNthCalledWith(2, "profile-lookups", {
      body: { action: "username-redirect", handle: "old_janki" },
    });

    mockInvoke
      .mockResolvedValueOnce({ data: { profile: null }, error: null })
      .mockResolvedValueOnce({ data: { redirect }, error: null });

    const allowedForOwner = await ProfileService.checkUsernameAvailability("old_janki", "u-owner");
    expect(allowedForOwner.available).toBe(true);

    mockInvoke
      .mockResolvedValueOnce({ data: { profile: null }, error: null })
      .mockResolvedValueOnce({ data: { redirect }, error: null });

    const resolution = await ProfileService.resolveUsernameOrRedirect("@old_janki");
    expect(resolution).toEqual({
      userId: "u-owner",
      currentUsername: "janki",
      isRedirect: true,
      oldUsername: "old_janki",
    });
  });

  it("resolves /@username when a vault has published notes even with legacy private visibility", async () => {
    const profileRow = {
      user_id: "u-janki",
      username: "janki",
      display_name: "Janki",
      full_name: "Janki Scholar",
      avatar_url: null,
      bio: null,
      is_public: true,
      account_status: "approved",
    };

    mockInvoke.mockImplementation(async (_functionName: string, options: { body?: { action?: string } }) => {
      if (options.body?.action === "public-profile") {
        return { data: { profile: profileRow }, error: null };
      }
      return { data: { redirect: null }, error: null };
    });

    const publishedNote = {
      id: "n-1",
      vault_id: "v-1",
      slug: "halo-dunia",
      title: "Halo Dunia",
      content: "# Halo",
      frontmatter: {},
      status: "published",
      version: 1,
      author_id: "u-janki",
      published_at: "2026-11-16T00:00:00Z",
      created_at: "2026-11-16T00:00:00Z",
      updated_at: "2026-11-16T00:00:00Z",
    };

    mockFrom.mockImplementation((table: string) => {
      if (table === "user_vaults") {
        return createQueryChain({
          data: [
            {
              id: "v-1",
              user_id: "u-janki",
              name: "Catatan Publik",
              description: "Koleksi catatan",
              visibility: "private",
              default_license: "CC BY-SA 4.0",
            },
          ],
          error: null,
        });
      }
      if (table === "notes") {
        return createQueryChain({ data: [publishedNote], error: null });
      }
      return createQueryChain({ data: [], error: null });
    });

    const rootResult = await PublicReaderService.resolvePublicRoute("@janki");
    expect(rootResult.status).toBe("redirect");
    expect(rootResult.redirectUrl).toBe("/janki/catatan-publik/halo-dunia");

    const explicitVaultResult = await PublicReaderService.resolvePublicRoute(
      "@janki",
      "catatan-publik",
      "halo-dunia"
    );
    expect(explicitVaultResult.status).toBe("success");
    expect(explicitVaultResult.vault?.owner.username).toBe("janki");
    expect(explicitVaultResult.activeNote?.slug).toBe("halo-dunia");
  });

  it("renders a clean empty scholar profile shell on /@username when the user has 0 cloud vaults yet", async () => {
    mockInvoke.mockImplementation(async (_functionName: string, options: { body?: { action?: string } }) => {
      if (options.body?.action === "public-profile") {
        return {
          data: {
            profile: {
              user_id: "u-new",
              username: "newscholar",
              display_name: "New Scholar",
              full_name: "New Scholar",
              avatar_url: null,
              bio: "Peneliti baru",
              is_public: true,
              account_status: "approved",
            },
          },
          error: null,
        };
      }
      return { data: { redirect: null }, error: null };
    });

    mockFrom.mockImplementation(() => createQueryChain({ data: [], error: null }));

    const result = await PublicReaderService.resolvePublicRoute("@newscholar");
    expect(result.status).toBe("success");
    expect(result.vault?.id).toBe("profile-u-new");
    expect(result.vault?.owner.username).toBe("newscholar");
    expect(result.notes).toEqual([]);
  });
});
