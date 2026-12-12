"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { VoteTargetType, VoteTransactionStatus } from "@/types/database";
import TransactionDetailDrawer from "@/components/admin/TransactionDetailDrawer";
import { formatAdminDate } from "@/lib/admin/people-shared";
import {
  formatKoboNaira,
  TX_STATUS_BADGE_CLASSES,
  TX_STATUS_LABELS,
  type AdminTransactionsListResult,
  type TxDateRangeFilter,
} from "@/lib/admin/voting-transactions-shared";
import { formatNumber } from "@/lib/format";

const TX_TABS: { key: VoteTransactionStatus | "all"; label: string }[] = [
  { key: "all", label: "All" },
  { key: "success", label: "Success" },
  { key: "pending", label: "Pending" },
  { key: "failed", label: "Failed" },
  { key: "abandoned", label: "Abandoned" },
  { key: "refunded", label: "Refunded" },
];

export default function AdminTransactionsClient({
  initialData,
}: {
  initialData: AdminTransactionsListResult;
}) {
  const [data, setData] = useState<AdminTransactionsListResult>(initialData);
  const [status, setStatus] = useState<VoteTransactionStatus | "all">("all");
  const [targetType, setTargetType] = useState<VoteTargetType | "all">("all");
  const [dateRange, setDateRange] = useState<TxDateRangeFilter>("all");
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeTxId, setActiveTxId] = useState<string | null>(null);

  const isFirstMount = useRef(true);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPage(1);
      setSearchQuery(searchInput.trim());
    }, 280);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const buildQueryString = useCallback(() => {
    const params = new URLSearchParams();
    if (status !== "all") params.set("status", status);
    if (targetType !== "all") params.set("targetType", targetType);
    if (dateRange !== "all") params.set("dateRange", dateRange);
    if (searchQuery) params.set("search", searchQuery);
    params.set("page", String(page));
    params.set("pageSize", String(data.pageSize));
    return params.toString();
  }, [status, targetType, dateRange, searchQuery, page, data.pageSize]);

  const reloadTransactions = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/admin/transactions?${buildQueryString()}`);
      const payload = await res.json();
      if (!res.ok || !payload?.ok) {
        setErrorMsg(payload?.error ?? "Unable to load transactions.");
        return;
      }
      setData({
        items: payload.items,
        totalCount: payload.totalCount,
        page: payload.page,
        pageSize: payload.pageSize,
        summary: payload.summary,
      });
    } catch {
      setErrorMsg("Network error loading transactions.");
    } finally {
      setLoading(false);
    }
  }, [buildQueryString]);

  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }
    reloadTransactions();
  }, [reloadTransactions]);

  const handleReset = () => {
    setStatus("all");
    setTargetType("all");
    setDateRange("all");
    setSearchInput("");
    setSearchQuery("");
    setPage(1);
  };

  const activeTransaction = useMemo(
    () => data.items.find((item) => item.id === activeTxId) ?? null,
    [data.items, activeTxId]
  );

  const totalPages = Math.max(1, Math.ceil(data.totalCount / data.pageSize));
  const exportCsvHref = `/api/admin/transactions/export?${buildQueryString()}`;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[0.75rem] font-bold uppercase tracking-[0.26em] text-gold-deep">
            Paystack Reconciliation
          </p>
          <h1 className="mt-1 text-2xl font-bold text-ink sm:text-3xl">
            Transactions
          </h1>
          <p className="mt-1 text-sm text-muted">
            Only verified success transactions count toward vote totals and
            revenue. Pending and failed rows never apply votes.
          </p>
        </div>

        <a
          href={exportCsvHref}
          className="inline-flex items-center rounded-full border border-black bg-black px-5 py-2.5 text-xs font-bold text-white hover:border-gold hover:bg-gold hover:text-black transition-colors"
        >
          Export CSV
        </a>
      </div>

      {/* Verified Totals Strip (Success rows ONLY) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-gold/50 bg-black p-4 text-white">
          <p className="text-xs font-semibold text-gold-hi">
            Verified Paid Votes
          </p>
          <p className="mt-1 text-2xl font-black text-white tabular-nums">
            {formatNumber(data.summary.successVotes)}
          </p>
          <p className="mt-0.5 text-xs text-muted-d">
            Sum of success rows only
          </p>
        </div>

        <div className="rounded-2xl border border-gold/55 bg-white p-4">
          <p className="text-xs font-semibold text-gold-deep">
            Verified Revenue
          </p>
          <p className="mt-1 text-2xl font-black text-ink tabular-nums">
            {formatKoboNaira(data.summary.successAmountKobo)}
          </p>
          <p className="mt-0.5 text-xs text-muted">
            {formatNumber(data.summary.countsByStatus.success)} successful
            payments
          </p>
        </div>

        <div className="rounded-2xl border border-line bg-white p-4">
          <p className="text-xs font-semibold text-muted">Non-Paid Attempts</p>
          <p className="mt-1 text-2xl font-black text-ink tabular-nums">
            {formatNumber(
              data.summary.countsByStatus.pending +
                data.summary.countsByStatus.failed +
                data.summary.countsByStatus.abandoned
            )}
          </p>
          <p className="mt-0.5 text-xs text-muted">
            {data.summary.countsByStatus.pending} pending ·{" "}
            {data.summary.countsByStatus.failed} failed ·{" "}
            {data.summary.countsByStatus.abandoned} abandoned
          </p>
        </div>
      </div>

      {/* Status Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-line pb-3">
        {TX_TABS.map((tab) => {
          const isActive = status === tab.key;
          const count = data.summary.countsByStatus[tab.key];
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setStatus(tab.key);
                setPage(1);
              }}
              className={`cursor-pointer inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-bold transition-colors ${
                isActive
                  ? "border-gold bg-gold text-black"
                  : "border-line bg-white text-muted hover:border-black hover:text-ink"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[0.7rem] tabular-nums ${
                  isActive ? "bg-black/15 text-black" : "bg-soft text-ink"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-line bg-white p-4 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_auto]">
        <input
          type="search"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search ICON26-VOTE-, Paystack ref, email, phone..."
          aria-label="Search transactions"
          className="w-full rounded-xl border border-line px-3.5 py-2 text-sm text-ink placeholder:text-muted/65 focus:border-black focus:outline-none"
        />

        <select
          value={targetType}
          onChange={(e) => {
            setTargetType(e.target.value as VoteTargetType | "all");
            setPage(1);
          }}
          aria-label="Filter by competition target"
          className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink"
        >
          <option value="all">All targets</option>
          <option value="contestant">Pageant Contestants</option>
          <option value="award_nominee">Award Nominees</option>
        </select>

        <select
          value={dateRange}
          onChange={(e) => {
            setDateRange(e.target.value as TxDateRangeFilter);
            setPage(1);
          }}
          aria-label="Filter by date range"
          className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink"
        >
          <option value="all">All dates</option>
          <option value="today">Today</option>
          <option value="7d">Last 7 days</option>
          <option value="30d">Last 30 days</option>
        </select>

        <button
          type="button"
          onClick={handleReset}
          className="cursor-pointer rounded-xl border border-line px-4 py-2 text-xs font-bold text-muted hover:border-black hover:text-ink"
        >
          Reset
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
          {errorMsg}
        </div>
      )}

      {/* Table */}
      <div className="overflow-hidden rounded-[22px] border border-line bg-white shadow-xs">
        {data.items.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <h2 className="text-lg font-bold text-ink">
              No transactions match your filters
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted">
              {status !== "all" ||
              targetType !== "all" ||
              dateRange !== "all" ||
              searchQuery
                ? "Clear filters or search text to view all recorded transactions."
                : "No Paystack vote payment attempts have been recorded yet."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-[1080px] w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-line bg-soft text-[0.7rem] font-bold uppercase tracking-[0.14em] text-muted">
                  <th className="px-4 py-3.5">Reference</th>
                  <th className="px-3 py-3.5">Date &amp; Time</th>
                  <th className="px-3 py-3.5">Voter</th>
                  <th className="px-3 py-3.5">Phone</th>
                  <th className="px-3 py-3.5">Target</th>
                  <th className="px-3 py-3.5 text-right">Votes</th>
                  <th className="px-3 py-3.5 text-right">Amount</th>
                  <th className="px-3 py-3.5">Paystack Ref</th>
                  <th className="px-3 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Channel</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.items.map((row) => (
                  <tr
                    key={row.id}
                    onClick={() => setActiveTxId(row.id)}
                    className="cursor-pointer transition-colors hover:bg-soft/75"
                  >
                    <td className="px-4 py-3 font-bold text-ink whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span>{row.reference}</span>
                        {row.metadata?.flaggedForReview === true && (
                          <span className="rounded-full border border-gold bg-gold/15 px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-[0.08em] text-ink">
                            Review
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-muted whitespace-nowrap">
                      {formatAdminDate(row.createdAt)}
                    </td>
                    <td className="px-3 py-3">
                      <p className="font-semibold text-ink">{row.voterName}</p>
                      <p className="text-[0.7rem] text-muted">
                        {row.voterEmail}
                      </p>
                    </td>
                    <td className="px-3 py-3 text-ink whitespace-nowrap tabular-nums">
                      {row.voterPhone}
                    </td>
                    <td className="px-3 py-3">
                      <p className="font-semibold text-ink">{row.targetLabel}</p>
                      <p className="text-[0.7rem] text-muted">
                        {row.targetType === "contestant"
                          ? "Contestant"
                          : "Award nominee"}
                        {row.targetSublabel ? ` · ${row.targetSublabel}` : ""}
                      </p>
                    </td>
                    <td className="px-3 py-3 text-right font-bold text-ink tabular-nums">
                      {formatNumber(row.quantity)}
                    </td>
                    <td className="px-3 py-3 text-right font-bold text-ink tabular-nums">
                      {formatKoboNaira(row.amountKobo)}
                    </td>
                    <td className="px-3 py-3 text-muted whitespace-nowrap">
                      {row.paystackReference || "-"}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[0.7rem] font-semibold ${TX_STATUS_BADGE_CLASSES[row.status]}`}
                      >
                        {TX_STATUS_LABELS[row.status]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted whitespace-nowrap">
                      {row.channel || "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
        <p>
          Showing{" "}
          <strong className="text-ink">
            {data.totalCount === 0 ? 0 : (data.page - 1) * data.pageSize + 1}
          </strong>{" "}
          to{" "}
          <strong className="text-ink">
            {Math.min(data.page * data.pageSize, data.totalCount)}
          </strong>{" "}
          of <strong className="text-ink">{data.totalCount}</strong>{" "}
          transactions {loading ? "(refreshing...)" : ""}
        </p>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="cursor-pointer rounded-full border border-line bg-white px-4 py-1.5 font-semibold text-ink hover:border-black disabled:cursor-not-allowed disabled:opacity-45"
          >
            Previous
          </button>
          <span className="px-2 font-semibold text-ink">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages || loading}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="cursor-pointer rounded-full border border-line bg-white px-4 py-1.5 font-semibold text-ink hover:border-black disabled:cursor-not-allowed disabled:opacity-45"
          >
            Next
          </button>
        </div>
      </div>

      {activeTxId && (
        <TransactionDetailDrawer
          key={activeTxId}
          transactionId={activeTxId}
          initialTransaction={activeTransaction}
          onClose={() => setActiveTxId(null)}
        />
      )}
    </div>
  );
}
