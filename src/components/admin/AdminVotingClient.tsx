"use client";

import { useState } from "react";
import type { VoteTargetType } from "@/types/database";
import { useAdminSession } from "@/components/admin/AdminSessionContext";
import { canAdjustVotes, canManageSettings } from "@/lib/admin-permissions";
import { CONTESTANT_CATEGORY_LABELS } from "@/lib/admin/contestants-shared";
import { formatAdminDate } from "@/lib/admin/people-shared";
import {
  isoToDatetimeLocalValue,
  type AdminVotingControlData,
} from "@/lib/admin/voting-transactions-shared";
import { formatNaira, formatNumber } from "@/lib/format";

export default function AdminVotingClient({
  initialData,
}: {
  initialData: AdminVotingControlData;
}) {
  const session = useAdminSession();
  const isSuperAdmin = canManageSettings(session.role);
  const canAdjust = canAdjustVotes(session.role);

  const [data, setData] = useState<AdminVotingControlData>(initialData);
  const [priceInput, setPriceInput] = useState(
    String(initialData.settings.pricePerVoteNaira)
  );
  const [showVoteCounts, setShowVoteCounts] = useState(
    initialData.settings.showVoteCounts
  );
  const [showLeaders, setShowLeaders] = useState(
    initialData.settings.showLeaders
  );
  const [opensAt, setOpensAt] = useState(
    isoToDatetimeLocalValue(initialData.settings.votingOpensAt)
  );
  const [closesAt, setClosesAt] = useState(
    isoToDatetimeLocalValue(initialData.settings.votingClosesAt)
  );

  const [pendingCloseTarget, setPendingCloseTarget] = useState<
    "contestants" | "awards" | null
  >(null);
  const [savingSwitch, setSavingSwitch] = useState(false);
  const [savingForm, setSavingForm] = useState(false);
  const [reconciling, setReconciling] = useState(false);
  const [showAdjustModal, setShowAdjustModal] = useState(false);
  const [adjTargetType, setAdjTargetType] =
    useState<VoteTargetType>("contestant");
  const [adjTargetId, setAdjTargetId] = useState<string>(
    initialData.contestantLeaderboard[0]?.id ?? ""
  );
  const [adjDeltaInput, setAdjDeltaInput] = useState<string>("1");
  const [adjReason, setAdjReason] = useState<string>("");
  const [savingAdjustment, setSavingAdjustment] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const applyServerSnapshot = (next: AdminVotingControlData) => {
    setData(next);
    setPriceInput(String(next.settings.pricePerVoteNaira));
    setShowVoteCounts(next.settings.showVoteCounts);
    setShowLeaders(next.settings.showLeaders);
    setOpensAt(isoToDatetimeLocalValue(next.settings.votingOpensAt));
    setClosesAt(isoToDatetimeLocalValue(next.settings.votingClosesAt));
  };

  const patchSettings = async (payloadBody: Record<string, unknown>) => {
    const res = await fetch("/api/admin/voting", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payloadBody),
    });
    const json = await res.json();
    if (!res.ok || !json?.ok) {
      throw new Error(json?.error ?? "Unable to update voting settings.");
    }
    applyServerSnapshot({
      settings: json.settings,
      kpis: json.kpis,
      contestantLeaderboard: json.contestantLeaderboard,
      categoryLeaderboard: json.categoryLeaderboard,
      nomineeTargets: json.nomineeTargets,
      recentAdjustments: json.recentAdjustments,
      recentAudit: json.recentAudit,
    });
  };

  const openAdjustModal = () => {
    const defaultType: VoteTargetType =
      data.contestantLeaderboard.length > 0 ? "contestant" : "award_nominee";
    setAdjTargetType(defaultType);
    setAdjTargetId(
      defaultType === "contestant"
        ? (data.contestantLeaderboard[0]?.id ?? "")
        : (data.nomineeTargets[0]?.id ?? "")
    );
    setAdjDeltaInput("1");
    setAdjReason("");
    setShowAdjustModal(true);
  };

  const handleSaveAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canAdjust || savingAdjustment) return;
    setSavingAdjustment(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/admin/vote-adjustments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType: adjTargetType,
          targetId: adjTargetId,
          quantityDelta: Number(adjDeltaInput),
          reason: adjReason.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error ?? "Unable to save manual vote adjustment.");
      }

      applyServerSnapshot({
        settings: json.settings,
        kpis: json.kpis,
        contestantLeaderboard: json.contestantLeaderboard,
        categoryLeaderboard: json.categoryLeaderboard,
        nomineeTargets: json.nomineeTargets,
        recentAdjustments: json.recentAdjustments,
        recentAudit: json.recentAudit,
      });
      setShowAdjustModal(false);
      setFeedback({
        type: "success",
        text: "Manual vote adjustment recorded and cached leaderboard updated.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Failed to save vote adjustment.",
      });
    } finally {
      setSavingAdjustment(false);
    }
  };

  const handleReconcile = async () => {
    if (!canAdjust || reconciling) return;
    setReconciling(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/admin/voting/reconcile", {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error ?? "Unable to reconcile cached vote totals.");
      }

      applyServerSnapshot({
        settings: json.settings,
        kpis: json.kpis,
        contestantLeaderboard: json.contestantLeaderboard,
        categoryLeaderboard: json.categoryLeaderboard,
        nomineeTargets: json.nomineeTargets,
        recentAdjustments: json.recentAdjustments,
        recentAudit: json.recentAudit,
      });

      const fixed =
        (json.reconcileResult?.updatedContestants ?? 0) +
        (json.reconcileResult?.updatedNominees ?? 0);
      setFeedback({
        type: "success",
        text:
          fixed > 0
            ? `Reconciled cached vote totals for ${fixed} record${fixed === 1 ? "" : "s"}.`
            : "Verified: all cached vote totals already match the transaction and adjustment ledger.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Reconciliation failed.",
      });
    } finally {
      setReconciling(false);
    }
  };

  const handleToggleCompetition = async (
    target: "contestants" | "awards",
    nextOpen: boolean
  ) => {
    if (!isSuperAdmin || savingSwitch) return;
    if (!nextOpen) {
      setPendingCloseTarget(target);
      return;
    }

    setSavingSwitch(true);
    setFeedback(null);
    try {
      await patchSettings(
        target === "contestants"
          ? { votingOpenContestants: true }
          : { votingOpenAwards: true }
      );
      setFeedback({
        type: "success",
        text:
          target === "contestants"
            ? "Contestant voting is now OPEN publicly."
            : "Icon Awards voting is now OPEN publicly.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to open voting.",
      });
    } finally {
      setSavingSwitch(false);
    }
  };

  const handleConfirmClose = async () => {
    if (!isSuperAdmin || !pendingCloseTarget || savingSwitch) return;
    const target = pendingCloseTarget;
    setSavingSwitch(true);
    setFeedback(null);

    try {
      await patchSettings(
        target === "contestants"
          ? { votingOpenContestants: false }
          : { votingOpenAwards: false }
      );
      setPendingCloseTarget(null);
      setFeedback({
        type: "success",
        text:
          target === "contestants"
            ? "Contestant voting closed. Public section is blurred again."
            : "Award nominee voting closed.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to close voting.",
      });
    } finally {
      setSavingSwitch(false);
    }
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin || savingForm) return;
    setSavingForm(true);
    setFeedback(null);

    try {
      await patchSettings({
        pricePerVoteNaira: Number(priceInput),
        showVoteCounts,
        showLeaders,
        votingOpensAt: opensAt ? new Date(opensAt).toISOString() : null,
        votingClosesAt: closesAt ? new Date(closesAt).toISOString() : null,
      });
      setFeedback({
        type: "success",
        text: "Voting price, schedule, and display settings saved.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Unable to save settings.",
      });
    } finally {
      setSavingForm(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[0.75rem] font-bold uppercase tracking-[0.26em] text-gold-deep">
            Competitions &amp; Live Counts
          </p>
          <h1 className="mt-1 text-2xl font-bold text-ink sm:text-3xl">
            Voting Control
          </h1>
          <p className="mt-1 text-sm text-muted">
            Control contestant voting and Icon Awards voting independently, set
            the Naira price per vote, and monitor leaderboards.
          </p>
        </div>

        {canAdjust ? (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleReconcile}
              disabled={reconciling}
              className="cursor-pointer rounded-full border border-line bg-white px-4 py-2 text-xs font-bold text-ink hover:border-black disabled:opacity-60"
            >
              {reconciling ? "Syncing..." : "Reconcile Totals"}
            </button>
            <button
              type="button"
              onClick={openAdjustModal}
              disabled={
                data.contestantLeaderboard.length === 0 &&
                data.nomineeTargets.length === 0
              }
              className="btn-gold cursor-pointer rounded-full px-4 py-2 text-xs font-bold text-black disabled:opacity-50"
            >
              + Manual Vote Adjustment
            </button>
          </div>
        ) : (
          <span className="rounded-full border border-line bg-white px-4 py-1.5 text-xs font-semibold text-muted">
            Read-only view (Super admin controls switches, adjustments &amp; pricing)
          </span>
        )}
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-900"
              : "border-gold/60 bg-black text-gold-hi"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Live Numbers KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-line bg-white p-4">
          <p className="text-xs font-semibold text-muted">Votes Today</p>
          <p className="mt-1 text-2xl font-black text-ink tabular-nums">
            {formatNumber(data.kpis.votesToday)}
          </p>
          <p className="mt-0.5 text-xs text-muted">Verified payments today</p>
        </div>

        <div className="rounded-2xl border border-line bg-white p-4">
          <p className="text-xs font-semibold text-muted">Revenue Today</p>
          <p className="mt-1 text-2xl font-black text-ink tabular-nums">
            {formatNaira(data.kpis.revenueTodayNaira)}
          </p>
          <p className="mt-0.5 text-xs text-muted">Success transactions only</p>
        </div>

        <div className="rounded-2xl border border-line bg-white p-4">
          <p className="text-xs font-semibold text-muted">Total Votes</p>
          <p className="mt-1 text-2xl font-black text-ink tabular-nums">
            {formatNumber(data.kpis.votesTotal)}
          </p>
          <p className="mt-0.5 text-xs text-muted">Cumulative paid votes</p>
        </div>

        <div className="rounded-2xl border border-line bg-white p-4">
          <p className="text-xs font-semibold text-muted">Total Revenue</p>
          <p className="mt-1 text-2xl font-black text-ink tabular-nums">
            {formatNaira(data.kpis.revenueTotalNaira)}
          </p>
          <p className="mt-0.5 text-xs text-muted">
            Current price: {formatNaira(data.settings.pricePerVoteNaira)}/vote
          </p>
        </div>
      </div>

      {/* Dual Competition Switches */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div
          className={`rounded-2xl border p-5 ${
            data.settings.votingOpenContestants
              ? "border-gold bg-black text-white"
              : "border-line bg-white text-ink"
          }`}
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <p
                className={`text-xs font-bold uppercase tracking-[0.16em] ${
                  data.settings.votingOpenContestants
                    ? "text-gold"
                    : "text-gold-deep"
                }`}
              >
                Competition 1
              </p>
              <h2
                className={`mt-1 text-lg font-bold ${
                  data.settings.votingOpenContestants
                    ? "text-white"
                    : "text-ink"
                }`}
              >
                Pageant Contestants Voting
              </h2>
              <p
                className={`mt-1 text-xs ${
                  data.settings.votingOpenContestants
                    ? "text-muted-d"
                    : "text-muted"
                }`}
              >
                {data.settings.votingOpenContestants
                  ? "OPEN: Public contestants grid and Vote Panel are live."
                  : "CLOSED: Contestants & Vote Panel show the blurred coming-soon cover."}
              </p>
            </div>

            {isSuperAdmin ? (
              <button
                type="button"
                disabled={savingSwitch}
                onClick={() =>
                  handleToggleCompetition(
                    "contestants",
                    !data.settings.votingOpenContestants
                  )
                }
                className={`cursor-pointer shrink-0 rounded-full px-5 py-2 text-xs font-bold transition-colors disabled:opacity-60 ${
                  data.settings.votingOpenContestants
                    ? "border border-white/30 bg-white text-black hover:bg-gold"
                    : "bg-gold text-black hover:bg-gold-hi"
                }`}
              >
                {data.settings.votingOpenContestants
                  ? "Close voting"
                  : "Open voting"}
              </button>
            ) : (
              <span className="rounded-full border border-line bg-soft px-3 py-1 text-xs font-bold text-ink">
                {data.settings.votingOpenContestants ? "OPEN" : "CLOSED"}
              </span>
            )}
          </div>
        </div>

        <div
          className={`rounded-2xl border p-5 ${
            data.settings.votingOpenAwards
              ? "border-gold bg-black text-white"
              : "border-line bg-white text-ink"
          }`}
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <p
                className={`text-xs font-bold uppercase tracking-[0.16em] ${
                  data.settings.votingOpenAwards ? "text-gold" : "text-gold-deep"
                }`}
              >
                Competition 2
              </p>
              <h2
                className={`mt-1 text-lg font-bold ${
                  data.settings.votingOpenAwards ? "text-white" : "text-ink"
                }`}
              >
                Icon Awards Nominees Voting
              </h2>
              <p
                className={`mt-1 text-xs ${
                  data.settings.votingOpenAwards ? "text-muted-d" : "text-muted"
                }`}
              >
                {data.settings.votingOpenAwards
                  ? "OPEN: Award nominee voting is enabled."
                  : "CLOSED: Nominees display according to category/global publish only."}
              </p>
            </div>

            {isSuperAdmin ? (
              <button
                type="button"
                disabled={savingSwitch}
                onClick={() =>
                  handleToggleCompetition(
                    "awards",
                    !data.settings.votingOpenAwards
                  )
                }
                className={`cursor-pointer shrink-0 rounded-full px-5 py-2 text-xs font-bold transition-colors disabled:opacity-60 ${
                  data.settings.votingOpenAwards
                    ? "border border-white/30 bg-white text-black hover:bg-gold"
                    : "bg-gold text-black hover:bg-gold-hi"
                }`}
              >
                {data.settings.votingOpenAwards ? "Close voting" : "Open voting"}
              </button>
            ) : (
              <span className="rounded-full border border-line bg-soft px-3 py-1 text-xs font-bold text-ink">
                {data.settings.votingOpenAwards ? "OPEN" : "CLOSED"}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Price, Schedule, and Public Display Settings */}
      <form
        onSubmit={handleSaveForm}
        className="rounded-2xl border border-line bg-white p-5 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-ink">
              Price, Schedule &amp; Public Display
            </h2>
            <p className="text-xs text-muted">
              Changes reflect immediately on the homepage Stats row and Vote
              Panel.
            </p>
          </div>
          {isSuperAdmin && (
            <button
              type="submit"
              disabled={savingForm}
              className="cursor-pointer rounded-full bg-black px-6 py-2 text-xs font-bold text-white hover:bg-gold hover:text-black transition-colors disabled:opacity-60"
            >
              {savingForm ? "Saving..." : "Save settings"}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="voting-price-input"
              className="mb-1 block text-xs font-semibold text-muted"
            >
              Price per vote (NGN) *
            </label>
            <input
              id="voting-price-input"
              type="number"
              min={50}
              max={1000000}
              step={1}
              required
              disabled={!isSuperAdmin}
              value={priceInput}
              onChange={(e) => setPriceInput(e.target.value)}
              className="w-full rounded-xl border border-line px-3.5 py-2 text-sm font-bold text-ink disabled:bg-soft"
            />
          </div>

          <div>
            <label
              htmlFor="voting-opens-at"
              className="mb-1 block text-xs font-semibold text-muted"
            >
              Scheduled open (optional)
            </label>
            <input
              id="voting-opens-at"
              type="datetime-local"
              disabled={!isSuperAdmin}
              value={opensAt}
              onChange={(e) => setOpensAt(e.target.value)}
              className="w-full rounded-xl border border-line px-3.5 py-2 text-sm disabled:bg-soft"
            />
          </div>

          <div>
            <label
              htmlFor="voting-closes-at"
              className="mb-1 block text-xs font-semibold text-muted"
            >
              Scheduled close (optional)
            </label>
            <input
              id="voting-closes-at"
              type="datetime-local"
              disabled={!isSuperAdmin}
              value={closesAt}
              onChange={(e) => setClosesAt(e.target.value)}
              className="w-full rounded-xl border border-line px-3.5 py-2 text-sm disabled:bg-soft"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex items-start gap-2.5 rounded-xl border border-line bg-soft p-3.5 text-xs text-ink">
            <input
              type="checkbox"
              disabled={!isSuperAdmin}
              checked={showVoteCounts}
              onChange={(e) => setShowVoteCounts(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              <strong>Show vote counts publicly:</strong> display live vote
              totals on contestant and nominee cards while voting is open.
            </span>
          </label>

          <label className="flex items-start gap-2.5 rounded-xl border border-line bg-soft p-3.5 text-xs text-ink">
            <input
              type="checkbox"
              disabled={!isSuperAdmin}
              checked={showLeaders}
              onChange={(e) => setShowLeaders(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              <strong>Show leaders publicly:</strong> highlight the leading
              contestant or award nominee while voting is open.
            </span>
          </label>
        </div>
      </form>

      {/* Leaderboards */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Contestants Ranking */}
        <div className="overflow-hidden rounded-[22px] border border-line bg-white shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4">
            <div>
              <h2 className="text-base font-bold text-ink">
                Contestants Ranking
              </h2>
              <p className="text-xs text-muted">
                Authoritative ledger votes (paid + adjustments) descending.
              </p>
            </div>
            <span className="rounded-full border border-gold/45 bg-soft px-3 py-1 text-[0.7rem] font-semibold text-ink">
              {data.kpis.mismatchedTargetsCount === 0
                ? "Cache synced"
                : `${data.kpis.mismatchedTargetsCount} cache diff`}
            </span>
          </div>

          {data.contestantLeaderboard.length === 0 ? (
            <div className="p-6 text-center text-xs text-muted">
              No contestants promoted yet. Promote finalists from Contestants.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-line bg-soft text-[0.68rem] font-bold uppercase tracking-[0.14em] text-muted">
                    <th className="px-4 py-3">#</th>
                    <th className="px-3 py-3">Contestant</th>
                    <th className="px-3 py-3">Category</th>
                    <th className="px-3 py-3 text-right">Votes</th>
                    <th className="px-4 py-3 text-right">Paid Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.contestantLeaderboard.map((row, idx) => (
                    <tr key={row.id} className="hover:bg-soft/60">
                      <td className="px-4 py-2.5 font-bold text-ink tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="font-bold text-ink">{row.fullName}</p>
                        <p className="text-[0.7rem] text-muted">{row.title}</p>
                      </td>
                      <td className="px-3 py-2.5 text-muted whitespace-nowrap">
                        {CONTESTANT_CATEGORY_LABELS[row.category]}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">
                        <p className="font-bold text-ink">
                          {formatNumber(row.votes)}
                        </p>
                        {row.adjustmentDelta !== 0 && (
                          <p className="text-[0.68rem] text-gold-deep font-semibold">
                            {formatNumber(row.paidVotes)} paid{" "}
                            {row.adjustmentDelta > 0 ? "+" : ""}
                            {row.adjustmentDelta} adj
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right text-ink tabular-nums">
                        {formatNaira(row.verifiedRevenueNaira)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Award Categories Ranking */}
        <div className="overflow-hidden rounded-[22px] border border-line bg-white shadow-xs">
          <div className="border-b border-line px-5 py-4">
            <h2 className="text-base font-bold text-ink">
              Award Categories Leaders
            </h2>
            <p className="text-xs text-muted">
              Leading nominee and total votes per category.
            </p>
          </div>

          {data.categoryLeaderboard.length === 0 ? (
            <div className="p-6 text-center text-xs text-muted">
              No active award categories yet. Add categories in Award Categories.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-line bg-soft text-[0.68rem] font-bold uppercase tracking-[0.14em] text-muted">
                    <th className="px-4 py-3">Category</th>
                    <th className="px-3 py-3">Leading Nominee</th>
                    <th className="px-3 py-3 text-right">Leader Votes</th>
                    <th className="px-4 py-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.categoryLeaderboard.map((row) => (
                    <tr key={row.categoryId} className="hover:bg-soft/60">
                      <td className="px-4 py-2.5">
                        <p className="font-bold text-ink">{row.categoryName}</p>
                        <p className="text-[0.7rem] text-muted">
                          {row.nomineeCount} nominees
                        </p>
                      </td>
                      <td className="px-3 py-2.5">
                        {row.leaderName ? (
                          <span className="rounded-full border border-gold/50 bg-gold/15 px-2.5 py-0.5 text-[0.7rem] font-bold text-ink">
                            {row.leaderName}
                          </span>
                        ) : (
                          <span className="text-muted">No nominees</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right font-bold text-ink tabular-nums">
                        {formatNumber(row.leaderVotes)}
                      </td>
                      <td className="px-4 py-2.5 text-right text-ink tabular-nums">
                        {formatNumber(row.totalVotes)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Manual Vote Adjustments Ledger */}
      <div className="overflow-hidden rounded-[22px] border border-line bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-ink">
              Manual Vote Adjustments Ledger
            </h2>
            <p className="text-xs text-muted">
              Immutable super admin adjustments (not Paystack payments). Net
              total: {data.kpis.netAdjustmentsTotal > 0 ? "+" : ""}
              {formatNumber(data.kpis.netAdjustmentsTotal)} votes.
            </p>
          </div>
          {canAdjust && (
            <button
              type="button"
              onClick={openAdjustModal}
              disabled={
                data.contestantLeaderboard.length === 0 &&
                data.nomineeTargets.length === 0
              }
              className="cursor-pointer rounded-full border border-black bg-black px-4 py-1.5 text-xs font-bold text-white hover:bg-panel2 disabled:opacity-50"
            >
              Add Adjustment
            </button>
          )}
        </div>

        {data.recentAdjustments.length === 0 ? (
          <div className="p-6 text-center text-xs text-muted">
            No manual vote adjustments have been recorded.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-line bg-soft text-[0.68rem] font-bold uppercase tracking-[0.14em] text-muted">
                  <th className="px-4 py-3">Date</th>
                  <th className="px-3 py-3">Target</th>
                  <th className="px-3 py-3">Delta</th>
                  <th className="px-3 py-3">Reason</th>
                  <th className="px-4 py-3">Recorded By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.recentAdjustments.map((adj) => (
                  <tr key={adj.id} className="hover:bg-soft/60">
                    <td className="px-4 py-2.5 text-muted whitespace-nowrap">
                      {formatAdminDate(adj.createdAt)}
                    </td>
                    <td className="px-3 py-2.5">
                      <p className="font-bold text-ink">{adj.targetName}</p>
                      <p className="text-[0.7rem] text-muted">
                        {adj.targetType === "contestant"
                          ? "Contestant"
                          : "Award nominee"}
                      </p>
                    </td>
                    <td className="px-3 py-2.5 font-bold text-ink tabular-nums">
                      <span
                        className={`inline-block rounded-full border px-2.5 py-0.5 text-[0.7rem] ${
                          adj.quantityDelta > 0
                            ? "border-gold/60 bg-gold/15 text-ink"
                            : "border-rose-200 bg-rose-50 text-rose-900"
                        }`}
                      >
                        {adj.quantityDelta > 0 ? "+" : ""}
                        {formatNumber(adj.quantityDelta)}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-ink max-w-[320px]">
                      {adj.reason}
                    </td>
                    <td className="px-4 py-2.5 text-muted whitespace-nowrap">
                      {adj.adminName}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Voting Control Audit History */}
      <div className="rounded-2xl border border-line bg-white p-5">
        <h2 className="text-sm font-bold text-ink">
          Recent Switch &amp; Price History
        </h2>
        {data.recentAudit.length === 0 ? (
          <p className="mt-2 text-xs text-muted">
            No voting control actions logged yet.
          </p>
        ) : (
          <ul className="mt-3 space-y-1.5 text-xs text-muted">
            {data.recentAudit.map((entry) => (
              <li key={entry.id}>
                <strong className="font-semibold text-ink">
                  {entry.action}
                </strong>{" "}
                by {entry.adminName} on {formatAdminDate(entry.createdAt)}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Manual Vote Adjustment Dialog */}
      {showAdjustModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Manual vote adjustment"
        >
          <div
            className="absolute inset-0"
            onClick={() => !savingAdjustment && setShowAdjustModal(false)}
            aria-hidden="true"
          />
          <form
            onSubmit={handleSaveAdjustment}
            className="relative z-10 w-full max-w-[480px] rounded-[24px] bg-white p-6 space-y-4 shadow-2xl"
          >
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold-deep">
              Super Admin Ledger Action
            </p>
            <h2 className="text-xl font-bold text-ink">
              Manual Vote Adjustment
            </h2>
            <p className="text-xs text-muted leading-relaxed">
              Records a non-payment vote adjustment row with your admin name and
              reason, updates cached totals immediately, and logs to the audit
              trail.
            </p>

            <div>
              <label
                htmlFor="adj-type"
                className="block text-xs font-semibold text-ink mb-1"
              >
                Competition Target Type
              </label>
              <select
                id="adj-type"
                value={adjTargetType}
                onChange={(e) => {
                  const nextType = e.target.value as VoteTargetType;
                  setAdjTargetType(nextType);
                  setAdjTargetId(
                    nextType === "contestant"
                      ? (data.contestantLeaderboard[0]?.id ?? "")
                      : (data.nomineeTargets[0]?.id ?? "")
                  );
                }}
                className="w-full rounded-xl border border-line bg-soft px-3.5 py-2.5 text-sm text-ink"
              >
                <option value="contestant">Pageant Contestant</option>
                <option value="award_nominee">Award Nominee</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="adj-target"
                className="block text-xs font-semibold text-ink mb-1"
              >
                {adjTargetType === "contestant" ? "Contestant" : "Award Nominee"}
              </label>
              <select
                id="adj-target"
                value={adjTargetId}
                onChange={(e) => setAdjTargetId(e.target.value)}
                required
                className="w-full rounded-xl border border-line bg-soft px-3.5 py-2.5 text-sm text-ink"
              >
                {adjTargetType === "contestant"
                  ? data.contestantLeaderboard.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.fullName} ({c.title}) - {formatNumber(c.votes)} votes
                      </option>
                    ))
                  : data.nomineeTargets.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.displayName} ({n.categoryName}) -{" "}
                        {formatNumber(n.votes)} votes
                      </option>
                    ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="adj-delta"
                className="block text-xs font-semibold text-ink mb-1"
              >
                Vote Delta (positive to add, negative to deduct for refunds)
              </label>
              <input
                id="adj-delta"
                type="number"
                required
                value={adjDeltaInput}
                onChange={(e) => setAdjDeltaInput(e.target.value)}
                placeholder="e.g. -5 or 10"
                className="w-full rounded-xl border border-line bg-soft px-3.5 py-2.5 text-sm text-ink tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="adj-reason"
                className="block text-xs font-semibold text-ink mb-1"
              >
                Required Reason
              </label>
              <textarea
                id="adj-reason"
                rows={3}
                required
                minLength={3}
                value={adjReason}
                onChange={(e) => setAdjReason(e.target.value)}
                placeholder="Explain why this vote adjustment is being recorded (e.g. Paystack refund ref, verified bank settlement)"
                className="w-full rounded-xl border border-line bg-soft px-3.5 py-2 text-sm text-ink"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={savingAdjustment}
                onClick={() => setShowAdjustModal(false)}
                className="cursor-pointer rounded-full border border-line px-5 py-2 text-xs font-semibold text-ink"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingAdjustment || !adjTargetId}
                className="btn-gold cursor-pointer rounded-full px-5 py-2 text-xs font-bold text-black disabled:opacity-60"
              >
                {savingAdjustment ? "Recording..." : "Record adjustment"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Close Voting Confirmation Dialog */}
      {pendingCloseTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm close voting"
        >
          <div
            className="absolute inset-0"
            onClick={() => !savingSwitch && setPendingCloseTarget(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-[440px] rounded-[24px] bg-white p-6 space-y-4 shadow-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-rose-700">
              Confirm Close Action
            </p>
            <h2 className="text-xl font-bold text-ink">
              Close{" "}
              {pendingCloseTarget === "contestants"
                ? "Pageant Contestants"
                : "Icon Awards"}{" "}
              voting?
            </h2>
            <p className="text-sm text-muted leading-relaxed">
              Public visitors will immediately see the blurred coming-soon
              overlay instead of live voting. This action records your admin
              name and timestamp, and only a super admin can reopen voting.
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={savingSwitch}
                onClick={() => setPendingCloseTarget(null)}
                className="cursor-pointer rounded-full border border-line px-5 py-2 text-xs font-semibold text-ink"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingSwitch}
                onClick={handleConfirmClose}
                className="cursor-pointer rounded-full bg-rose-700 px-5 py-2 text-xs font-bold text-white hover:bg-rose-800 disabled:opacity-60"
              >
                {savingSwitch ? "Closing..." : "Confirm close voting"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
