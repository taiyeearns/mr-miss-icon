"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import AddNomineeModal from "@/components/admin/AddNomineeModal";
import { useAdminSession } from "@/components/admin/AdminSessionContext";
import NomineeEditorDrawer from "@/components/admin/NomineeEditorDrawer";
import { canEditContent, canManageSettings } from "@/lib/admin-permissions";
import type {
  AdminAwardNomineeRecord,
  AdminNomineesPageData,
} from "@/lib/admin/awards-shared";

export default function AdminNomineesClient({
  initialData,
  initialCategoryId,
  initialPromotePersonId,
}: {
  initialData: AdminNomineesPageData;
  initialCategoryId?: string | null;
  initialPromotePersonId?: string | null;
}) {
  const session = useAdminSession();
  const editable = canEditContent(session.role);
  const canToggleGlobal = canManageSettings(session.role);

  const [data, setData] = useState<AdminNomineesPageData>(initialData);
  const [categoryFilter, setCategoryFilter] = useState<string>(
    initialCategoryId &&
      initialData.categories.some((c) => c.id === initialCategoryId)
      ? initialCategoryId
      : "all"
  );
  const [publishFilter, setPublishFilter] = useState<
    "all" | "published" | "unpublished"
  >("all");
  const [search, setSearch] = useState("");
  const [addOpen, setAddOpen] = useState(
    Boolean(editable && initialPromotePersonId)
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [globalBusy, setGlobalBusy] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "error" | "success" | "warning";
    text: string;
  } | null>(null);

  const activeCategories = useMemo(
    () => data.categories.filter((c) => !c.isArchived),
    [data.categories]
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.items.filter((item) => {
      if (categoryFilter !== "all" && item.categoryId !== categoryFilter) {
        return false;
      }
      if (publishFilter === "published" && !item.isPublished) return false;
      if (publishFilter === "unpublished" && item.isPublished) return false;
      if (!q) return true;
      return (
        item.displayName.toLowerCase().includes(q) ||
        item.categoryName.toLowerCase().includes(q) ||
        (item.shortLine ?? "").toLowerCase().includes(q) ||
        (item.personFullName ?? "").toLowerCase().includes(q)
      );
    });
  }, [data.items, categoryFilter, publishFilter, search]);

  const handleToggleGlobalSwitch = async () => {
    if (!canToggleGlobal || globalBusy) return;
    setGlobalBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/nominees", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nomineesPublished: !data.nomineesPublished,
        }),
      });
      const payload = await res.json();
      if (!res.ok || !payload?.ok) {
        setFeedback({
          type: "error",
          text: payload?.error ?? "Unable to toggle global switch.",
        });
        return;
      }
      setData({
        items: payload.items,
        categories: payload.categories,
        people: payload.people,
        nomineesPublished: payload.nomineesPublished,
      });
      setFeedback({
        type: "success",
        text: payload.nomineesPublished
          ? "Global nominees switch enabled. Published categories are now visible publicly."
          : "Global nominees switch disabled. Public awards now show Nominees Coming Soon.",
      });
    } catch {
      setFeedback({ type: "error", text: "Network error toggling switch." });
    } finally {
      setGlobalBusy(false);
    }
  };

  const handleQuickPublishToggle = async (nom: AdminAwardNomineeRecord) => {
    if (!editable || busyId) return;
    setBusyId(nom.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/nominees/${nom.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublished: !nom.isPublished }),
      });
      const payload = await res.json();
      if (!res.ok || !payload?.ok) {
        setFeedback({
          type: "warning",
          text: payload?.error ?? "Unable to update nominee.",
        });
        return;
      }
      setData({
        items: payload.items,
        categories: payload.categories,
        people: payload.people,
        nomineesPublished: payload.nomineesPublished,
      });
    } catch {
      setFeedback({ type: "error", text: "Network error updating nominee." });
    } finally {
      setBusyId(null);
    }
  };

  const handleMoveInCategory = async (
    nominee: AdminAwardNomineeRecord,
    delta: -1 | 1
  ) => {
    if (!editable || reordering || categoryFilter === "all") return;
    const idx = filteredItems.findIndex((i) => i.id === nominee.id);
    const targetIdx = idx + delta;
    if (idx < 0 || targetIdx < 0 || targetIdx >= filteredItems.length) return;

    const copy = [...filteredItems];
    const [moved] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, moved);

    const payloadItems = copy.map((item, orderIdx) => ({
      id: item.id,
      displayOrder: orderIdx + 1,
    }));

    setReordering(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/nominees/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: payloadItems }),
      });
      const payload = await res.json();
      if (!res.ok || !payload?.ok) {
        setFeedback({
          type: "error",
          text: payload?.error ?? "Unable to save nominee order.",
        });
        return;
      }
      setData({
        items: payload.items,
        categories: payload.categories,
        people: payload.people,
        nomineesPublished: payload.nomineesPublished,
      });
    } catch {
      setFeedback({ type: "error", text: "Network error saving order." });
    } finally {
      setReordering(false);
    }
  };

  const editingNominee = useMemo(
    () => data.items.find((n) => n.id === editingId) ?? null,
    [data.items, editingId]
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[0.75rem] font-bold uppercase tracking-[0.26em] text-gold-deep">
            Awards Shortlist
          </p>
          <h1 className="mt-1 text-2xl font-bold text-ink sm:text-3xl">
            Award Nominees
          </h1>
          <p className="mt-1 text-sm text-muted">
            Nominees appear publicly only when the nominee is published, its
            category is published, and the global nominees switch is ON.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/admin/categories"
            className="rounded-full border border-line bg-white px-5 py-2.5 text-xs font-bold text-ink hover:border-black"
          >
            Categories
          </Link>
          {editable && (
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="cursor-pointer rounded-full bg-gold px-6 py-2.5 text-xs font-bold text-black hover:bg-gold-hi transition-colors"
            >
              Add nominee
            </button>
          )}
        </div>
      </div>

      {/* Global Switch Card */}
      <div
        className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border px-5 py-4 ${
          data.nomineesPublished
            ? "border-gold bg-black text-white"
            : "border-gold/50 bg-gold/10 text-ink"
        }`}
      >
        <div className="space-y-0.5">
          <p
            className={`text-xs font-bold uppercase tracking-[0.16em] ${
              data.nomineesPublished ? "text-gold" : "text-gold-deep"
            }`}
          >
            Global Award Nominees Switch
          </p>
          <p className="text-sm font-medium">
            {data.nomineesPublished
              ? "LIVE: Published categories and nominees show on the homepage."
              : "COMING SOON: Public awards section stays blurred until turned ON."}
          </p>
        </div>

        {canToggleGlobal ? (
          <button
            type="button"
            disabled={globalBusy}
            onClick={handleToggleGlobalSwitch}
            className={`cursor-pointer rounded-full px-5 py-2 text-xs font-bold transition-colors disabled:opacity-60 ${
              data.nomineesPublished
                ? "border border-white/30 bg-white text-black hover:bg-gold"
                : "bg-black text-white hover:bg-gold hover:text-black"
            }`}
          >
            {globalBusy
              ? "Updating..."
              : data.nomineesPublished
                ? "Turn OFF (Hide globally)"
                : "Turn ON (Publish awards)"}
          </button>
        ) : (
          <span className="rounded-full border border-line bg-white px-3 py-1 text-xs font-semibold text-ink">
            {data.nomineesPublished ? "ON" : "OFF"} (Super admin switch)
          </span>
        )}
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setCategoryFilter("all")}
          className={`cursor-pointer rounded-full border px-4 py-1.5 text-xs font-bold transition-colors ${
            categoryFilter === "all"
              ? "border-gold bg-gold text-black"
              : "border-line bg-white text-muted hover:border-black hover:text-ink"
          }`}
        >
          All categories ({data.items.length})
        </button>

        {activeCategories.map((cat) => {
          const count = data.items.filter((i) => i.categoryId === cat.id).length;
          const active = categoryFilter === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={`cursor-pointer inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors ${
                active
                  ? "border-gold bg-gold text-black"
                  : "border-line bg-white text-ink hover:border-black"
              }`}
            >
              <span>{cat.name}</span>
              <span className="text-[0.7rem] opacity-75">({count})</span>
              {!cat.isPublished && (
                <span className="rounded bg-black/10 px-1.5 py-0.5 text-[0.6rem]">
                  Hidden
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Search & Publish Filter */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-line bg-white p-4 sm:grid-cols-2">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search nominee name, brand, or category..."
          aria-label="Search nominees"
          className="w-full rounded-xl border border-line px-3.5 py-2 text-sm"
        />

        <select
          value={publishFilter}
          onChange={(e) =>
            setPublishFilter(
              e.target.value as "all" | "published" | "unpublished"
            )
          }
          aria-label="Filter nominees by published status"
          className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
        >
          <option value="all">All states</option>
          <option value="published">Published only</option>
          <option value="unpublished">Unpublished only</option>
        </select>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-900"
              : feedback.type === "warning"
                ? "border-amber-200 bg-amber-50 text-amber-950"
                : "border-emerald-200 bg-emerald-50 text-emerald-900"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Nominees Table */}
      <div className="overflow-hidden rounded-[22px] border border-line bg-white shadow-xs">
        {filteredItems.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <h2 className="text-lg font-bold text-ink">No nominees found</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted">
              {data.items.length > 0
                ? "Adjust your category filter or search query."
                : "Click Add nominee to promote a registered person or create an organisation / brand nominee."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-[920px] w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-line bg-soft text-[0.7rem] font-bold uppercase tracking-[0.14em] text-muted">
                  <th className="px-4 py-3.5">Order</th>
                  <th className="px-3 py-3.5">Image</th>
                  <th className="px-3 py-3.5">Display Name</th>
                  <th className="px-3 py-3.5">Category</th>
                  <th className="px-3 py-3.5">Type</th>
                  <th className="px-3 py-3.5">Short line</th>
                  <th className="px-3 py-3.5">Votes</th>
                  <th className="px-3 py-3.5">Published</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredItems.map((item) => (
                  <tr key={item.id} className="hover:bg-soft/75">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-ink tabular-nums w-6">
                          #{item.displayOrder}
                        </span>
                        {editable && categoryFilter !== "all" && !search && (
                          <div className="flex gap-1">
                            <button
                              type="button"
                              disabled={reordering}
                              onClick={() => handleMoveInCategory(item, -1)}
                              className="cursor-pointer rounded border border-line px-1.5 py-0.5 text-[0.65rem] font-bold hover:border-black"
                            >
                              Up
                            </button>
                            <button
                              type="button"
                              disabled={reordering}
                              onClick={() => handleMoveInCategory(item, 1)}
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
                            No image
                          </div>
                        )}
                      </div>
                    </td>

                    <td className="px-3 py-3">
                      <p className="text-sm font-bold text-ink">
                        {item.displayName}
                      </p>
                      {item.personFullName && (
                        <p className="text-[0.7rem] text-muted">
                          {item.personFullName} ({item.personRegistrationRef})
                        </p>
                      )}
                    </td>

                    <td className="px-3 py-3">
                      <span className="font-semibold text-ink">
                        {item.categoryName}
                      </span>
                      {!item.categoryIsPublished && (
                        <span className="ml-1.5 rounded bg-soft px-1.5 py-0.5 text-[0.64rem] font-semibold text-muted">
                          Category hidden
                        </span>
                      )}
                    </td>

                    <td className="px-3 py-3 whitespace-nowrap">
                      <span className="rounded-full border border-line bg-soft px-2.5 py-0.5 text-[0.68rem] font-semibold text-ink">
                        {item.isOrganisation ? "Organisation" : "Person"}
                      </span>
                    </td>

                    <td className="px-3 py-3 text-muted">
                      {item.shortLine || "-"}
                    </td>

                    <td className="px-3 py-3 font-bold text-ink tabular-nums">
                      {item.cachedVotes}
                    </td>

                    <td className="px-3 py-3 whitespace-nowrap">
                      {editable ? (
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => handleQuickPublishToggle(item)}
                          className={`cursor-pointer rounded-full border px-3 py-1 text-[0.7rem] font-bold transition-colors ${
                            item.isPublished
                              ? "border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
                              : "border-line bg-soft text-muted hover:border-black hover:text-ink"
                          }`}
                        >
                          {item.isPublished ? "Published" : "Hidden"}
                        </button>
                      ) : (
                        <span>{item.isPublished ? "Published" : "Hidden"}</span>
                      )}
                    </td>

                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setEditingId(item.id)}
                        className="cursor-pointer rounded-full border border-line bg-white px-3.5 py-1.5 text-xs font-bold text-ink hover:border-black"
                      >
                        {editable ? "Edit / Image" : "Preview"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editingNominee && (
        <NomineeEditorDrawer
          key={editingNominee.id}
          nominee={editingNominee}
          categories={data.categories}
          onClose={() => setEditingId(null)}
          onDataUpdated={(updated) => setData(updated)}
        />
      )}

      {editable && (
        <AddNomineeModal
          key={`${categoryFilter}-${initialPromotePersonId ?? (addOpen ? "open" : "closed")}`}
          isOpen={addOpen}
          categories={data.categories}
          people={data.people}
          initialCategoryId={
            categoryFilter !== "all" ? categoryFilter : initialCategoryId
          }
          initialPersonId={initialPromotePersonId}
          onClose={() => setAddOpen(false)}
          onSaved={(updated) => setData(updated)}
        />
      )}
    </div>
  );
}
