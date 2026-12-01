import { describe, it, expect, vi, beforeEach } from "vitest";
import React, { useEffect } from "react";
import { createRoot } from "react-dom/client";
import { act } from "react";

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

const mockNavigate = vi.fn();
const mockUseAuth = vi.fn();

const mockState = {
  isSuperadminRpc: true,
  isSuperadminRpcError: null as { message: string } | null,
  authUser: { id: "user-admin-1", email: "admin@sidra.app", created_at: "2026-01-01T00:00:00Z", user_metadata: { full_name: "Admin" } } as Record<string, unknown> | null,
  superadminRows: [{ id: "r1", user_id: "user-admin-1" }] as Array<Record<string, unknown>>,
  allRoleRows: [{ user_id: "user-admin-1", role: "superadmin" }, { user_id: "user-2", role: "member" }] as Array<Record<string, unknown>>,
  profilesRows: [
    { id: "p1", user_id: "user-admin-1", email: "admin@sidra.app", display_name: "Admin", avatar_url: null, account_status: "approved", created_at: "2026-01-01T00:00:00Z" },
    { id: "p2", user_id: "user-2", email: "user2@sidra.app", display_name: "Student Two", avatar_url: null, account_status: "pending_approval", created_at: "2026-01-02T00:00:00Z" },
  ] as Array<Record<string, unknown>>,
  vaultRows: [{ user_id: "user-admin-1" }, { user_id: "user-admin-1" }, { user_id: "user-2" }] as Array<Record<string, unknown>>,
  auditRows: [] as Array<Record<string, unknown>>,
  upsertError: null as { message: string } | null,
  updateError: null as { message: string } | null,
  insertError: null as { message: string } | null,
  inserts: [] as Array<{ table: string; payload: unknown }>,
  updates: [] as Array<{ table: string; payload: unknown; col: string; val: unknown }>,
};

function makeBuilder(table: string) {
  let filterCol = "";
  let filterVal: unknown = undefined;
  let headCount = false;

  const resolveRows = (): { data: unknown; error: unknown; count?: number } => {
    if (table === "user_roles") {
      if (filterCol === "role" && filterVal === "superadmin") {
        return { data: mockState.superadminRows, error: null };
      }
      return { data: mockState.allRoleRows, error: null };
    }
    if (table === "profiles") {
      if (headCount) return { data: null, error: null, count: mockState.profilesRows.length };
      return { data: mockState.profilesRows, error: null };
    }
    if (table === "user_vaults") {
      if (headCount) return { data: null, error: null, count: mockState.vaultRows.length };
      return { data: mockState.vaultRows, error: null };
    }
    if (table === "audit_logs") {
      return { data: mockState.auditRows, error: null };
    }
    if (table === "notes") {
      return { data: [{ status: "published" }, { status: "draft" }], error: null };
    }
    return { data: [], error: null };
  };

  const builder: Record<string, unknown> = {
    select: (_cols?: string, opts?: { count?: string; head?: boolean }) => {
      if (opts?.head) headCount = true;
      return builder;
    },
    eq: (col: string, val: unknown) => {
      filterCol = col;
      filterVal = val;
      return builder;
    },
    in: () => builder,
    order: () => builder,
    limit: () => Promise.resolve(resolveRows()),
    maybeSingle: () => {
      const res = resolveRows();
      const first = Array.isArray(res.data) ? res.data[0] ?? null : null;
      return Promise.resolve({ data: first, error: res.error });
    },
    upsert: (payload: unknown) => {
      mockState.inserts.push({ table: `${table}:upsert`, payload });
      return Promise.resolve({ data: null, error: mockState.upsertError });
    },
    insert: (payload: unknown) => {
      mockState.inserts.push({ table, payload });
      return Promise.resolve({ data: null, error: mockState.insertError });
    },
    update: (payload: unknown) => ({
      eq: (col: string, val: unknown) => {
        mockState.updates.push({ table, payload, col, val });
        return Promise.resolve({ data: null, error: mockState.updateError });
      },
    }),
    then: (onFulfilled: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) =>
      Promise.resolve(resolveRows()).then(onFulfilled, onRejected),
  };
  return builder;
}

vi.mock("@/global/api/supabaseClient", () => ({
  supabase: {
    auth: {
      getUser: () => Promise.resolve({ data: { user: mockState.authUser }, error: null }),
    },
    rpc: () =>
      Promise.resolve({
        data: mockState.isSuperadminRpc,
        error: mockState.isSuperadminRpcError,
      }),
    from: (table: string) => makeBuilder(table),
    storage: {
      from: () => ({
        list: () => Promise.resolve({ data: [], error: null }),
      }),
    },
  },
}));

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock("@/domains/auth/shared/hooks/useAuth", () => ({
  useAuth: () => mockUseAuth(),
}));

import { AdminService } from "@/domains/admin/shared/api/AdminService";
import { useSuperadminGuard } from "@/domains/admin/shared/hooks/useSuperadminGuard";

describe("AdminService & useSuperadminGuard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockState.isSuperadminRpc = true;
    mockState.isSuperadminRpcError = null;
    mockState.superadminRows = [{ id: "r1", user_id: "user-admin-1" }];
    mockState.allRoleRows = [
      { user_id: "user-admin-1", role: "superadmin" },
      { user_id: "user-2", role: "member" },
    ];
    mockState.upsertError = null;
    mockState.updateError = null;
    mockState.insertError = null;
    mockState.inserts = [];
    mockState.updates = [];
    mockState.auditRows = [];
    mockUseAuth.mockReturnValue({
      user: { id: "user-admin-1", email: "admin@sidra.app" },
      loading: false,
    });
  });

  it("checks bootstrap status and prevents claiming second initial superadmin", async () => {
    expect(await AdminService.checkSuperadminBootstrapStatus()).toEqual({ hasSuperadmin: true });

    const blocked = await AdminService.claimInitialSuperadmin("user-new");
    expect(blocked.success).toBe(false);
    expect(blocked.error).toContain("Superadmin aktif");

    mockState.superadminRows = [];
    expect(await AdminService.checkSuperadminBootstrapStatus()).toEqual({ hasSuperadmin: false });

    const claimed = await AdminService.claimInitialSuperadmin("user-new");
    expect(claimed).toEqual({ success: true });
    expect(mockState.inserts.some((i) => i.table === "audit_logs")).toBe(true);
  });

  it("aggregates users with roles, vault counts, and audit-log suspension status", async () => {
    mockState.auditRows = [{ resource_id: "user-2", action: "REJECT_USER_ACCOUNT", created_at: "2026-01-03" }];
    const users = await AdminService.getUsersWithRoles();
    expect(users).toHaveLength(2);
    const admin = users.find((u) => u.id === "user-admin-1");
    const student = users.find((u) => u.id === "user-2");
    expect(admin?.role).toBe("superadmin");
    expect(admin?.vault_count).toBe(2);
    expect(student?.status).toBe("pending_approval");
    expect(student?.vault_count).toBe(1);
  });

  it("guards against last-superadmin lockout and self-suspension", async () => {
    const lockout = await AdminService.updateUserRole("user-admin-1", "member", "user-admin-1");
    expect(lockout.success).toBe(false);
    expect(lockout.error).toContain("satu Superadmin");

    mockState.superadminRows = [
      { id: "r1", user_id: "user-admin-1" },
      { id: "r2", user_id: "user-admin-2" },
    ];
    const promoted = await AdminService.updateUserRole("user-2", "superadmin", "user-admin-1");
    expect(promoted).toEqual({ success: true });

    const selfSuspend = await AdminService.toggleUserSuspension("user-admin-1", "suspended", "user-admin-1");
    expect(selfSuspend.success).toBe(false);

    const suspended = await AdminService.toggleUserSuspension("user-2", "suspended", "user-admin-1");
    expect(suspended).toEqual({ success: true });

    const approved = await AdminService.approveUserAccount("user-2", "user-admin-1");
    expect(approved).toEqual({ success: true });
  });

  it("returns structured subsystem telemetry and evaluates RPC superadmin check", async () => {
    expect(await AdminService.isCurrentUserSuperadmin()).toBe(true);
    mockState.isSuperadminRpcError = { message: "rpc unavailable" };
    expect(await AdminService.isCurrentUserSuperadmin()).toBe(true);

    const telemetry = AdminService.getSystemTelemetry();
    expect(telemetry.nodes.length).toBeGreaterThanOrEqual(5);
    expect(telemetry.diagnostics.length).toBeGreaterThanOrEqual(2);
  });

  it("useSuperadminGuard enforces auth redirect, setup mode, and superadmin authorization", async () => {
    let latestState: ReturnType<typeof useSuperadminGuard> | null = null;
    function Probe({ onUpdate }: { onUpdate: (v: ReturnType<typeof useSuperadminGuard>) => void }) {
      const state = useSuperadminGuard();
      useEffect(() => {
        onUpdate(state);
      }, [state, onUpdate]);
      return null;
    }

    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);

    // 1. Authorized superadmin
    await act(async () => {
      root.render(React.createElement(Probe, { onUpdate: (v) => { latestState = v; } }));
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(latestState).toMatchObject({ isAuthorized: true, needsSetup: false, loading: false });

    // 2. Needs initial superadmin setup when none exist
    mockState.superadminRows = [];
    await act(async () => {
      await latestState?.recheck();
    });
    expect(latestState).toMatchObject({ isAuthorized: true, needsSetup: true, loading: false });

    // 3. Unauthorized regular member redirects to /editor
    mockState.superadminRows = [{ id: "r1", user_id: "user-admin-1" }];
    mockState.isSuperadminRpc = false;
    await act(async () => {
      await latestState?.recheck();
    });
    expect(mockNavigate).toHaveBeenCalledWith("/editor", { replace: true });

    // 4. Unauthenticated user redirects to /auth
    mockUseAuth.mockReturnValue({ user: null, loading: false });
    await act(async () => {
      root.render(React.createElement(Probe, { onUpdate: (v) => { latestState = v; } }));
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(mockNavigate).toHaveBeenCalledWith("/auth", { replace: true });

    act(() => root.unmount());
    host.remove();
  });
});
