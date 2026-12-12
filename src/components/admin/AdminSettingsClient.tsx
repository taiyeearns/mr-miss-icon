"use client";

import { useState } from "react";
import type { AdminRole } from "@/types/database";
import { useAdminSession } from "@/components/admin/AdminSessionContext";
import {
  ADMIN_ROLE_LABELS,
  canExportCsv,
  canManageAdmins,
  canManageSettings,
} from "@/lib/admin-permissions";
import { formatAdminDate } from "@/lib/admin/people-shared";
import type {
  AdminSettingsPageData,
  AuditLogEntryRow,
  PaystackModeStatus,
} from "@/lib/admin/settings-shared";

const PAYSTACK_MODE_COPY: Record<
  PaystackModeStatus,
  { badge: string; title: string; subtitle: string; cardClass: string }
> = {
  test: {
    badge: "Paystack Test Mode",
    title: "Test Keys Active (sk_test / pk_test)",
    subtitle:
      "Read from server environment variables. No real charges can settle while test keys are active.",
    cardClass: "border-gold/60 bg-black text-white",
  },
  live: {
    badge: "Paystack Live Mode",
    title: "Live Keys Active (sk_live / pk_live)",
    subtitle:
      "Read from server environment variables. Voting payments settle to the configured ICON.CO Paystack settlement account.",
    cardClass: "border-black bg-black text-white",
  },
  mismatch: {
    badge: "Key Warning",
    title: "Paystack Key Prefix Mismatch",
    subtitle:
      "Public and secret Paystack keys mix test and live prefixes. Align both keys in environment variables before opening voting.",
    cardClass: "border-rose-300 bg-rose-50 text-rose-950",
  },
  unconfigured: {
    badge: "Not Configured",
    title: "Paystack Keys Missing",
    subtitle:
      "Configure NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY and PAYSTACK_SECRET_KEY in environment variables.",
    cardClass: "border-line bg-white text-ink",
  },
};

export default function AdminSettingsClient({
  initialData,
}: {
  initialData: AdminSettingsPageData;
}) {
  const session = useAdminSession();
  const canEditSettings = canManageSettings(session.role);
  const canEditAdmins = canManageAdmins(session.role);
  const canDownloadBackups = canExportCsv(session.role);

  const [data, setData] = useState<AdminSettingsPageData>(initialData);

  // Event & Copy Settings form state
  const [finaleDateText, setFinaleDateText] = useState(
    initialData.settings.finaleDateText
  );
  const [venueText, setVenueText] = useState(initialData.settings.venueText);
  const [registrationOpen, setRegistrationOpen] = useState(
    initialData.settings.registrationOpen
  );
  const [votingComingSoonMessage, setVotingComingSoonMessage] = useState(
    initialData.settings.votingComingSoonMessage
  );
  const [nomineesComingSoonMessage, setNomineesComingSoonMessage] = useState(
    initialData.settings.nomineesComingSoonMessage
  );
  const [stickyBarText, setStickyBarText] = useState(
    initialData.settings.stickyBarText
  );
  const [savingSettings, setSavingSettings] = useState(false);

  // Create Admin Modal state
  const [showCreateAdmin, setShowCreateAdmin] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [newDisplayName, setNewDisplayName] = useState("");
  const [newRole, setNewRole] = useState<AdminRole>("admin");
  const [newPassword, setNewPassword] = useState("");
  const [savingAccount, setSavingAccount] = useState(false);
  const [updatingAdminId, setUpdatingAdminId] = useState<string | null>(null);

  // Audit log filter state
  const [auditActionFilter, setAuditActionFilter] = useState("all");
  const [auditSearch, setAuditSearch] = useState("");
  const [auditItems, setAuditItems] = useState<AuditLogEntryRow[]>(
    initialData.auditLog
  );
  const [loadingAudit, setLoadingAudit] = useState(false);

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const applyServerSnapshot = (next: AdminSettingsPageData) => {
    setData(next);
    setFinaleDateText(next.settings.finaleDateText);
    setVenueText(next.settings.venueText);
    setRegistrationOpen(next.settings.registrationOpen);
    setVotingComingSoonMessage(next.settings.votingComingSoonMessage);
    setNomineesComingSoonMessage(next.settings.nomineesComingSoonMessage);
    setStickyBarText(next.settings.stickyBarText);
    setAuditItems(next.auditLog);
  };

  const handleSaveEventSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditSettings || savingSettings) return;
    setSavingSettings(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          finaleDateText,
          venueText,
          registrationOpen,
          votingComingSoonMessage,
          nomineesComingSoonMessage,
          stickyBarText,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error ?? "Unable to save event settings.");
      }

      applyServerSnapshot({
        settings: json.settings,
        paystackMode: json.paystackMode,
        accounts: json.accounts,
        auditLog: json.auditLog,
        availableAuditActions: json.availableAuditActions,
        readiness: json.readiness,
      });
      setFeedback({
        type: "success",
        text: "Event settings and public copy saved. Public cache refreshed.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed saving settings.",
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditAdmins || savingAccount) return;
    setSavingAccount(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/admin/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: newEmail.trim(),
          displayName: newDisplayName.trim(),
          role: newRole,
          password: newPassword,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error ?? "Unable to create admin account.");
      }

      applyServerSnapshot({
        settings: json.settings,
        paystackMode: json.paystackMode,
        accounts: json.accounts,
        auditLog: json.auditLog,
        availableAuditActions: json.availableAuditActions,
        readiness: json.readiness,
      });
      setShowCreateAdmin(false);
      setNewEmail("");
      setNewDisplayName("");
      setNewRole("admin");
      setNewPassword("");
      setFeedback({
        type: "success",
        text: "New admin account created and logged.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Account creation failed.",
      });
    } finally {
      setSavingAccount(false);
    }
  };

  const handleUpdateAccount = async (
    accountId: string,
    updates: { role?: AdminRole; isActive?: boolean }
  ) => {
    if (!canEditAdmins || updatingAdminId) return;
    setUpdatingAdminId(accountId);
    setFeedback(null);

    try {
      const res = await fetch(`/api/admin/accounts/${accountId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error ?? "Unable to update admin account.");
      }

      applyServerSnapshot({
        settings: json.settings,
        paystackMode: json.paystackMode,
        accounts: json.accounts,
        auditLog: json.auditLog,
        availableAuditActions: json.availableAuditActions,
        readiness: json.readiness,
      });
      setFeedback({
        type: "success",
        text: "Admin account permissions updated.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Account update failed.",
      });
    } finally {
      setUpdatingAdminId(null);
    }
  };

  const handleFilterAudit = async (nextAction: string, nextSearch: string) => {
    setLoadingAudit(true);
    try {
      const params = new URLSearchParams();
      if (nextAction !== "all") params.set("action", nextAction);
      if (nextSearch.trim()) params.set("search", nextSearch.trim());
      params.set("limit", "100");
      const res = await fetch(`/api/admin/audit-log?${params.toString()}`);
      const json = await res.json();
      if (res.ok && json?.ok) {
        setAuditItems(json.items);
      }
    } finally {
      setLoadingAudit(false);
    }
  };

  const modeMeta = PAYSTACK_MODE_COPY[data.paystackMode];

  return (
    <div className="mx-auto max-w-[1200px] space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[0.75rem] font-bold uppercase tracking-[0.26em] text-gold-deep">
            Configuration, Security &amp; Audit
          </p>
          <h1 className="mt-1 text-2xl font-bold text-ink sm:text-3xl">
            Settings &amp; Hardening
          </h1>
          <p className="mt-1 text-sm text-muted">
            Manage event date and venue copy, registration availability,
            admin team accounts, data backups, and the immutable audit log.
          </p>
        </div>

        {!canEditSettings && (
          <span className="rounded-full border border-line bg-white px-4 py-1.5 text-xs font-semibold text-muted">
            Read-only view (Super admin manages settings &amp; team accounts)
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

      {/* Paystack Mode Indicator (Read-only) + Readiness */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_1.4fr]">
        <div className={`rounded-[22px] border p-5 ${modeMeta.cardClass}`}>
          <span className="inline-flex rounded-full border border-gold/60 bg-gold/15 px-3 py-0.5 text-[0.7rem] font-bold uppercase tracking-[0.18em] text-gold-hi">
            {modeMeta.badge}
          </span>
          <h2 className="mt-3 text-lg font-bold">{modeMeta.title}</h2>
          <p className="mt-1.5 text-xs opacity-80 leading-relaxed">
            {modeMeta.subtitle}
          </p>
          <p className="mt-3 text-[0.72rem] opacity-75">
            Not editable in dashboard. Controlled only via environment keys on
            Vercel or server config.
          </p>
        </div>

        <div className="rounded-[22px] border border-line bg-white p-5">
          <h2 className="text-base font-bold text-ink">
            Pre-Launch Readiness Checks
          </h2>
          <div className="mt-3 space-y-2">
            {data.readiness.map((item) => (
              <div
                key={item.key}
                className="flex items-start justify-between gap-3 rounded-xl border border-line bg-soft/65 px-3.5 py-2.5 text-xs"
              >
                <div>
                  <p className="font-bold text-ink">{item.label}</p>
                  <p className="text-muted mt-0.5">{item.detail}</p>
                </div>
                <span
                  className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[0.68rem] font-bold uppercase tracking-[0.12em] ${
                    item.status === "ready"
                      ? "border-gold/60 bg-black text-gold-hi"
                      : item.status === "attention"
                        ? "border-rose-300 bg-rose-50 text-rose-900"
                        : "border-line bg-white text-ink"
                  }`}
                >
                  {item.status === "ready"
                    ? "OK"
                    : item.status === "attention"
                      ? "Check"
                      : "Closed"}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Event Details & Public Copy Form */}
      <form
        onSubmit={handleSaveEventSettings}
        className="rounded-[22px] border border-line bg-white p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-ink">
              Event Settings &amp; Public Copy
            </h2>
            <p className="text-xs text-muted">
              Leave finale date or venue blank to keep public TBA and
              Anticipate fallbacks until announced.
            </p>
          </div>
          {canEditSettings && (
            <button
              type="submit"
              disabled={savingSettings}
              className="btn-gold cursor-pointer rounded-full px-6 py-2.5 text-xs font-bold text-black disabled:opacity-60"
            >
              {savingSettings ? "Saving..." : "Save event settings"}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label
              htmlFor="set-finale-date"
              className="block text-xs font-semibold text-ink mb-1"
            >
              Finale Date Text
            </label>
            <input
              id="set-finale-date"
              type="text"
              disabled={!canEditSettings}
              value={finaleDateText}
              onChange={(e) => setFinaleDateText(e.target.value)}
              placeholder="Leave blank for TBA"
              className="w-full rounded-xl border border-line bg-soft px-3.5 py-2.5 text-sm text-ink disabled:opacity-70"
            />
          </div>

          <div>
            <label
              htmlFor="set-venue"
              className="block text-xs font-semibold text-ink mb-1"
            >
              Venue Name (Benin City)
            </label>
            <input
              id="set-venue"
              type="text"
              disabled={!canEditSettings}
              value={venueText}
              onChange={(e) => setVenueText(e.target.value)}
              placeholder="Leave blank for Benin City · Anticipate"
              className="w-full rounded-xl border border-line bg-soft px-3.5 py-2.5 text-sm text-ink disabled:opacity-70"
            />
          </div>

          <div>
            <label
              htmlFor="set-sticky"
              className="block text-xs font-semibold text-ink mb-1"
            >
              Sticky Mobile Registration Bar Text
            </label>
            <input
              id="set-sticky"
              type="text"
              required
              disabled={!canEditSettings}
              value={stickyBarText}
              onChange={(e) => setStickyBarText(e.target.value)}
              className="w-full rounded-xl border border-line bg-soft px-3.5 py-2.5 text-sm text-ink disabled:opacity-70"
            />
          </div>

          <div className="flex items-end">
            <label className="flex w-full cursor-pointer items-center gap-3 rounded-xl border border-line bg-soft px-4 py-2.5 text-sm text-ink">
              <input
                type="checkbox"
                disabled={!canEditSettings}
                checked={registrationOpen}
                onChange={(e) => setRegistrationOpen(e.target.checked)}
                className="size-4 accent-black"
              />
              <span>
                <strong>Public registration open:</strong> allow new
                submissions on the landing page and /register.
              </span>
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label
              htmlFor="set-voting-msg"
              className="block text-xs font-semibold text-ink mb-1"
            >
              Voting Coming Soon Overlay Copy
            </label>
            <textarea
              id="set-voting-msg"
              rows={3}
              required
              disabled={!canEditSettings}
              value={votingComingSoonMessage}
              onChange={(e) => setVotingComingSoonMessage(e.target.value)}
              className="w-full rounded-xl border border-line bg-soft px-3.5 py-2.5 text-sm text-ink disabled:opacity-70"
            />
          </div>

          <div>
            <label
              htmlFor="set-nominees-msg"
              className="block text-xs font-semibold text-ink mb-1"
            >
              Nominees Coming Soon Overlay Copy
            </label>
            <textarea
              id="set-nominees-msg"
              rows={3}
              required
              disabled={!canEditSettings}
              value={nomineesComingSoonMessage}
              onChange={(e) => setNomineesComingSoonMessage(e.target.value)}
              className="w-full rounded-xl border border-line bg-soft px-3.5 py-2.5 text-sm text-ink disabled:opacity-70"
            />
          </div>
        </div>
      </form>

      {/* Backup Exports */}
      {canDownloadBackups && (
        <div className="rounded-[22px] border border-line bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-ink">
                Full CSV Backup Exports
              </h2>
              <p className="text-xs text-muted">
                Download complete unpaged CSV backups weekly during registration
                and daily while voting is open. Every backup download is
                recorded in the audit log.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href="/api/admin/backup?dataset=registrations"
                className="rounded-full border border-black bg-black px-4 py-2 text-xs font-bold text-white hover:bg-panel2"
              >
                Backup Registrations CSV
              </a>
              <a
                href="/api/admin/backup?dataset=transactions"
                className="rounded-full border border-gold/60 bg-gold px-4 py-2 text-xs font-bold text-black hover:bg-gold-hi"
              >
                Backup Transactions CSV
              </a>
              <a
                href="/api/admin/backup?dataset=adjustments"
                className="rounded-full border border-line bg-white px-4 py-2 text-xs font-bold text-ink hover:border-black"
              >
                Backup Adjustments CSV
              </a>
              <a
                href="/api/admin/backup?dataset=audit_log"
                className="rounded-full border border-line bg-white px-4 py-2 text-xs font-bold text-ink hover:border-black"
              >
                Backup Audit Log CSV
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Admin Accounts */}
      <div className="overflow-hidden rounded-[22px] border border-line bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-6 py-4">
          <div>
            <h2 className="text-lg font-bold text-ink">Admin Accounts</h2>
            <p className="text-xs text-muted">
              Review active staff accounts, assign least-privilege roles, or
              deactivate access when team members rotate out.
            </p>
          </div>
          {canEditAdmins && (
            <button
              type="button"
              onClick={() => setShowCreateAdmin(true)}
              className="btn-gold cursor-pointer rounded-full px-5 py-2 text-xs font-bold text-black"
            >
              + Add Admin Account
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-line bg-soft text-[0.68rem] font-bold uppercase tracking-[0.14em] text-muted">
                <th className="px-5 py-3.5">Name</th>
                <th className="px-3 py-3.5">Email</th>
                <th className="px-3 py-3.5">Role</th>
                <th className="px-3 py-3.5">Status</th>
                <th className="px-3 py-3.5">Created</th>
                {canEditAdmins && <th className="px-5 py-3.5 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.accounts.map((acc) => {
                const locked = acc.id === session.userId || acc.isEnvPrimary;
                return (
                  <tr key={acc.id} className="hover:bg-soft/60">
                    <td className="px-5 py-3 font-bold text-ink">
                      {acc.displayName}
                      {acc.isEnvPrimary && (
                        <span className="ml-2 rounded-full border border-gold/60 bg-gold/15 px-2 py-0.5 text-[0.65rem] font-bold text-ink">
                          Env Primary
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-muted">{acc.email || "-"}</td>
                    <td className="px-3 py-3">
                      {canEditAdmins && !locked ? (
                        <select
                          aria-label={`Role for ${acc.displayName}`}
                          value={acc.role}
                          disabled={updatingAdminId === acc.id}
                          onChange={(e) =>
                            handleUpdateAccount(acc.id, {
                              role: e.target.value as AdminRole,
                            })
                          }
                          className="rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-semibold text-ink"
                        >
                          <option value="super_admin">Super admin</option>
                          <option value="admin">Admin</option>
                          <option value="viewer">Viewer</option>
                        </select>
                      ) : (
                        <span className="font-semibold text-ink">
                          {ADMIN_ROLE_LABELS[acc.role]}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[0.7rem] font-semibold ${
                          acc.isActive
                            ? "border-gold/60 bg-black text-gold-hi"
                            : "border-line bg-soft text-muted"
                        }`}
                      >
                        {acc.isActive ? "Active" : "Deactivated"}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-muted whitespace-nowrap">
                      {formatAdminDate(acc.createdAt)}
                    </td>
                    {canEditAdmins && (
                      <td className="px-5 py-3 text-right">
                        {locked ? (
                          <span className="text-[0.7rem] text-muted">
                            Protected
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={updatingAdminId === acc.id}
                            onClick={() =>
                              handleUpdateAccount(acc.id, {
                                isActive: !acc.isActive,
                              })
                            }
                            className="cursor-pointer rounded-full border border-line bg-white px-3 py-1 text-[0.72rem] font-bold text-ink hover:border-black disabled:opacity-50"
                          >
                            {acc.isActive ? "Deactivate" : "Reactivate"}
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Read-Only Audit Log */}
      <div className="overflow-hidden rounded-[22px] border border-line bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-6 py-4">
          <div>
            <h2 className="text-lg font-bold text-ink">
              Audit Log (Read-Only)
            </h2>
            <p className="text-xs text-muted">
              Immutable trail of status updates, promotions, publishes, price
              and switch changes, manual adjustments, deletions, and exports.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter audit log by action"
              value={auditActionFilter}
              onChange={(e) => {
                const val = e.target.value;
                setAuditActionFilter(val);
                handleFilterAudit(val, auditSearch);
              }}
              className="rounded-xl border border-line bg-white px-3 py-2 text-xs text-ink"
            >
              <option value="all">All actions</option>
              {data.availableAuditActions.map((act) => (
                <option key={act} value={act}>
                  {act}
                </option>
              ))}
            </select>

            <input
              type="search"
              aria-label="Search audit log"
              value={auditSearch}
              onChange={(e) => setAuditSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleFilterAudit(auditActionFilter, auditSearch);
                }
              }}
              placeholder="Search admin, action, target..."
              className="rounded-xl border border-line bg-white px-3 py-2 text-xs text-ink"
            />

            <button
              type="button"
              onClick={() => handleFilterAudit(auditActionFilter, auditSearch)}
              className="cursor-pointer rounded-xl border border-black bg-black px-3.5 py-2 text-xs font-bold text-white"
            >
              {loadingAudit ? "..." : "Filter"}
            </button>
          </div>
        </div>

        {auditItems.length === 0 ? (
          <div className="p-8 text-center text-xs text-muted">
            No audit log entries match your filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-line bg-soft text-[0.68rem] font-bold uppercase tracking-[0.14em] text-muted">
                  <th className="px-5 py-3">Time</th>
                  <th className="px-3 py-3">Admin</th>
                  <th className="px-3 py-3">Action</th>
                  <th className="px-3 py-3">Target</th>
                  <th className="px-5 py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {auditItems.map((entry) => (
                  <tr key={entry.id} className="hover:bg-soft/60">
                    <td className="px-5 py-2.5 text-muted whitespace-nowrap">
                      {formatAdminDate(entry.createdAt)}
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-ink whitespace-nowrap">
                      {entry.adminName}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <span className="rounded-full border border-gold/50 bg-gold/10 px-2.5 py-0.5 text-[0.7rem] font-bold text-ink">
                        {entry.action}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-muted whitespace-nowrap">
                      {entry.targetType}
                      {entry.targetId ? ` · ${entry.targetId.slice(0, 8)}` : ""}
                    </td>
                    <td className="px-5 py-2.5 text-[0.72rem] text-muted max-w-[360px] truncate">
                      {entry.details ? JSON.stringify(entry.details) : "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Admin Account Modal */}
      {showCreateAdmin && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Create admin account"
        >
          <div
            className="absolute inset-0"
            onClick={() => !savingAccount && setShowCreateAdmin(false)}
            aria-hidden="true"
          />
          <form
            onSubmit={handleCreateAccount}
            className="relative z-10 w-full max-w-[460px] rounded-[24px] bg-white p-6 space-y-4 shadow-2xl"
          >
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold-deep">
              Super Admin Access Control
            </p>
            <h2 className="text-xl font-bold text-ink">Create Admin Account</h2>

            <div>
              <label
                htmlFor="acc-name"
                className="block text-xs font-semibold text-ink mb-1"
              >
                Display Name
              </label>
              <input
                id="acc-name"
                type="text"
                required
                minLength={2}
                value={newDisplayName}
                onChange={(e) => setNewDisplayName(e.target.value)}
                placeholder="e.g. ICON Event Manager"
                className="w-full rounded-xl border border-line bg-soft px-3.5 py-2.5 text-sm text-ink"
              />
            </div>

            <div>
              <label
                htmlFor="acc-email"
                className="block text-xs font-semibold text-ink mb-1"
              >
                Email Address
              </label>
              <input
                id="acc-email"
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="manager@icon.co"
                className="w-full rounded-xl border border-line bg-soft px-3.5 py-2.5 text-sm text-ink"
              />
            </div>

            <div>
              <label
                htmlFor="acc-role"
                className="block text-xs font-semibold text-ink mb-1"
              >
                Role
              </label>
              <select
                id="acc-role"
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as AdminRole)}
                className="w-full rounded-xl border border-line bg-soft px-3.5 py-2.5 text-sm text-ink"
              >
                <option value="admin">
                  Admin (Registrations, contestants, nominees, read-only voting)
                </option>
                <option value="viewer">
                  Viewer (Read-only dashboard and CSV exports)
                </option>
                <option value="super_admin">
                  Super admin (Full settings, switches, adjustments, accounts)
                </option>
              </select>
            </div>

            <div>
              <label
                htmlFor="acc-password"
                className="block text-xs font-semibold text-ink mb-1"
              >
                Initial Password (min 10 characters)
              </label>
              <input
                id="acc-password"
                type="password"
                required
                minLength={10}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter a strong password"
                className="w-full rounded-xl border border-line bg-soft px-3.5 py-2.5 text-sm text-ink"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={savingAccount}
                onClick={() => setShowCreateAdmin(false)}
                className="cursor-pointer rounded-full border border-line px-5 py-2 text-xs font-semibold text-ink"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingAccount}
                className="btn-gold cursor-pointer rounded-full px-5 py-2 text-xs font-bold text-black disabled:opacity-60"
              >
                {savingAccount ? "Creating..." : "Create account"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
