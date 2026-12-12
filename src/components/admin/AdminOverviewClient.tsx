"use client";

import Link from "next/link";
import { useAdminSession } from "@/components/admin/AdminSessionContext";
import {
  ADMIN_ROLE_LABELS,
  canEditContent,
  canExportCsv,
  canManageSettings,
} from "@/lib/admin-permissions";
import { CONTESTANT_CATEGORY_LABELS } from "@/lib/admin/contestants-shared";
import type { AdminOverviewData } from "@/lib/admin/overview";
import { formatNaira, formatNumber } from "@/lib/format";

export default function AdminOverviewClient({
  initialData,
}: {
  initialData: AdminOverviewData;
}) {
  const session = useAdminSession();
  const showEditActions = canEditContent(session.role);
  const showSettingsAction = canManageSettings(session.role);
  const showExportAction = canExportCsv(session.role);
  const { kpis, topContestants, categoryLeaders, alerts } = initialData;

  const anyVotingOpen = kpis.votingOpenContestants || kpis.votingOpenAwards;
  const votingStatusLabel =
    kpis.votingOpenContestants && kpis.votingOpenAwards
      ? "Both Open"
      : kpis.votingOpenContestants
        ? "Contestants Open"
        : kpis.votingOpenAwards
          ? "Awards Open"
          : "Closed";

  const alertItems: { label: string; href: string }[] = [];
  if (alerts.contestantsMissingPhoto > 0) {
    alertItems.push({
      label: `${alerts.contestantsMissingPhoto} promoted contestant${
        alerts.contestantsMissingPhoto === 1 ? "" : "s"
      } missing a published photo`,
      href: "/admin/contestants",
    });
  }
  if (alerts.nomineesMissingPhoto > 0) {
    alertItems.push({
      label: `${alerts.nomineesMissingPhoto} award nominee${
        alerts.nomineesMissingPhoto === 1 ? "" : "s"
      } missing a photo`,
      href: "/admin/nominees",
    });
  }
  if (alerts.emptyCategories > 0) {
    alertItems.push({
      label: `${alerts.emptyCategories} award categor${
        alerts.emptyCategories === 1 ? "y has" : "ies have"
      } no nominees yet`,
      href: "/admin/categories",
    });
  }
  if (alerts.staleNewRegistrations > 0) {
    alertItems.push({
      label: `${alerts.staleNewRegistrations} new registration${
        alerts.staleNewRegistrations === 1 ? "" : "s"
      } unreviewed for over 3 days`,
      href: "/admin/registrations",
    });
  }

  return (
    <div className="mx-auto max-w-[1200px] space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[0.76rem] font-bold uppercase tracking-[0.26em] text-gold-deep">
            Admin Console · {ADMIN_ROLE_LABELS[session.role]}
          </p>
          <h1 className="font-display mt-1.5 text-[clamp(2rem,3.6vw,2.75rem)] leading-[1.1] text-ink">
            Overview
          </h1>
          <p className="mt-1.5 text-[0.98rem] text-muted">
            Welcome back, {session.displayName}. Registrations, contestants,
            awards, and live voting standings are tracked here.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {showExportAction && (
            <Link
              href="/admin/registrations"
              className="inline-flex items-center justify-center rounded-full border border-line bg-white px-5 py-2.5 text-sm font-semibold text-ink hover:border-black transition-colors"
            >
              View Registrations
            </Link>
          )}
          {showEditActions && (
            <Link
              href="/admin/contestants"
              className="btn-gold inline-flex items-center justify-center rounded-full px-5 py-2.5 text-sm font-bold text-black transition-transform hover:scale-[1.01]"
            >
              Manage Contestants
            </Link>
          )}
          {showSettingsAction && (
            <Link
              href="/admin/voting"
              className="inline-flex items-center justify-center rounded-full border border-black bg-black px-5 py-2.5 text-sm font-semibold text-white hover:bg-panel2 transition-colors"
            >
              Voting Control
            </Link>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Link
          href="/admin/registrations"
          className="rounded-[20px] border border-line bg-white p-5 transition-colors hover:border-gold"
        >
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-muted">
            Registrations
          </p>
          <p className="mt-3 font-sans text-3xl font-black tracking-[-0.02em] text-ink tabular-nums">
            {formatNumber(kpis.totalRegistrations)}
          </p>
          <p className="mt-1.5 font-sans text-xs text-muted">
            {formatNumber(kpis.registrationsToday)} today ·{" "}
            {formatNumber(kpis.registrationsThisWeek)} this week
          </p>
        </Link>

        <Link
          href="/admin/contestants"
          className="rounded-[20px] border border-line bg-white p-5 transition-colors hover:border-gold"
        >
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-muted">
            Contestants
          </p>
          <p className="mt-3 font-sans text-3xl font-black tracking-[-0.02em] text-ink tabular-nums">
            {formatNumber(kpis.publishedContestants)}
          </p>
          <p className="mt-1.5 font-sans text-xs text-muted">
            {formatNumber(kpis.publishedMrCount)} Mr ·{" "}
            {formatNumber(kpis.publishedMissCount)} Miss published
          </p>
        </Link>

        <Link
          href="/admin/nominees"
          className="rounded-[20px] border border-line bg-white p-5 transition-colors hover:border-gold"
        >
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-muted">
            Award Categories
          </p>
          <p className="mt-3 font-sans text-3xl font-black tracking-[-0.02em] text-ink tabular-nums">
            {formatNumber(kpis.totalCategories)}
          </p>
          <p className="mt-1.5 font-sans text-xs text-muted">
            {formatNumber(kpis.publishedNominees)} published nominees
          </p>
        </Link>

        <Link
          href="/admin/voting"
          className={`rounded-[20px] border p-5 transition-colors ${
            anyVotingOpen
              ? "border-gold/60 bg-black text-white"
              : "border-line bg-white text-ink hover:border-gold"
          }`}
        >
          <p
            className={`text-xs font-bold uppercase tracking-[0.18em] ${
              anyVotingOpen ? "text-gold-hi" : "text-muted"
            }`}
          >
            Voting Status
          </p>
          <p className="mt-3 font-sans text-2xl font-black tracking-[-0.02em]">
            {votingStatusLabel}
          </p>
          <p
            className={`mt-1.5 font-sans text-xs ${
              anyVotingOpen ? "text-white/75" : "text-muted"
            }`}
          >
            {formatNaira(kpis.pricePerVoteNaira)} per vote
          </p>
        </Link>

        <Link
          href="/admin/transactions"
          className="rounded-[20px] border border-gold/55 bg-white p-5 transition-colors hover:border-black"
        >
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-gold-deep">
            Verified Revenue
          </p>
          <p className="mt-3 font-sans text-2xl font-black tracking-[-0.02em] text-ink tabular-nums">
            {formatNaira(kpis.verifiedRevenueNaira)}
          </p>
          <p className="mt-1.5 font-sans text-xs text-muted">
            {formatNumber(kpis.verifiedVotesTotal)} paid votes settled
          </p>
        </Link>
      </div>

      {/* Leader Snapshots */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-[20px] border border-line bg-white p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-ink">
                Top 5 Contestants
              </h2>
              <p className="text-xs text-muted">
                Verified votes plus super admin ledger adjustments
              </p>
            </div>
            <Link
              href="/admin/voting"
              className="text-xs font-bold text-gold-deep hover:underline"
            >
              Full ranking &rarr;
            </Link>
          </div>

          {topContestants.length === 0 ? (
            <p className="mt-4 text-sm text-muted">
              No contestants promoted yet. Promote finalists from Registrations
              or Contestants.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-line">
              {topContestants.map((c, idx) => (
                <Link
                  key={c.id}
                  href="/admin/voting"
                  className="flex items-center justify-between gap-3 py-2.5 text-sm hover:bg-soft/60 -mx-2 px-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-ink truncate">
                      <span className="mr-2 text-xs text-gold-deep tabular-nums">
                        #{idx + 1}
                      </span>
                      {c.fullName}
                    </p>
                    <p className="text-xs text-muted truncate">
                      {c.title} · {CONTESTANT_CATEGORY_LABELS[c.category]}
                    </p>
                  </div>
                  <div className="shrink-0 text-right tabular-nums">
                    <p className="font-bold text-ink">
                      {formatNumber(c.votes)} votes
                    </p>
                    {c.adjustmentDelta !== 0 && (
                      <p className="text-[0.7rem] text-muted">
                        Incl. {c.adjustmentDelta > 0 ? "+" : ""}
                        {c.adjustmentDelta} adj
                      </p>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-[20px] border border-line bg-white p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-ink">
                Award Category Leaders
              </h2>
              <p className="text-xs text-muted">
                Leading nominee and total votes per category
              </p>
            </div>
            <Link
              href="/admin/voting"
              className="text-xs font-bold text-gold-deep hover:underline"
            >
              Full breakdown &rarr;
            </Link>
          </div>

          {categoryLeaders.length === 0 ? (
            <p className="mt-4 text-sm text-muted">
              No active award categories configured yet.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-line">
              {categoryLeaders.map((cat) => (
                <Link
                  key={cat.categoryId}
                  href="/admin/voting"
                  className="flex items-center justify-between gap-3 py-2.5 text-sm hover:bg-soft/60 -mx-2 px-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-ink truncate">
                      {cat.categoryName}
                    </p>
                    <p className="text-xs text-muted truncate">
                      {cat.leaderName
                        ? `Leading: ${cat.leaderName}`
                        : "No nominees yet"}
                    </p>
                  </div>
                  <div className="shrink-0 text-right tabular-nums">
                    <p className="font-bold text-ink">
                      {formatNumber(cat.leaderVotes)} leader votes
                    </p>
                    <p className="text-[0.7rem] text-muted">
                      {formatNumber(cat.totalCategoryVotes)} category total
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Alerts and role status */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-[20px] border border-line bg-white p-6">
          <h2 className="text-base font-bold text-ink">Attention needed</h2>
          {alertItems.length === 0 ? (
            <p className="mt-2 text-sm text-muted">
              No pending blockers right now. Photos, categories, and new
              registrations are up to date.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {alertItems.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="flex items-center justify-between rounded-xl border border-gold/40 bg-soft px-3.5 py-2.5 text-sm font-medium text-ink hover:border-black transition-colors"
                  >
                    <span>{item.label}</span>
                    <span className="text-xs font-bold text-gold-deep">
                      Review &rarr;
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-[20px] border border-line bg-white p-6">
          <h2 className="text-base font-bold text-ink">
            Role &amp; permissions
          </h2>
          <p className="mt-2 text-sm text-muted leading-relaxed">
            Signed in as{" "}
            <strong className="text-ink">{session.displayName}</strong> (
            {ADMIN_ROLE_LABELS[session.role]}).{" "}
            {session.role === "viewer"
              ? "Viewer access allows reading dashboards and exporting CSV lists without edit or publishing controls."
              : session.role === "admin"
                ? "Admin access allows managing registrations, people, contestants, categories, and nominees."
                : "Super admin access covers all sections, pricing, switches, admin accounts, and vote adjustments."}
          </p>
        </div>
      </div>
    </div>
  );
}
