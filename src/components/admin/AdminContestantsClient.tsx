"use client";

import { useMemo, useState } from "react";
import type { ContestantCategory } from "@/types/database";
import { useAdminSession } from "@/components/admin/AdminSessionContext";
import ContestantEditorDrawer from "@/components/admin/ContestantEditorDrawer";
import PromoteContestantModal from "@/components/admin/PromoteContestantModal";
import { canEditContent } from "@/lib/admin-permissions";
import {
  CONTESTANT_CATEGORY_LABELS,
  type AdminContestantRecord,
  type AdminContestantsPageData,
} from "@/lib/admin/contestants-shared";

export default function AdminContestantsClient({
  initialData,
  initialPromotePersonId,
}: {
  initialData: AdminContestantsPageData;
  initialPromotePersonId?: string | null;
}) {
  const session = useAdminSession();
  const editable = canEditContent(session.role);

  const [data, setData] = useState<AdminContestantsPageData>(initialData);
  const [categoryFilter, setCategoryFilter] = useState<
    ContestantCategory | "all"
  >("all");
  const [publishFilter, setPublishFilter] = useState<
    "all" | "published" | "unpublished"
  >("all");
  const [search, setSearch] = useState("");
  const [promoteOpen, setPromoteOpen] = useState(
    Boolean(editable && initialPromotePersonId)
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reordering, setReordering] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.items.filter((item) => {
      if (categoryFilter !== "all" && item.category !== categoryFilter) {
        return false;
      }
      if (publishFilter === "published" && !item.isPublished) return false;
      if (publishFilter === "unpublished" && item.isPublished) return false;
      if (!q) return true;
      return (
        item.fullName.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.faculty.toLowerCase().includes(q) ||
        item.registrationRef.toLowerCase().includes(q)
      );
    });
  }, [data.items, categoryFilter, publishFilter, search]);

  const counts = useMemo(() => {
    let mr = 0;
    let miss = 0;
    let published = 0;
    let missingPhotos = 0;
    for (const item of data.items) {
      if (item.category === "mr_icon") mr += 1;
      else miss += 1;
      if (item.isPublished && item.isActive) published += 1;
      if (!item.hasAnyPhoto) missingPhotos += 1;
    }
    return {
      total: data.items.length,
      mr,
      miss,
      published,
      missingPhotos,
    };
  }, [data.items]);

  const nextDisplayOrder = useMemo(() => {
    const max = data.items.reduce(
      (acc, cur) => Math.max(acc, cur.displayOrder),
      0
    );
    return max + 1;
  }, [data.items]);

  const handleQuickPatch = async (
    id: string,
    patch: { isPublished?: boolean; isActive?: boolean }
  ) => {
    if (!editable || busyId) return;
    setBusyId(id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/admin/contestants/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const payload = await res.json();
      if (!res.ok || !payload?.ok) {
        setErrorMsg(payload?.error ?? "Unable to update contestant.");
        return;
      }
      setData({
        items: payload.items,
        eligiblePeople: payload.eligiblePeople,
      });
    } catch {
      setErrorMsg("Network error updating contestant.");
    } finally {
      setBusyId(null);
    }
  };

  const commitOrderList = async (ordered: AdminContestantRecord[]) => {
    if (!editable || reordering) return;
    const payloadItems = ordered.map((item, idx) => ({
      id: item.id,
      displayOrder: idx + 1,
    }));

    setData((prev) => ({
      ...prev,
      items: ordered.map((item, idx) => ({ ...item, displayOrder: idx + 1 })),
    }));
    setReordering(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/admin/contestants/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: payloadItems }),
      });
      const payload = await res.json();
      if (!res.ok || !payload?.ok) {
        setErrorMsg(payload?.error ?? "Unable to save order.");
        return;
      }
      setData({
        items: payload.items,
        eligiblePeople: payload.eligiblePeople,
      });
    } catch {
      setErrorMsg("Network error saving contestant order.");
    } finally {
      setReordering(false);
    }
  };

  const handleMoveStep = (id: string, direction: -1 | 1) => {
    const idx = data.items.findIndex((i) => i.id === id);
    if (idx < 0) return;
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= data.items.length) return;

    const copy = [...data.items];
    const [moved] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, moved);
    void commitOrderList(copy);
  };

  const handleDropOnRow = (targetId: string) => {
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      return;
    }
    const fromIdx = data.items.findIndex((i) => i.id === draggedId);
    const toIdx = data.items.findIndex((i) => i.id === targetId);
    setDraggedId(null);
    if (fromIdx < 0 || toIdx < 0) return;

    const copy = [...data.items];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    void commitOrderList(copy);
  };

  const editingContestant = useMemo(
    () => data.items.find((item) => item.id === editingId) ?? null,
    [data.items, editingId]
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[0.75rem] font-bold uppercase tracking-[0.26em] text-gold-deep">
            Pageant Lineup
          </p>
          <h1 className="mt-1 text-2xl font-bold text-ink sm:text-3xl">
            Contestants
          </h1>
          <p className="mt-1 text-sm text-muted">
            Every contestant is promoted from a People record. Only published
            active contestants with a photo appear when voting opens.
          </p>
        </div>

        {editable && (
          <button
            type="button"
            onClick={() => setPromoteOpen(true)}
            className="cursor-pointer inline-flex items-center rounded-full bg-gold px-6 py-2.5 text-xs font-bold text-black hover:bg-gold-hi transition-colors"
          >
            Promote / add contestant
          </button>
        )}
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-line bg-white p-4">
          <p className="text-xs font-semibold text-muted">Total Contestants</p>
          <p className="mt-1 text-2xl font-black text-ink tabular-nums">
            {counts.total}
          </p>
          <p className="mt-0.5 text-xs text-muted">
            {counts.mr} Mr ICON · {counts.miss} Miss ICON
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-white p-4">
          <p className="text-xs font-semibold text-muted">Published &amp; Active</p>
          <p className="mt-1 text-2xl font-black text-ink tabular-nums">
            {counts.published}
          </p>
          <p className="mt-0.5 text-xs text-muted">Ready for public site</p>
        </div>
        <div className="rounded-2xl border border-line bg-white p-4">
          <p className="text-xs font-semibold text-muted">Missing Photo</p>
          <p
            className={`mt-1 text-2xl font-black tabular-nums ${
              counts.missingPhotos > 0 ? "text-amber-700" : "text-ink"
            }`}
          >
            {counts.missingPhotos}
          </p>
          <p className="mt-0.5 text-xs text-muted">Cannot publish without photo</p>
        </div>
        <div className="rounded-2xl border border-line bg-white p-4">
          <p className="text-xs font-semibold text-muted">Eligible in People</p>
          <p className="mt-1 text-2xl font-black text-ink tabular-nums">
            {data.eligiblePeople.length}
          </p>
          <p className="mt-0.5 text-xs text-muted">Not yet promoted</p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-line bg-white p-4 sm:grid-cols-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search contestant name, title, faculty..."
          aria-label="Search contestants"
          className="w-full rounded-xl border border-line px-3.5 py-2 text-sm text-ink placeholder:text-muted/65 focus:border-black focus:outline-none"
        />

        <select
          value={categoryFilter}
          onChange={(e) =>
            setCategoryFilter(e.target.value as ContestantCategory | "all")
          }
          aria-label="Filter by category"
          className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink"
        >
          <option value="all">All categories</option>
          <option value="miss_icon">Miss ICON</option>
          <option value="mr_icon">Mr ICON</option>
        </select>

        <select
          value={publishFilter}
          onChange={(e) =>
            setPublishFilter(
              e.target.value as "all" | "published" | "unpublished"
            )
          }
          aria-label="Filter by published status"
          className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink"
        >
          <option value="all">All states</option>
          <option value="published">Published only</option>
          <option value="unpublished">Unpublished only</option>
        </select>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-900">
          {errorMsg}
        </div>
      )}

      {/* List Table */}
      <div className="overflow-hidden rounded-[22px] border border-line bg-white shadow-xs">
        {filteredItems.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <h2 className="text-lg font-bold text-ink">
              No contestants yet
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted">
              {data.items.length > 0
                ? "Try clearing your search or category filters."
                : "Promote an approved person from People or Registrations, or click Promote / add contestant above."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-[960px] w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-line bg-soft text-[0.7rem] font-bold uppercase tracking-[0.14em] text-muted">
                  <th className="px-4 py-3.5">Order</th>
                  <th className="px-3 py-3.5">Photo (3:4)</th>
                  <th className="px-3 py-3.5">Contestant</th>
                  <th className="px-3 py-3.5">Title</th>
                  <th className="px-3 py-3.5">Category</th>
                  <th className="px-3 py-3.5">Faculty</th>
                  <th className="px-3 py-3.5">Votes</th>
                  <th className="px-3 py-3.5">Published</th>
                  <th className="px-3 py-3.5">Active</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredItems.map((item) => {
                  const canDrag =
                    editable &&
                    categoryFilter === "all" &&
                    publishFilter === "all" &&
                    !search;

                  return (
                    <tr
                      key={item.id}
                      draggable={canDrag}
                      onDragStart={() => canDrag && setDraggedId(item.id)}
                      onDragOver={(e) => {
                        if (canDrag) e.preventDefault();
                      }}
                      onDrop={() => canDrag && handleDropOnRow(item.id)}
                      className={`transition-colors hover:bg-soft/75 ${
                        draggedId === item.id ? "bg-gold/10" : ""
                      }`}
                    >
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-ink tabular-nums w-6">
                            #{item.displayOrder}
                          </span>
                          {editable && canDrag && (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={reordering}
                                onClick={() => handleMoveStep(item.id, -1)}
                                aria-label={`Move ${item.fullName} up`}
                                className="cursor-pointer rounded border border-line px-1.5 py-0.5 text-[0.65rem] font-bold hover:border-black"
                              >
                                Up
                              </button>
                              <button
                                type="button"
                                disabled={reordering}
                                onClick={() => handleMoveStep(item.id, 1)}
                                aria-label={`Move ${item.fullName} down`}
                                className="cursor-pointer rounded border border-line px-1.5 py-0.5 text-[0.65rem] font-bold hover:border-black"
                              >
                                Down
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="relative h-14 w-11 overflow-hidden rounded-lg border border-line bg-soft">
                          {item.previewPhotoUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={item.previewPhotoUrl}
                              alt=""
                              className="h-full w-full object-cover object-top"
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center bg-amber-50 px-1 text-center text-[0.58rem] font-bold text-amber-900">
                              No photo
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <p className="font-bold text-sm text-ink">
                          {item.fullName}
                        </p>
                        <p className="text-[0.7rem] text-muted">
                          {item.registrationRef}
                        </p>
                      </td>
                      <td className="px-3 py-3 font-semibold text-ink">
                        {item.title}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <span className="rounded-full border border-gold/50 bg-gold/10 px-2.5 py-0.5 text-[0.7rem] font-bold text-ink">
                          {CONTESTANT_CATEGORY_LABELS[item.category]}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-muted whitespace-nowrap">
                        {item.faculty}
                      </td>
                      <td className="px-3 py-3 font-bold text-ink tabular-nums">
                        {item.cachedVotes}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        {editable ? (
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() =>
                              handleQuickPatch(item.id, {
                                isPublished: !item.isPublished,
                              })
                            }
                            className={`cursor-pointer rounded-full border px-3 py-1 text-[0.7rem] font-bold transition-colors ${
                              item.isPublished
                                ? "border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
                                : "border-line bg-soft text-muted hover:border-black hover:text-ink"
                            }`}
                          >
                            {item.isPublished ? "Published" : "Hidden"}
                          </button>
                        ) : (
                          <span className="font-semibold text-ink">
                            {item.isPublished ? "Published" : "Hidden"}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        {editable ? (
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() =>
                              handleQuickPatch(item.id, {
                                isActive: !item.isActive,
                              })
                            }
                            className={`cursor-pointer rounded-full border px-3 py-1 text-[0.7rem] font-bold transition-colors ${
                              item.isActive
                                ? "border-gold/60 bg-gold/15 text-ink"
                                : "border-rose-200 bg-rose-50 text-rose-800"
                            }`}
                          >
                            {item.isActive ? "Active" : "Paused"}
                          </button>
                        ) : (
                          <span>{item.isActive ? "Active" : "Paused"}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setEditingId(item.id)}
                          className="cursor-pointer rounded-full border border-line bg-white px-3.5 py-1.5 text-xs font-bold text-ink hover:border-black"
                        >
                          {editable ? "Edit / Photo" : "Preview"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editingContestant && (
        <ContestantEditorDrawer
          key={editingContestant.id}
          contestant={editingContestant}
          onClose={() => setEditingId(null)}
          onDataUpdated={(updated) => setData(updated)}
        />
      )}

      {editable && (
        <PromoteContestantModal
          key={initialPromotePersonId ?? (promoteOpen ? "open" : "closed")}
          isOpen={promoteOpen}
          eligiblePeople={data.eligiblePeople}
          initialPersonId={initialPromotePersonId}
          nextDisplayOrder={nextDisplayOrder}
          onClose={() => setPromoteOpen(false)}
          onPromoted={(updated) => setData(updated)}
        />
      )}
    </div>
  );
}
