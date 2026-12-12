import "server-only";

import type {
  AdminAccountRow,
  AdminSettingsPageData,
  AuditLogEntryRow,
  GoLiveReadinessItem,
  PaystackModeStatus,
} from "@/lib/admin/settings-shared";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

export function detectPaystackModeFromEnv(): PaystackModeStatus {
  const pub = (process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY ?? "").trim();
  const sec = (process.env.PAYSTACK_SECRET_KEY ?? "").trim();

  if (!pub || !sec) return "unconfigured";

  const pubIsLive = pub.startsWith("pk_live_");
  const pubIsTest = pub.startsWith("pk_test_");
  const secIsLive = sec.startsWith("sk_live_");
  const secIsTest = sec.startsWith("sk_test_");

  if (pubIsTest && secIsTest) return "test";
  if (pubIsLive && secIsLive) return "live";
  return "mismatch";
}

export function getEnvPrimaryAdminEmail(): string {
  return (
    process.env.SUPER_ADMIN_EMAIL ??
    process.env.ADMIN_EMAIL ??
    ""
  )
    .trim()
    .toLowerCase();
}

export async function fetchAdminAuditLogList(params?: {
  action?: string;
  search?: string;
  limit?: number;
}): Promise<{
  items: AuditLogEntryRow[];
  availableActions: string[];
}> {
  const admin = createAdminSupabaseClient();
  const limit = Math.min(200, Math.max(10, params?.limit ?? 100));
  const actionFilter = params?.action?.trim() || "all";
  const search = (params?.search ?? "").trim().toLowerCase();

  let query = admin
    .from("audit_log")
    .select("id, admin_id, action, target_type, target_id, details, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (actionFilter !== "all") {
    query = query.eq("action", actionFilter);
  }

  const [auditRes, allActionsRes, profilesRes] = await Promise.all([
    query,
    admin.from("audit_log").select("action").limit(500),
    admin.from("admin_profiles").select("id, display_name"),
  ]);

  const adminNameById = new Map<string, string>();
  for (const p of profilesRes.data ?? []) {
    adminNameById.set(p.id, p.display_name);
  }

  const availableActions = Array.from(
    new Set((allActionsRes.data ?? []).map((row) => row.action))
  ).sort();

  const mapped: AuditLogEntryRow[] = (auditRes.data ?? []).map((row) => ({
    id: row.id,
    action: row.action,
    targetType: row.target_type,
    targetId: row.target_id,
    adminId: row.admin_id,
    adminName: row.admin_id
      ? (adminNameById.get(row.admin_id) ?? "Admin")
      : "System",
    details:
      row.details &&
      typeof row.details === "object" &&
      !Array.isArray(row.details)
        ? (row.details as Record<string, unknown>)
        : null,
    createdAt: row.created_at,
  }));

  const items = search
    ? mapped.filter((entry) => {
        const hay = `${entry.action} ${entry.targetType} ${entry.adminName} ${
          entry.targetId ?? ""
        } ${JSON.stringify(entry.details ?? {})}`.toLowerCase();
        return hay.includes(search);
      })
    : mapped;

  return { items, availableActions };
}

export async function fetchAdminSettingsPageData(): Promise<AdminSettingsPageData> {
  const admin = createAdminSupabaseClient();
  const primaryEmail = getEnvPrimaryAdminEmail();
  const paystackMode = detectPaystackModeFromEnv();

  const [
    settingsRes,
    profilesRes,
    usersRes,
    auditResult,
    bucketsRes,
    publishedContestantsRes,
  ] = await Promise.all([
    admin.from("site_settings").select("*").eq("id", 1).maybeSingle(),
    admin
      .from("admin_profiles")
      .select("id, display_name, role, is_active, created_at")
      .order("created_at", { ascending: true }),
    admin.auth.admin.listUsers({ page: 1, perPage: 500 }),
    fetchAdminAuditLogList({ limit: 100 }),
    admin.storage.listBuckets(),
    admin
      .from("contestants")
      .select("id", { count: "exact", head: true })
      .eq("is_published", true)
      .eq("is_active", true),
  ]);

  const s = settingsRes.data;
  const emailByUserId = new Map<string, string>();
  for (const u of usersRes.data?.users ?? []) {
    if (u.email) {
      emailByUserId.set(u.id, u.email.toLowerCase());
    }
  }

  const accounts: AdminAccountRow[] = (profilesRes.data ?? []).map((prof) => {
    const email = emailByUserId.get(prof.id) ?? "";
    return {
      id: prof.id,
      email,
      displayName: prof.display_name,
      role: prof.role,
      isActive: prof.is_active,
      isEnvPrimary: Boolean(primaryEmail && email === primaryEmail),
      createdAt: prof.created_at,
    };
  });

  const bucketNames = new Set((bucketsRes.data ?? []).map((b) => b.name));
  const hasPublicBucket = bucketNames.has("public-images");
  const hasPrivateBucket = bucketNames.has("registration-photos");
  const activeAdminsCount = accounts.filter((a) => a.isActive).length;

  const readiness: GoLiveReadinessItem[] = [
    {
      key: "paystack_mode",
      label: "Paystack Environment Keys",
      status: paystackMode === "test" || paystackMode === "live" ? "ready" : "attention",
      detail:
        paystackMode === "test"
          ? "Configured in TEST mode (pk_test / sk_test)."
          : paystackMode === "live"
            ? "Configured in LIVE mode (pk_live / sk_live)."
            : paystackMode === "mismatch"
              ? "Public and secret Paystack keys mix test and live prefixes."
              : "Missing Paystack keys in server environment.",
    },
    {
      key: "voting_state",
      label: "Public Voting Switches",
      status:
        !s?.voting_open_contestants && !s?.voting_open_awards
          ? "closed"
          : "ready",
      detail:
        !s?.voting_open_contestants && !s?.voting_open_awards
          ? "Both contestant and award voting stay safely closed until opened by a super admin."
          : `Active open flags: ${
              s?.voting_open_contestants ? "Contestants " : ""
            }${s?.voting_open_awards ? "Awards" : ""}`.trim(),
    },
    {
      key: "storage",
      label: "Storage Buckets & Privacy",
      status: hasPublicBucket && hasPrivateBucket ? "ready" : "attention",
      detail:
        hasPublicBucket && hasPrivateBucket
          ? "Both public-images and registration-photos buckets exist."
          : "Verify public-images and registration-photos buckets exist in Supabase Storage.",
    },
    {
      key: "admins",
      label: "Active Admin Accounts",
      status: activeAdminsCount > 0 ? "ready" : "attention",
      detail: `${activeAdminsCount} active admin account${
        activeAdminsCount === 1 ? "" : "s"
      } configured with role-based RLS.`,
    },
    {
      key: "contestants",
      label: "Published Contestants",
      status: (publishedContestantsRes.count ?? 0) > 0 ? "ready" : "closed",
      detail: `${publishedContestantsRes.count ?? 0} published active contestant${
        (publishedContestantsRes.count ?? 0) === 1 ? "" : "s"
      } ready.`,
    },
  ];

  return {
    settings: {
      finaleDateText: s?.finale_date_text ?? "",
      venueText: s?.venue_text ?? "",
      registrationOpen: Boolean(s?.registration_open ?? true),
      votingComingSoonMessage: s?.voting_coming_soon_message ?? "",
      nomineesComingSoonMessage: s?.nominees_coming_soon_message ?? "",
      stickyBarText: s?.sticky_bar_text ?? "",
      votingOpenContestants: Boolean(s?.voting_open_contestants),
      votingOpenAwards: Boolean(s?.voting_open_awards),
      nomineesPublished: Boolean(s?.nominees_published),
      pricePerVoteNaira: s?.price_per_vote_naira ?? 1000,
      updatedAt: s?.updated_at ?? new Date().toISOString(),
    },
    paystackMode,
    accounts,
    auditLog: auditResult.items,
    availableAuditActions: auditResult.availableActions,
    readiness,
  };
}
