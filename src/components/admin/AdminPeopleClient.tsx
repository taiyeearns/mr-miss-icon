"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RecordSource, RegistrationInterest } from "@/types/database";
import { useAdminSession } from "@/components/admin/AdminSessionContext";
import ManualPersonModal from "@/components/admin/ManualPersonModal";
import PersonDetailDrawer from "@/components/admin/PersonDetailDrawer";
import { canEditContent } from "@/lib/admin-permissions";
import {
  formatAdminDate,
  INTEREST_LABELS,
  SOURCE_LABELS,
  STATUS_BADGE_CLASSES,
  STATUS_LABELS,
  type AdminPeopleListResult,
  type AdminPersonRecord,
  type PhotoFilter,
} from "@/lib/admin/people-shared";
import { REGISTRATION_INTEREST_OPTIONS } from "@/lib/registration";

export default function AdminPeopleClient({
  initialData,
}: {
  initialData: AdminPeopleListResult;
}) {
  const session = useAdminSession();
  const editable = canEditContent(session.role);

  const [data, setData] = useState<AdminPeopleListResult>(initialData);
  const [interest, setInterest] = useState<RegistrationInterest | "all">("all");
  const [faculty, setFaculty] = useState<string>("all");
  const [photoFilter, setPhotoFilter] = useState<PhotoFilter>("all");
  const [sourceFilter, setSourceFilter] = useState<RecordSource | "all">("all");
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activePersonId, setActivePersonId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  const isFirstMount = useRef(true);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPage(1);
      setSearchQuery(searchInput.trim());
    }, 280);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const reloadPeople = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams();
      if (interest !== "all") params.set("interest", interest);
      if (faculty !== "all") params.set("faculty", faculty);
      if (photoFilter !== "all") params.set("photo", photoFilter);
      if (sourceFilter !== "all") params.set("source", sourceFilter);
      if (searchQuery) params.set("search", searchQuery);
      params.set("page", String(page));
      params.set("pageSize", String(data.pageSize));

      const res = await fetch(`/api/admin/registrations?${params.toString()}`);
      const payload = await res.json();
      if (!res.ok || !payload?.ok) {
        setErrorMsg(payload?.error ?? "Unable to load people directory.");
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
      setErrorMsg("Network error while loading people directory.");
    } finally {
      setLoading(false);
    }
  }, [
    interest,
    faculty,
    photoFilter,
    sourceFilter,
    searchQuery,
    page,
    data.pageSize,
  ]);

  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }
    reloadPeople();
  }, [reloadPeople]);

  const handleReset = () => {
    setInterest("all");
    setFaculty("all");
    setPhotoFilter("all");
    setSourceFilter("all");
    setSearchInput("");
    setSearchQuery("");
    setPage(1);
  };

  const handlePersonUpdated = (updated: AdminPersonRecord) => {
    setData((prev) => ({
      ...prev,
      items: prev.items.map((item) => (item.id === updated.id ? updated : item)),
    }));
    reloadPeople();
  };

  const activePerson = useMemo(
    () => data.items.find((item) => item.id === activePersonId) ?? null,
    [data.items, activePersonId]
  );

  const totalPages = Math.max(1, Math.ceil(data.totalCount / data.pageSize));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[0.75rem] font-bold uppercase tracking-[0.26em] text-gold-deep">
            Master Directory
          </p>
          <h1 className="mt-1 text-2xl font-bold text-ink sm:text-3xl">
            People
          </h1>
          <p className="mt-1 text-sm text-muted">
            One master record per person across registrations, contestants, and
            award nominees.
          </p>
        </div>

        {editable && (
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="cursor-pointer inline-flex items-center rounded-full bg-gold px-6 py-2.5 text-xs font-bold text-black hover:bg-gold-hi transition-colors"
          >
            Add person
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-line bg-white p-4 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_0.9fr_0.9fr_auto]">
        <input
          type="search"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search name, email, phone, or ref..."
          aria-label="Search people"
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
          value={photoFilter}
          onChange={(e) => {
            setPhotoFilter(e.target.value as PhotoFilter);
            setPage(1);
          }}
          aria-label="Filter by photo presence"
          className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink focus:border-black focus:outline-none"
        >
          <option value="all">All photos</option>
          <option value="has_photo">Has photo</option>
          <option value="missing_photo">Missing photo</option>
        </select>

        <select
          value={sourceFilter}
          onChange={(e) => {
            setSourceFilter(e.target.value as RecordSource | "all");
            setPage(1);
          }}
          aria-label="Filter by source"
          className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink focus:border-black focus:outline-none"
        >
          <option value="all">All sources</option>
          <option value="homepage">Homepage</option>
          <option value="register_page">Register page</option>
          <option value="admin_created">Admin created</option>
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
              No people match your filters
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted">
              Clear filters or use Add person to create a manual record for
              screened contestants or nominees.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-[1000px] w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-line bg-soft text-[0.7rem] font-bold uppercase tracking-[0.14em] text-muted">
                  <th className="px-4 py-3.5">Photo</th>
                  <th className="px-3 py-3.5">Person</th>
                  <th className="px-3 py-3.5">Roles &amp; Interest</th>
                  <th className="px-3 py-3.5">Contact</th>
                  <th className="px-3 py-3.5">Faculty &amp; Level</th>
                  <th className="px-3 py-3.5">Status</th>
                  <th className="px-3 py-3.5">Source</th>
                  <th className="px-3 py-3.5">Added</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.items.map((person) => (
                  <tr
                    key={person.id}
                    onClick={() => setActivePersonId(person.id)}
                    className="cursor-pointer transition-colors hover:bg-soft/75"
                  >
                    <td className="px-4 py-3">
                      <div className="size-12 overflow-hidden rounded-xl border border-line bg-soft">
                        {person.signedPhotoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={person.signedPhotoUrl}
                            alt=""
                            className="h-full w-full object-cover object-top"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center bg-amber-50 px-1 text-center text-[0.62rem] font-bold text-amber-900">
                            No photo
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <p className="font-bold text-sm text-ink">
                        {person.fullName}
                      </p>
                      <p className="mt-0.5 text-[0.72rem] font-semibold text-muted">
                        {person.registrationRef}
                      </p>
                    </td>
                    <td className="px-3 py-3">
                      <p className="font-medium text-ink">
                        {INTEREST_LABELS[person.interest]}
                      </p>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {person.contestant && (
                          <span className="rounded-full border border-gold/60 bg-gold/15 px-2 py-0.5 text-[0.66rem] font-bold text-ink">
                            Contestant
                          </span>
                        )}
                        {person.nominees.length > 0 && (
                          <span className="rounded-full border border-gold/60 bg-gold/15 px-2 py-0.5 text-[0.66rem] font-bold text-ink">
                            Award Nominee
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <p className="font-medium text-ink tabular-nums">
                        {person.phone}
                      </p>
                      <p className="text-[0.72rem] text-muted">
                        {person.email}
                      </p>
                    </td>
                    <td className="px-3 py-3">
                      <p className="font-medium text-ink">{person.faculty}</p>
                      <p className="text-[0.72rem] text-muted">
                        {person.department} · {person.level}
                      </p>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[0.7rem] font-semibold ${STATUS_BADGE_CLASSES[person.status]}`}
                      >
                        {STATUS_LABELS[person.status]}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-muted whitespace-nowrap">
                      {SOURCE_LABELS[person.source]}
                    </td>
                    <td className="px-3 py-3 text-muted whitespace-nowrap">
                      {formatAdminDate(person.createdAt)}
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
          of <strong className="text-ink">{data.totalCount}</strong> people{" "}
          {loading ? "(refreshing...)" : ""}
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
          onDeleted={() => reloadPeople()}
        />
      )}

      <ManualPersonModal
        isOpen={addOpen}
        awardCategories={data.awardCategories}
        onClose={() => setAddOpen(false)}
        onCreated={reloadPeople}
      />
    </div>
  );
}
