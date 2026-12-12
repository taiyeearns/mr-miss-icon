import "server-only";

import type {
  VoteTargetType,
  VoteTransactionStatus,
} from "@/types/database";
import { sanitizeCsvCell } from "@/lib/admin/registrations-people";
import { markStalePendingTransactionsAbandoned } from "@/lib/paystack";
import {
  formatKoboNaira,
  TX_STATUS_LABELS,
  type AdminTransactionRecord,
  type AdminTransactionsListResult,
  type AdminVotingControlData,
  type CategoryLeaderRow,
  type ContestantRankingRow,
  type NomineeAdjustmentTargetOption,
  type TransactionsSummaryTotals,
  type TxDateRangeFilter,
  type VoteAdjustmentLedgerRow,
  type VotingAuditLogRow,
} from "@/lib/admin/voting-transactions-shared";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

export interface AdminTransactionFilters {
  page?: number;
  pageSize?: number;
  status?: VoteTransactionStatus | "all";
  targetType?: VoteTargetType | "all";
  dateRange?: TxDateRangeFilter;
  search?: string;
}

function getTxDateCutoffIso(range: TxDateRangeFilter): string | null {
  if (range === "all") return null;
  const now = new Date();
  if (range === "today") {
    return new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
    ).toISOString();
  }
  if (range === "7d") {
    return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
  }
  if (range === "30d") {
    return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
  }
  return null;
}

export async function fetchAdminVotingControlData(): Promise<AdminVotingControlData> {
  const admin = createAdminSupabaseClient();
  const todayStartIso = new Date(
    Date.UTC(
      new Date().getUTCFullYear(),
      new Date().getUTCMonth(),
      new Date().getUTCDate()
    )
  ).toISOString();

  const [
    settingsRes,
    contestantsRes,
    peopleRes,
    categoriesRes,
    nomineesRes,
    successTxRes,
    adjustmentsRes,
    auditRes,
    profilesRes,
  ] = await Promise.all([
    admin.from("site_settings").select("*").eq("id", 1).maybeSingle(),
    admin
      .from("contestants")
      .select(
        "id, person_id, title, category, is_published, is_active, cached_votes, display_order"
      )
      .order("display_order", { ascending: true }),
    admin.from("people").select("id, full_name"),
    admin
      .from("award_categories")
      .select("id, name, is_published, is_archived")
      .eq("is_archived", false)
      .order("display_order", { ascending: true }),
    admin
      .from("award_nominees")
      .select("id, category_id, display_name, cached_votes, display_order")
      .order("display_order", { ascending: true }),
    admin
      .from("vote_transactions")
      .select(
        "target_type, contestant_id, nominee_id, quantity, amount_kobo, paid_at, created_at"
      )
      .eq("status", "success"),
    admin
      .from("vote_adjustments")
      .select(
        "id, target_type, contestant_id, nominee_id, quantity_delta, reason, admin_id, created_at"
      )
      .order("created_at", { ascending: false }),
    admin
      .from("audit_log")
      .select("id, action, admin_id, details, created_at")
      .in("action", [
        "open_contestant_voting",
        "close_contestant_voting",
        "open_award_voting",
        "close_award_voting",
        "update_vote_price",
        "update_voting_settings",
        "manual_vote_adjustment",
        "reconcile_cached_votes",
      ])
      .order("created_at", { ascending: false })
      .limit(15),
    admin.from("admin_profiles").select("id, display_name"),
  ]);

  const s = settingsRes.data;
  const pricePerVoteNaira = s?.price_per_vote_naira ?? 1000;

  let votesToday = 0;
  let revenueTodayKobo = 0;
  let votesTotal = 0;
  let revenueTotalKobo = 0;

  const txContestantVotes = new Map<string, number>();
  const txContestantRevenueKobo = new Map<string, number>();
  const txNomineeVotes = new Map<string, number>();

  for (const tx of successTxRes.data ?? []) {
    votesTotal += tx.quantity;
    revenueTotalKobo += tx.amount_kobo;
    const effectiveTs = tx.paid_at ?? tx.created_at;
    if (effectiveTs >= todayStartIso) {
      votesToday += tx.quantity;
      revenueTodayKobo += tx.amount_kobo;
    }

    if (tx.target_type === "contestant" && tx.contestant_id) {
      txContestantVotes.set(
        tx.contestant_id,
        (txContestantVotes.get(tx.contestant_id) ?? 0) + tx.quantity
      );
      txContestantRevenueKobo.set(
        tx.contestant_id,
        (txContestantRevenueKobo.get(tx.contestant_id) ?? 0) + tx.amount_kobo
      );
    } else if (tx.target_type === "award_nominee" && tx.nominee_id) {
      txNomineeVotes.set(
        tx.nominee_id,
        (txNomineeVotes.get(tx.nominee_id) ?? 0) + tx.quantity
      );
    }
  }

  let netAdjustmentsTotal = 0;
  const adjContestantDelta = new Map<string, number>();
  const adjNomineeDelta = new Map<string, number>();

  for (const adj of adjustmentsRes.data ?? []) {
    netAdjustmentsTotal += adj.quantity_delta;
    if (adj.target_type === "contestant" && adj.contestant_id) {
      adjContestantDelta.set(
        adj.contestant_id,
        (adjContestantDelta.get(adj.contestant_id) ?? 0) + adj.quantity_delta
      );
    } else if (adj.target_type === "award_nominee" && adj.nominee_id) {
      adjNomineeDelta.set(
        adj.nominee_id,
        (adjNomineeDelta.get(adj.nominee_id) ?? 0) + adj.quantity_delta
      );
    }
  }

  const personNames = new Map<string, string>();
  for (const p of peopleRes.data ?? []) {
    personNames.set(p.id, p.full_name);
  }

  const categoryNameById = new Map<string, string>();
  for (const cat of categoriesRes.data ?? []) {
    categoryNameById.set(cat.id, cat.name);
  }

  let mismatchedTargetsCount = 0;
  const contestantNameById = new Map<string, string>();

  const contestantLeaderboard: ContestantRankingRow[] = (
    contestantsRes.data ?? []
  ).map((c) => {
    const fullName = personNames.get(c.person_id) ?? "Unknown";
    contestantNameById.set(c.id, fullName);
    const paidVotes = txContestantVotes.get(c.id) ?? 0;
    const adjustmentDelta = adjContestantDelta.get(c.id) ?? 0;
    const votes = Math.max(0, paidVotes + adjustmentDelta);
    const verifiedRevenueNaira = Math.round(
      (txContestantRevenueKobo.get(c.id) ?? 0) / 100
    );
    const inSync = c.cached_votes === votes;
    if (!inSync) mismatchedTargetsCount += 1;

    return {
      id: c.id,
      fullName,
      title: c.title,
      category: c.category,
      isPublished: c.is_published,
      isActive: c.is_active,
      paidVotes,
      adjustmentDelta,
      votes,
      cachedVotes: c.cached_votes,
      verifiedRevenueNaira,
      revenueNaira: verifiedRevenueNaira,
      inSync,
    };
  });

  contestantLeaderboard.sort((a, b) => b.votes - a.votes);

  const nomineeNameById = new Map<string, string>();
  const nomineeTargets: NomineeAdjustmentTargetOption[] = [];
  const nomineesByCat = new Map<
    string,
    { displayName: string; votes: number }[]
  >();

  for (const n of nomineesRes.data ?? []) {
    nomineeNameById.set(n.id, n.display_name);
    const paidVotes = txNomineeVotes.get(n.id) ?? 0;
    const adjustmentDelta = adjNomineeDelta.get(n.id) ?? 0;
    const votes = Math.max(0, paidVotes + adjustmentDelta);
    if (n.cached_votes !== votes) {
      mismatchedTargetsCount += 1;
    }

    nomineeTargets.push({
      id: n.id,
      displayName: n.display_name,
      categoryName: categoryNameById.get(n.category_id) ?? "Category",
      votes,
    });

    const arr = nomineesByCat.get(n.category_id) ?? [];
    arr.push({ displayName: n.display_name, votes });
    nomineesByCat.set(n.category_id, arr);
  }

  const categoryLeaderboard: CategoryLeaderRow[] = (
    categoriesRes.data ?? []
  ).map((cat) => {
    const noms = nomineesByCat.get(cat.id) ?? [];
    noms.sort((a, b) => b.votes - a.votes);
    const totalVotes = noms.reduce((sum, n) => sum + n.votes, 0);
    const leader = noms[0] ?? null;

    return {
      categoryId: cat.id,
      categoryName: cat.name,
      isPublished: cat.is_published,
      nomineeCount: noms.length,
      totalVotes,
      leaderName: leader ? leader.displayName : null,
      leaderVotes: leader?.votes ?? 0,
    };
  });

  const adminNames = new Map<string, string>();
  for (const prof of profilesRes.data ?? []) {
    adminNames.set(prof.id, prof.display_name);
  }

  const recentAdjustments: VoteAdjustmentLedgerRow[] = (
    adjustmentsRes.data ?? []
  )
    .slice(0, 20)
    .map((adj) => ({
      id: adj.id,
      targetType: adj.target_type,
      targetName:
        adj.target_type === "contestant" && adj.contestant_id
          ? (contestantNameById.get(adj.contestant_id) ?? "Contestant")
          : adj.nominee_id
            ? (nomineeNameById.get(adj.nominee_id) ?? "Award nominee")
            : "Unknown",
      quantityDelta: adj.quantity_delta,
      reason: adj.reason,
      adminName: adminNames.get(adj.admin_id) ?? "Super admin",
      createdAt: adj.created_at,
    }));

  const recentAudit: VotingAuditLogRow[] = (auditRes.data ?? []).map((row) => ({
    id: row.id,
    action: row.action,
    adminName: row.admin_id
      ? (adminNames.get(row.admin_id) ?? "Super admin")
      : "System",
    createdAt: row.created_at,
    details:
      row.details &&
      typeof row.details === "object" &&
      !Array.isArray(row.details)
        ? (row.details as Record<string, unknown>)
        : null,
  }));

  return {
    settings: {
      votingOpenContestants: Boolean(s?.voting_open_contestants),
      votingOpenAwards: Boolean(s?.voting_open_awards),
      pricePerVoteNaira,
      showVoteCounts: s?.show_vote_counts ?? true,
      showLeaders: s?.show_leaders ?? true,
      votingOpensAt: s?.voting_opens_at ?? null,
      votingClosesAt: s?.voting_closes_at ?? null,
      updatedAt: s?.updated_at ?? new Date().toISOString(),
    },
    kpis: {
      votesToday,
      revenueTodayNaira: Math.round(revenueTodayKobo / 100),
      votesTotal,
      revenueTotalNaira: Math.round(revenueTotalKobo / 100),
      netAdjustmentsTotal,
      mismatchedTargetsCount,
    },
    contestantLeaderboard,
    categoryLeaderboard,
    nomineeTargets,
    recentAdjustments,
    recentAudit,
  };
}

interface RawTxRow {
  id: string;
  reference: string;
  paystack_reference: string | null;
  voter_name: string;
  voter_email: string;
  voter_phone: string;
  target_type: VoteTargetType;
  contestant_id: string | null;
  nominee_id: string | null;
  quantity: number;
  unit_price_kobo: number;
  amount_kobo: number;
  status: VoteTransactionStatus;
  paystack_status: string | null;
  channel: string | null;
  paid_at: string | null;
  webhook_received_at: string | null;
  votes_applied_at: string | null;
  metadata: unknown;
  created_at: string;
  updated_at: string;
}

async function enrichTransactions(
  rows: RawTxRow[]
): Promise<AdminTransactionRecord[]> {
  if (rows.length === 0) return [];
  const admin = createAdminSupabaseClient();

  const contestantIds = Array.from(
    new Set(
      rows
        .map((r) => r.contestant_id)
        .filter((id): id is string => Boolean(id))
    )
  );
  const nomineeIds = Array.from(
    new Set(
      rows.map((r) => r.nominee_id).filter((id): id is string => Boolean(id))
    )
  );

  const [contestantsRes, nomineesRes] = await Promise.all([
    contestantIds.length > 0
      ? admin
          .from("contestants")
          .select("id, title, person_id")
          .in("id", contestantIds)
      : Promise.resolve({
          data: [] as { id: string; title: string; person_id: string }[],
        }),
    nomineeIds.length > 0
      ? admin
          .from("award_nominees")
          .select("id, display_name, category_id")
          .in("id", nomineeIds)
      : Promise.resolve({
          data: [] as { id: string; display_name: string; category_id: string }[],
        }),
  ]);

  const personIds = Array.from(
    new Set((contestantsRes.data ?? []).map((c) => c.person_id))
  );
  const categoryIds = Array.from(
    new Set((nomineesRes.data ?? []).map((n) => n.category_id))
  );

  const [peopleRes, categoriesRes] = await Promise.all([
    personIds.length > 0
      ? admin.from("people").select("id, full_name").in("id", personIds)
      : Promise.resolve({ data: [] as { id: string; full_name: string }[] }),
    categoryIds.length > 0
      ? admin
          .from("award_categories")
          .select("id, name")
          .in("id", categoryIds)
      : Promise.resolve({ data: [] as { id: string; name: string }[] }),
  ]);

  const personNameMap = new Map<string, string>();
  for (const p of peopleRes.data ?? []) {
    personNameMap.set(p.id, p.full_name);
  }
  const categoryNameMap = new Map<string, string>();
  for (const cat of categoriesRes.data ?? []) {
    categoryNameMap.set(cat.id, cat.name);
  }

  const contestantLabelMap = new Map<
    string,
    { label: string; sublabel: string }
  >();
  for (const c of contestantsRes.data ?? []) {
    contestantLabelMap.set(c.id, {
      label: personNameMap.get(c.person_id) ?? c.title,
      sublabel: c.title,
    });
  }

  const nomineeLabelMap = new Map<
    string,
    { label: string; sublabel: string | null }
  >();
  for (const n of nomineesRes.data ?? []) {
    nomineeLabelMap.set(n.id, {
      label: n.display_name,
      sublabel: categoryNameMap.get(n.category_id) ?? null,
    });
  }

  return rows.map((row) => {
    const resolved =
      row.target_type === "contestant" && row.contestant_id
        ? contestantLabelMap.get(row.contestant_id)
        : row.nominee_id
          ? nomineeLabelMap.get(row.nominee_id)
          : undefined;

    return {
      id: row.id,
      reference: row.reference,
      paystackReference: row.paystack_reference,
      voterName: row.voter_name,
      voterEmail: row.voter_email,
      voterPhone: row.voter_phone,
      targetType: row.target_type,
      contestantId: row.contestant_id,
      nomineeId: row.nominee_id,
      targetLabel: resolved?.label ?? "Unknown target",
      targetSublabel: resolved?.sublabel ?? null,
      quantity: row.quantity,
      unitPriceKobo: row.unit_price_kobo,
      amountKobo: row.amount_kobo,
      status: row.status,
      paystackStatus: row.paystack_status,
      channel: row.channel,
      paidAt: row.paid_at,
      webhookReceivedAt: row.webhook_received_at,
      votesAppliedAt: row.votes_applied_at,
      metadata:
        row.metadata &&
        typeof row.metadata === "object" &&
        !Array.isArray(row.metadata)
          ? (row.metadata as Record<string, unknown>)
          : null,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  });
}

function applyTxQueryFilters(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  query: any,
  filters: AdminTransactionFilters
) {
  const status = filters.status ?? "all";
  const targetType = filters.targetType ?? "all";
  const dateRange = filters.dateRange ?? "all";
  const search = (filters.search ?? "").trim();

  let q = query;
  if (status !== "all") {
    q = q.eq("status", status);
  }
  if (targetType !== "all") {
    q = q.eq("target_type", targetType);
  }

  const cutoff = getTxDateCutoffIso(dateRange);
  if (cutoff) {
    q = q.gte("created_at", cutoff);
  }

  if (search) {
    const safeSearch = search.replace(/[,%()]/g, " ").trim();
    if (safeSearch) {
      q = q.or(
        `reference.ilike.%${safeSearch}%,paystack_reference.ilike.%${safeSearch}%,voter_email.ilike.%${safeSearch}%,voter_phone.ilike.%${safeSearch}%,voter_name.ilike.%${safeSearch}%`
      );
    }
  }
  return q;
}

export async function fetchAdminTransactionsList(
  filters: AdminTransactionFilters = {}
): Promise<AdminTransactionsListResult> {
  await markStalePendingTransactionsAbandoned();
  const admin = createAdminSupabaseClient();
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(200, Math.max(5, filters.pageSize ?? 25));

  const baseQuery = applyTxQueryFilters(
    admin
      .from("vote_transactions")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false }),
    filters
  );

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const [listRes, summaryRes] = await Promise.all([
    baseQuery.range(from, to),
    admin.from("vote_transactions").select("status, quantity, amount_kobo"),
  ]);

  if (listRes.error) {
    throw new Error(listRes.error.message);
  }

  const summary: TransactionsSummaryTotals = {
    successVotes: 0,
    successAmountKobo: 0,
    countsByStatus: {
      all: 0,
      pending: 0,
      success: 0,
      failed: 0,
      abandoned: 0,
      refunded: 0,
    },
  };

  for (const row of summaryRes.data ?? []) {
    summary.countsByStatus.all += 1;
    summary.countsByStatus[row.status] += 1;
    if (row.status === "success") {
      summary.successVotes += row.quantity;
      summary.successAmountKobo += row.amount_kobo;
    }
  }

  const items = await enrichTransactions((listRes.data ?? []) as RawTxRow[]);

  return {
    items,
    totalCount: listRes.count ?? items.length,
    page,
    pageSize,
    summary,
  };
}

export async function fetchAdminTransactionsExportRows(
  filters: AdminTransactionFilters = {}
): Promise<AdminTransactionRecord[]> {
  const admin = createAdminSupabaseClient();
  const query = applyTxQueryFilters(
    admin
      .from("vote_transactions")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(10000),
    filters
  );

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message);
  }
  return enrichTransactions((data ?? []) as RawTxRow[]);
}

export async function fetchAdminTransactionDetail(
  id: string
): Promise<AdminTransactionRecord | null> {
  const admin = createAdminSupabaseClient();
  const { data, error } = await admin
    .from("vote_transactions")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error || !data) return null;
  const [enriched] = await enrichTransactions([data as RawTxRow]);
  return enriched ?? null;
}

export function buildTransactionsCsv(rows: AdminTransactionRecord[]): string {
  const header = [
    "Reference",
    "Date & Time",
    "Voter Name",
    "Voter Email",
    "Voter Phone",
    "Target Type",
    "Target Name",
    "Target Category / Title",
    "Votes",
    "Amount (NGN)",
    "Paystack Reference",
    "Status",
    "Channel",
    "Paid At",
    "Votes Applied At",
  ]
    .map(sanitizeCsvCell)
    .join(",");

  const body = rows.map((row) =>
    [
      row.reference,
      row.createdAt,
      row.voterName,
      row.voterEmail,
      row.voterPhone,
      row.targetType === "contestant" ? "Contestant" : "Award nominee",
      row.targetLabel,
      row.targetSublabel ?? "",
      row.quantity,
      formatKoboNaira(row.amountKobo),
      row.paystackReference ?? "",
      TX_STATUS_LABELS[row.status],
      row.channel ?? "",
      row.paidAt ?? "",
      row.votesAppliedAt ?? "",
    ]
      .map(sanitizeCsvCell)
      .join(",")
  );

  return [header, ...body].join("\r\n");
}
