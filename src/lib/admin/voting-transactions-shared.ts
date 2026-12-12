import type {
  ContestantCategory,
  VoteTargetType,
  VoteTransactionStatus,
} from "@/types/database";

export type TxDateRangeFilter = "all" | "today" | "7d" | "30d";

export interface AdminVotingSettingsSnapshot {
  votingOpenContestants: boolean;
  votingOpenAwards: boolean;
  pricePerVoteNaira: number;
  showVoteCounts: boolean;
  showLeaders: boolean;
  votingOpensAt: string | null;
  votingClosesAt: string | null;
  updatedAt: string;
}

export interface ContestantRankingRow {
  id: string;
  fullName: string;
  title: string;
  category: ContestantCategory;
  isPublished: boolean;
  isActive: boolean;
  paidVotes: number;
  adjustmentDelta: number;
  votes: number;
  cachedVotes: number;
  verifiedRevenueNaira: number;
  revenueNaira: number;
  inSync: boolean;
}

export interface CategoryLeaderRow {
  categoryId: string;
  categoryName: string;
  isPublished: boolean;
  nomineeCount: number;
  totalVotes: number;
  leaderName: string | null;
  leaderVotes: number;
}

export interface NomineeAdjustmentTargetOption {
  id: string;
  displayName: string;
  categoryName: string;
  votes: number;
}

export interface VoteAdjustmentLedgerRow {
  id: string;
  targetType: VoteTargetType;
  targetName: string;
  quantityDelta: number;
  reason: string;
  adminName: string;
  createdAt: string;
}

export interface VotingAuditLogRow {
  id: string;
  action: string;
  adminName: string;
  createdAt: string;
  details: Record<string, unknown> | null;
}

export interface AdminVotingControlData {
  settings: AdminVotingSettingsSnapshot;
  kpis: {
    votesToday: number;
    revenueTodayNaira: number;
    votesTotal: number;
    revenueTotalNaira: number;
    netAdjustmentsTotal: number;
    mismatchedTargetsCount: number;
  };
  contestantLeaderboard: ContestantRankingRow[];
  categoryLeaderboard: CategoryLeaderRow[];
  nomineeTargets: NomineeAdjustmentTargetOption[];
  recentAdjustments: VoteAdjustmentLedgerRow[];
  recentAudit: VotingAuditLogRow[];
}

export interface AdminTransactionRecord {
  id: string;
  reference: string;
  paystackReference: string | null;
  voterName: string;
  voterEmail: string;
  voterPhone: string;
  targetType: VoteTargetType;
  contestantId: string | null;
  nomineeId: string | null;
  targetLabel: string;
  targetSublabel: string | null;
  quantity: number;
  unitPriceKobo: number;
  amountKobo: number;
  status: VoteTransactionStatus;
  paystackStatus: string | null;
  channel: string | null;
  paidAt: string | null;
  webhookReceivedAt: string | null;
  votesAppliedAt: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

export interface TransactionsSummaryTotals {
  successVotes: number;
  successAmountKobo: number;
  countsByStatus: {
    all: number;
    pending: number;
    success: number;
    failed: number;
    abandoned: number;
    refunded: number;
  };
}

export interface AdminTransactionsListResult {
  items: AdminTransactionRecord[];
  totalCount: number;
  page: number;
  pageSize: number;
  summary: TransactionsSummaryTotals;
}

export const TX_STATUS_LABELS: Record<VoteTransactionStatus, string> = {
  pending: "Pending",
  success: "Success",
  failed: "Failed",
  abandoned: "Abandoned",
  refunded: "Refunded",
};

export const TX_STATUS_BADGE_CLASSES: Record<VoteTransactionStatus, string> = {
  pending: "border-amber-200 bg-amber-50 text-amber-900",
  success: "border-emerald-200 bg-emerald-50 text-emerald-900",
  failed: "border-rose-200 bg-rose-50 text-rose-900",
  abandoned: "border-line bg-soft text-muted",
  refunded: "border-sky-200 bg-sky-50 text-sky-900",
};

export function formatKoboNaira(amountKobo: number): string {
  const naira = Math.round(amountKobo / 100);
  return `\u20A6${naira.toLocaleString("en-NG")}`;
}

export function isoToDatetimeLocalValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}
