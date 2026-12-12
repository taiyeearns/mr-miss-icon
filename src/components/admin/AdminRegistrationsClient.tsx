"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  RegistrationInterest,
  RegistrationStatus,
} from "@/types/database";
import { useAdminSession } from "@/components/admin/AdminSessionContext";
import PersonDetailDrawer from "@/components/admin/PersonDetailDrawer";
import { canEditContent } from "@/lib/admin-permissions";
import {
  formatAdminDate,
  formatWhatsAppUrl,
  INTEREST_LABELS,
  SOURCE_LABELS,
  STATUS_BADGE_CLASSES,
  STATUS_LABELS,
  type AdminPeopleListResult,
  type AdminPersonRecord,
  type DateRangeFilter,
} from "@/lib/admin/people-shared";
import { REGISTRATION_INTEREST_OPTIONS } from "@/lib/registration";

const STATUS_TABS: { key: RegistrationStatus | "all"; label: string }[] = [
  { key: "all", label: "All" },
  { key: "new", label: "New" },
  { key: "reviewed", label: "Reviewed" },
  { key: "contacted", label: "Contacted" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
];

export default function AdminRegistrationsClient({
  initialData,
}: {
  initialData: AdminPeopleListResult;
}) {
  const session = useAdminSession();
  const editable = canEditContent(session.role);

  const [data, setData] = useState<AdminPeopleListResult>(initialData);
  const [status, setStatus] = useState<RegistrationStatus | "all">("all");
  const [interest, setInterest] = useState<RegistrationInterest | "all">("all");
  const [faculty, setFaculty] = useState<string>("all");
  const [dateRange, setDateRange] = useState<DateRangeFilter>("all");
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState<RegistrationStatus>("reviewed");
  const [bulkBusy, setBulkBusy] = useState(false);
  const [activePersonId, setActivePersonId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isFirstMount = useRef(true);

  /* Debounce search input cleanly */
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPage(1);
      setSearchQuery(searchInput.trim());
    }, 280);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const buildQueryString = useCallback(
    (overrides?: { ids?: string[] }) => {
      const params = new URLSearchParams();
      if (overrides?.ids && overrides.ids.length > 0) {
        params.set("ids", overrides.ids.join(","));
        return params.toString();
      }
      if (status !== "all") params.set("status", status);
      if (interest !== "all") params.set("interest", interest);
      if (faculty !== "all") params.set("faculty", faculty);
      if (dateRange !== "all") params.set("dateRange", dateRange);
      if (searchQuery) params.set("search", searchQuery);
      params.set("page", String(page));
      params.set("pageSize", String(data.pageSize));
      return params.toString();
    },
    [status, interest, faculty, dateRange, searchQuery, page, data.pageSize]
  );

  const reloadList = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const qs = buildQueryString();
      const res = await fetch(`/api/admin/registrations?${qs}`);
      const payload = await res.json();
      if (!res.ok || !payload?.ok) {
        setErrorMsg(payload?.error ?? "Unable to load registrations.");
        return;
      }
      setData({
        items: payload.items,
        totalCount: payload.totalCount,
        page: payload.page,
        pageSize: payload.pageSize,
        statusCounts: payload.statusCounts,
        faculties: payload.faculties,
        awardCategories: payload.awardCategories,
      });
    } catch {
      setErrorMsg("Network error while loading registrations.");
    } finally {
      setLoading(false);
    }
  }, [buildQueryString]);

  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }
    reloadList();
  }, [reloadList]);

  const totalPages = Math.max(1, Math.ceil(data.totalCount / data.pageSize));
  const visibleIds = useMemo(() => data.items.map((i) => i.id), [data.items]);
  const allVisibleSelected =
    visibleIds.length > 0 &&
    visibleIds.every((id) => selectedIds.includes(id));

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleBulkStatusApply = async () => {
    if (!editable || selectedIds.length === 0 || bulkBusy) return;
    setBulkBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/registrations/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selectedIds, status: bulkStatus }),
      });
      const payload = await res.json();
      if (!res.ok || !payload?.ok) {
        setErrorMsg(payload?.error ?? "Failed to update selected rows.");
        return;
      }
      setSelectedIds([]);
      await reloadList();
    } catch {
      setErrorMsg("Network error during bulk update.");
    } finally {
      setBulkBusy(false);
    }
  };

  const handleResetFilters = () => {
    setStatus("all");
    setInterest("all");
    setFaculty("all");
    setDateRange("all");
    setSearchInput("");
    setSearchQuery("");
    setPage(1);
    setSelectedIds([]);
  };

  const handlePersonUpdated = (updated: AdminPersonRecord) => {
    setData((prev) => ({
      ...prev,
      items: prev.items.map((item) => (item.id === updated.id ? updated : item)),
    }));
    reloadList();
  };

  const handlePersonDeleted = (deletedId: string) => {
    setSelectedIds((prev) => prev.filter((id) => id !== deletedId));
    reloadList();
  };

  const activePerson = useMemo(
    () => data.items.find((item) => item.id === activePersonId) ?? null,
    [data.items, activePersonId]
  );

  const exportFilteredHref = `/api/admin/registrations/export?${buildQueryString()}`;
  const exportSelectedHref = `/api/admin/registrations/export?${buildQueryString({
    ids: selectedIds,
  })}`;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[0.75rem] font-bold uppercase tracking-[0.26em] text-gold-deep">
            Inbox &amp; Screening
          </p>
          <h1 className="mt-1 text-2xl font-bold text-ink sm:text-3xl">
            Registrations
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href={exportFilteredHref}
            className="inline-flex items-center rounded-full border border-black bg-black px-5 py-2.5 text-xs font-bold text-white hover:border-gold hover:bg-gold hover:text-black transition-colors"
          >
            Export filtered CSV
          </a>
        </div>
      </div>

      {/* Status Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-line pb-3">
        {STATUS_TABS.map((tab) => {
          const isActive = status === tab.key;
          const count = data.statusCounts[tab.key];
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setStatus(tab.key);
                setPage(1);
                setSelectedIds([]);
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

      {/* Filters & Search */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-line bg-white p-4 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_0.9fr_auto]">
        <input
          type="search"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search name, email, phone, or ICON26-REG-..."
          aria-label="Search registrations"
          className="w-full rounded-xl border border-line px-3.5 py-2 text-sm text-ink placeholder:text-muted/65 focus:border-black focus:outline-none"
        />

        <select
          value={interest}
          onChange={(e) => {
            setInterest(e.target.value as RegistrationInterest | "all");
            setPage(1);
          }}
          aria-label="Filter by interest"
          className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink focus:border-black focus:outline-none"
        >
          <option value="all">All interests</option>
          {REGISTRATION_INTEREST_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.value === "award_nominee"
                ? "Award nominee"
                : opt.value === "attendee"
                  ? "Attendee / Supporter"
                  : opt.label}
            </option>
          ))}
        </select>

        <select
          value={faculty}
          onChange={(e) => {
            setFaculty(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by faculty"
          className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink focus:border-black focus:outline-none"
        >
          <option value="all">All faculties</option>
          {data.faculties.map((fac) => (
            <option key={fac} value={fac}>
              {fac}
            </option>
          ))}
        </select>

        <select
          value={dateRange}
          onChange={(e) => {
            setDateRange(e.target.value as DateRangeFilter);
            setPage(1);
          }}
          aria-label="Filter by date range"
          className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink focus:border-black focus:outline-none"
        >
          <option value="all">All dates</option>
          <option value="today">Today</option>
          <option value="7d">Last 7 days</option>
          <option value="30d">Last 30 days</option>
        </select>

        <button
          type="button"
          onClick={handleResetFilters}
          className="cursor-pointer rounded-xl border border-line px-4 py-2 text-xs font-bold text-muted hover:border-black hover:text-ink"
        >
          Reset
        </button>
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold/50 bg-gold/10 px-4 py-3 text-sm">
          <span className="font-bold text-ink">
            {selectedIds.length} selected
          </span>

          <div className="flex flex-wrap items-center gap-2.5">
            {editable && (
              <>
                <select
                  value={bulkStatus}
                  onChange={(e) =>
                    setBulkStatus(e.target.value as RegistrationStatus)
                  }
                  aria-label="Bulk status"
                  className="rounded-xl border border-line bg-white px-3 py-1.5 text-xs font-semibold text-ink"
                >
                  {Object.entries(STATUS_LABELS).map(([val, lbl]) => (
                    <option key={val} value={val}>
                      Set {lbl}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={handleBulkStatusApply}
                  className="cursor-pointer rounded-full bg-black px-4 py-1.5 text-xs font-bold text-white hover:bg-gold hover:text-black disabled:opacity-60"
                >
                  {bulkBusy ? "Updating..." : "Apply status"}
                </button>
              </>
            )}

            <a
              href={exportSelectedHref}
              className="rounded-full border border-black bg-white px-4 py-1.5 text-xs font-bold text-ink hover:bg-soft"
            >
              Export selected
            </a>

            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="cursor-pointer text-xs font-semibold text-muted hover:text-ink"
            >
              Clear
            </button>
          </div>
        </div>
      )}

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
              No matching registrations
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted">
              {status !== "all" ||
              interest !== "all" ||
              faculty !== "all" ||
              dateRange !== "all" ||
              searchQuery
                ? "Try clearing your search or filters to see all registrations."
                : "Share /register or test a submission on the public registration page to see entries appear here."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-[1160px] w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-line bg-soft text-[0.7rem] font-bold uppercase tracking-[0.14em] text-muted">
                  <th className="w-10 px-4 py-3.5">
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAllVisible}
                      aria-label="Select all visible registrations"
                    />
                  </th>
                  <th className="px-3 py-3.5">Reference</th>
                  <th className="px-3 py-3.5">Photo</th>
                  <th className="px-3 py-3.5">Full name</th>
                  <th className="px-3 py-3.5">Interest</th>
                  <th className="px-3 py-3.5">Faculty</th>
                  <th className="px-3 py-3.5">Department</th>
                  <th className="px-3 py-3.5">Level</th>
                  <th className="px-3 py-3.5">Phone</th>
                  <th className="px-3 py-3.5">Email</th>
                  <th className="px-3 py-3.5">Instagram</th>
                  <th className="px-3 py-3.5">Status</th>
                  <th className="px-3 py-3.5">Registered</th>
                  <th className="px-3 py-3.5">Source</th>
                  <th className="px-3 py-3.5">Quick</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.items.map((row) => {
                  const waUrl = formatWhatsAppUrl(row.whatsappClean);
                  const isChecked = selectedIds.includes(row.id);

                  return (
                    <tr
                      key={row.id}
                      onClick={() => setActivePersonId(row.id)}
                      className={`cursor-pointer transition-colors hover:bg-soft/75 ${
                        isChecked ? "bg-gold/5" : ""
                      }`}
                    >
                      <td
                        className="px-4 py-3"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleSelectOne(row.id)}
                          aria-label={`Select ${row.fullName}`}
                        />
                      </td>
                      <td className="px-3 py-3 font-bold text-ink whitespace-nowrap">
                        {row.registrationRef}
                      </td>
                      <td className="px-3 py-3">
                        <div className="size-10 overflow-hidden rounded-lg border border-line bg-soft">
                          {row.signedPhotoUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={row.signedPhotoUrl}
                              alt=""
                              className="h-full w-full object-cover object-top"
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center text-[0.62rem] font-semibold text-muted">
                              None
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3 font-semibold text-ink whitespace-nowrap">
                        {row.fullName}
                      </td>
                      <td className="px-3 py-3 text-ink whitespace-nowrap">
                        {INTEREST_LABELS[row.interest]}
                      </td>
                      <td className="px-3 py-3 text-muted whitespace-nowrap">
                        {row.faculty}
                      </td>
                      <td className="px-3 py-3 text-muted whitespace-nowrap">
                        {row.department}
                      </td>
                      <td className="px-3 py-3 text-muted whitespace-nowrap">
                        {row.level}
                      </td>
                      <td className="px-3 py-3 text-ink whitespace-nowrap tabular-nums">
                        {row.phone}
                      </td>
                      <td className="px-3 py-3 text-muted whitespace-nowrap">
                        {row.email}
                      </td>
                      <td className="px-3 py-3 text-muted whitespace-nowrap">
                        {row.instagramHandle ? `@${row.instagramHandle}` : "-"}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-[0.7rem] font-semibold ${STATUS_BADGE_CLASSES[row.status]}`}
                        >
                          {STATUS_LABELS[row.status]}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-muted whitespace-nowrap">
                        {formatAdminDate(row.createdAt)}
                      </td>
                      <td className="px-3 py-3 text-muted whitespace-nowrap">
                        {SOURCE_LABELS[row.source]}
                      </td>
                      <td
                        className="px-3 py-3 whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {waUrl && (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[0.7rem] font-bold text-emerald-800 hover:bg-emerald-100"
                          >
                            WhatsApp
                          </a>
                        )}
                      </td>
                    </tr>
                  );
                })}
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
          registrations {loading ? "(refreshing...)" : ""}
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

      {activePersonId && (
        <PersonDetailDrawer
          key={activePersonId}
          personId={activePersonId}
          initialPerson={activePerson}
          onClose={() => setActivePersonId(null)}
          onUpdated={handlePersonUpdated}
          onDeleted={handlePersonDeleted}
        />
      )}
    </div>
  );
}
