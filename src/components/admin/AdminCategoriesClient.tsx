"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useAdminSession } from "@/components/admin/AdminSessionContext";
import { canDeleteRecords, canEditContent } from "@/lib/admin-permissions";
import type {
  AdminAwardCategoryRecord,
  AdminCategoriesPageData,
} from "@/lib/admin/awards-shared";

export default function AdminCategoriesClient({
  initialData,
}: {
  initialData: AdminCategoriesPageData;
}) {
  const session = useAdminSession();
  const editable = canEditContent(session.role);
  const deletable = canDeleteRecords(session.role);

  const [data, setData] = useState<AdminCategoriesPageData>(initialData);
  const [search, setSearch] = useState("");
  const [showArchived, setShowArchived] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [creating, setCreating] = useState(false);

  const [editingCat, setEditingCat] =
    useState<AdminAwardCategoryRecord | null>(null);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editOrder, setEditOrder] = useState(1);
  const [savingEdit, setSavingEdit] = useState(false);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error" | "warning";
    text: string;
  } | null>(null);

  const activeItems = useMemo(
    () => data.items.filter((item) => !item.isArchived),
    [data.items]
  );

  const visibleItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.items.filter((item) => {
      if (!showArchived && item.isArchived) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.description ?? "").toLowerCase().includes(q)
      );
    });
  }, [data.items, showArchived, search]);

  const handleSeedStarters = async () => {
    if (!editable || seeding) return;
    setSeeding(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "seed_defaults" }),
      });
      const payload = await res.json();
      if (!res.ok || !payload?.ok) {
        setFeedback({
          type: "error",
          text: payload?.error ?? "Unable to load starter categories.",
        });
        return;
      }
      setData({
        items: payload.items,
        nomineesPublished: payload.nomineesPublished,
      });
      setFeedback({
        type: "success",
        text: "Loaded the 6 starter categories (kept unpublished until nominees are added).",
      });
    } catch {
      setFeedback({ type: "error", text: "Network error loading starters." });
    } finally {
      setSeeding(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editable || creating) return;
    setCreating(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          description: newDescription.trim(),
        }),
      });
      const payload = await res.json();
      if (!res.ok || !payload?.ok) {
        setFeedback({
          type: "error",
          text: payload?.error ?? "Unable to create category.",
        });
        return;
      }
      setData({
        items: payload.items,
        nomineesPublished: payload.nomineesPublished,
      });
      setNewName("");
      setNewDescription("");
      setCreateOpen(false);
      setFeedback({ type: "success", text: "Award category created." });
    } catch {
      setFeedback({ type: "error", text: "Network error creating category." });
    } finally {
      setCreating(false);
    }
  };

  const openEditModal = (cat: AdminAwardCategoryRecord) => {
    setEditingCat(cat);
    setEditName(cat.name);
    setEditDescription(cat.description ?? "");
    setEditOrder(cat.displayOrder);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editable || !editingCat || savingEdit) return;
    setSavingEdit(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/categories/${editingCat.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName.trim(),
          description: editDescription.trim(),
          displayOrder: editOrder,
        }),
      });
      const payload = await res.json();
      if (!res.ok || !payload?.ok) {
        setFeedback({
          type: "error",
          text: payload?.error ?? "Unable to save category.",
        });
        return;
      }
      setData({
        items: payload.items,
        nomineesPublished: payload.nomineesPublished,
      });
      setEditingCat(null);
      setFeedback({ type: "success", text: "Category updated." });
    } catch {
      setFeedback({ type: "error", text: "Network error saving category." });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleTogglePublish = async (cat: AdminAwardCategoryRecord) => {
    if (!editable || busyId) return;
    if (!cat.isPublished && cat.totalNominees === 0) {
      setFeedback({
        type: "warning",
        text: `Cannot publish "${cat.name}" with 0 nominees. Add at least one nominee in Award Nominees first.`,
      });
      return;
    }

    setBusyId(cat.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/categories/${cat.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublished: !cat.isPublished }),
      });
      const payload = await res.json();
      if (!res.ok || !payload?.ok) {
        setFeedback({
          type: "warning",
          text: payload?.error ?? "Unable to update category visibility.",
        });
        return;
      }
      setData({
        items: payload.items,
        nomineesPublished: payload.nomineesPublished,
      });
    } catch {
      setFeedback({ type: "error", text: "Network error updating category." });
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleArchive = async (cat: AdminAwardCategoryRecord) => {
    if (!editable || busyId) return;
    setBusyId(cat.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/categories/${cat.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isArchived: !cat.isArchived }),
      });
      const payload = await res.json();
      if (!res.ok || !payload?.ok) {
        setFeedback({
          type: "error",
          text: payload?.error ?? "Unable to archive category.",
        });
        return;
      }
      setData({
        items: payload.items,
        nomineesPublished: payload.nomineesPublished,
      });
    } catch {
      setFeedback({ type: "error", text: "Network error archiving category." });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (cat: AdminAwardCategoryRecord) => {
    if (!deletable || busyId) return;
    setBusyId(cat.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/categories/${cat.id}`, {
        method: "DELETE",
      });
      const payload = await res.json();
      if (!res.ok || !payload?.ok) {
        setFeedback({
          type: "warning",
          text:
            payload?.error ??
            "Cannot delete category. Archive it instead.",
        });
        return;
      }
      setData({
        items: payload.items,
        nomineesPublished: payload.nomineesPublished,
      });
      setFeedback({ type: "success", text: `Deleted "${cat.name}".` });
    } catch {
      setFeedback({ type: "error", text: "Network error deleting category." });
    } finally {
      setBusyId(null);
    }
  };

  const commitOrder = async (ordered: AdminAwardCategoryRecord[]) => {
    if (!editable || reordering) return;
    const payloadItems = ordered.map((item, idx) => ({
      id: item.id,
      displayOrder: idx + 1,
    }));

    setReordering(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/categories/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: payloadItems }),
      });
      const payload = await res.json();
      if (!res.ok || !payload?.ok) {
        setFeedback({
          type: "error",
          text: payload?.error ?? "Unable to save category order.",
        });
        return;
      }
      setData({
        items: payload.items,
        nomineesPublished: payload.nomineesPublished,
      });
    } catch {
      setFeedback({ type: "error", text: "Network error reordering." });
    } finally {
      setReordering(false);
    }
  };

  const handleMove = (id: string, delta: -1 | 1) => {
    const idx = activeItems.findIndex((c) => c.id === id);
    if (idx < 0) return;
    const target = idx + delta;
    if (target < 0 || target >= activeItems.length) return;
    const copy = [...activeItems];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    void commitOrder(copy);
  };

  const handleDropOn = (targetId: string) => {
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      return;
    }
    const from = activeItems.findIndex((c) => c.id === draggedId);
    const to = activeItems.findIndex((c) => c.id === targetId);
    setDraggedId(null);
    if (from < 0 || to < 0) return;
    const copy = [...activeItems];
    const [moved] = copy.splice(from, 1);
    copy.splice(to, 0, moved);
    void commitOrder(copy);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[0.75rem] font-bold uppercase tracking-[0.26em] text-gold-deep">
            The Icon Awards
          </p>
          <h1 className="mt-1 text-2xl font-bold text-ink sm:text-3xl">
            Award Categories
          </h1>
          <p className="mt-1 text-sm text-muted">
            Categories require at least one nominee to publish, and appear
            publicly only when the global nominees switch is also enabled.
          </p>
        </div>

        {editable && (
          <div className="flex flex-wrap gap-2.5">
            {data.items.length === 0 && (
              <button
                type="button"
                disabled={seeding}
                onClick={handleSeedStarters}
                className="cursor-pointer rounded-full border border-black bg-white px-5 py-2.5 text-xs font-bold text-ink hover:bg-soft disabled:opacity-60"
              >
                {seeding ? "Loading..." : "Load 6 starter categories"}
              </button>
            )}
            <button
              type="button"
              onClick={() => setCreateOpen((prev) => !prev)}
              className="cursor-pointer rounded-full bg-gold px-6 py-2.5 text-xs font-bold text-black hover:bg-gold-hi transition-colors"
            >
              {createOpen ? "Close form" : "New category"}
            </button>
          </div>
        )}
      </div>

      {/* Global Switch Status Banner */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs ${
          data.nomineesPublished
            ? "border-gold bg-black text-white"
            : "border-gold/45 bg-gold/10 text-ink"
        }`}
      >
        <div>
          <strong>Global Nominees Visibility:</strong>{" "}
          {data.nomineesPublished
            ? "ON (Published categories are live on the public site)"
            : "OFF (All award categories stay in Nominees Coming Soon until turned on)"}
        </div>
        <Link
          href="/admin/nominees"
          className={`font-bold underline ${
            data.nomineesPublished ? "text-gold-hi" : "hover:text-gold-deep"
          }`}
        >
          Manage nominees &amp; global switch
        </Link>
      </div>

      {/* Create Form */}
      {editable && createOpen && (
        <form
          onSubmit={handleCreate}
          className="rounded-2xl border border-gold/45 bg-white p-5 space-y-4 shadow-xs"
        >
          <h2 className="text-base font-bold text-ink">
            Create Award Category
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted">
                Category name *
              </label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Couture Designer of the Year"
                className="w-full rounded-xl border border-line px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted">
                Short description (optional)
              </label>
              <input
                type="text"
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="Shown internally or in award details"
                className="w-full rounded-xl border border-line px-3.5 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="cursor-pointer rounded-full border border-line px-4 py-2 text-xs font-semibold text-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="cursor-pointer rounded-full bg-gold px-6 py-2 text-xs font-bold text-black hover:bg-gold-hi disabled:opacity-60"
            >
              {creating ? "Creating..." : "Create category"}
            </button>
          </div>
        </form>
      )}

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

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white p-4">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search award categories..."
          aria-label="Search award categories"
          className="w-full max-w-sm rounded-xl border border-line px-3.5 py-2 text-sm"
        />

        <label className="flex items-center gap-2 text-xs font-semibold text-muted">
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(e) => setShowArchived(e.target.checked)}
          />
          Show archived categories
        </label>
      </div>

      {/* Categories Table */}
      <div className="overflow-hidden rounded-[22px] border border-line bg-white shadow-xs">
        {visibleItems.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <h2 className="text-lg font-bold text-ink">
              No award categories yet
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted">
              Click Load 6 starter categories or create a custom category above
              to start organizing Icon Award nominees.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-[840px] w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-line bg-soft text-[0.7rem] font-bold uppercase tracking-[0.14em] text-muted">
                  <th className="px-4 py-3.5">Order</th>
                  <th className="px-3 py-3.5">Category Name</th>
                  <th className="px-3 py-3.5">Nominees</th>
                  <th className="px-3 py-3.5">Total Votes</th>
                  <th className="px-3 py-3.5">Published</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {visibleItems.map((cat) => {
                  const canDrag = editable && !cat.isArchived && !search;
                  return (
                    <tr
                      key={cat.id}
                      draggable={canDrag}
                      onDragStart={() => canDrag && setDraggedId(cat.id)}
                      onDragOver={(e) => {
                        if (canDrag) e.preventDefault();
                      }}
                      onDrop={() => canDrag && handleDropOn(cat.id)}
                      className={`hover:bg-soft/75 ${
                        cat.isArchived ? "opacity-60" : ""
                      } ${draggedId === cat.id ? "bg-gold/10" : ""}`}
                    >
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-ink w-6 tabular-nums">
                            #{cat.displayOrder}
                          </span>
                          {editable && !cat.isArchived && !search && (
                            <div className="flex gap-1">
                              <button
                                type="button"
                                disabled={reordering}
                                onClick={() => handleMove(cat.id, -1)}
                                className="cursor-pointer rounded border border-line px-1.5 py-0.5 text-[0.65rem] font-bold hover:border-black"
                              >
                                Up
                              </button>
                              <button
                                type="button"
                                disabled={reordering}
                                onClick={() => handleMove(cat.id, 1)}
                                className="cursor-pointer rounded border border-line px-1.5 py-0.5 text-[0.65rem] font-bold hover:border-black"
                              >
                                Down
                              </button>
                            </div>
                          )}
                        </div>
                      </td>

                      <td className="px-3 py-3.5">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-ink">
                            {cat.name}
                          </span>
                          {cat.isArchived && (
                            <span className="rounded-full border border-line bg-soft px-2 py-0.5 text-[0.65rem] font-semibold text-muted">
                              Archived
                            </span>
                          )}
                        </div>
                        {cat.description && (
                          <p className="mt-0.5 text-muted">{cat.description}</p>
                        )}
                      </td>

                      <td className="px-3 py-3.5 whitespace-nowrap">
                        <span className="font-bold text-ink tabular-nums">
                          {cat.totalNominees}
                        </span>{" "}
                        <span className="text-muted">
                          ({cat.publishedNominees} published)
                        </span>
                      </td>

                      <td className="px-3 py-3.5 font-bold text-ink tabular-nums">
                        {cat.totalVotes}
                      </td>

                      <td className="px-3 py-3.5 whitespace-nowrap">
                        {editable ? (
                          <button
                            type="button"
                            disabled={busyId === cat.id || cat.isArchived}
                            onClick={() => handleTogglePublish(cat)}
                            className={`cursor-pointer rounded-full border px-3 py-1 text-[0.7rem] font-bold transition-colors disabled:opacity-50 ${
                              cat.isPublished
                                ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                                : "border-line bg-soft text-muted hover:border-black hover:text-ink"
                            }`}
                          >
                            {cat.isPublished ? "Published" : "Hidden"}
                          </button>
                        ) : (
                          <span>{cat.isPublished ? "Published" : "Hidden"}</span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            href={`/admin/nominees?category=${cat.id}`}
                            className="rounded-full border border-line px-3 py-1 text-xs font-semibold text-ink hover:border-black"
                          >
                            Nominees
                          </Link>
                          {editable && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditModal(cat)}
                                className="cursor-pointer rounded-full border border-line px-3 py-1 text-xs font-semibold text-ink hover:border-black"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                disabled={busyId === cat.id}
                                onClick={() => handleToggleArchive(cat)}
                                className="cursor-pointer rounded-full border border-line px-3 py-1 text-xs font-semibold text-muted hover:border-black hover:text-ink"
                              >
                                {cat.isArchived ? "Restore" : "Archive"}
                              </button>
                            </>
                          )}
                          {deletable && (
                            <button
                              type="button"
                              disabled={busyId === cat.id}
                              onClick={() => handleDelete(cat)}
                              className="cursor-pointer rounded-full border border-rose-200 px-3 py-1 text-xs font-semibold text-rose-800 hover:bg-rose-50"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit Modal */}
      {editingCat && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={`Edit ${editingCat.name}`}
        >
          <div
            className="absolute inset-0"
            onClick={() => setEditingCat(null)}
            aria-hidden="true"
          />
          <form
            onSubmit={handleSaveEdit}
            className="relative z-10 w-full max-w-[480px] rounded-[24px] bg-white p-6 space-y-4 shadow-2xl"
          >
            <h2 className="text-lg font-bold text-ink">Edit Category</h2>
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted">
                Name *
              </label>
              <input
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full rounded-xl border border-line px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted">
                Short description
              </label>
              <textarea
                rows={2}
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                className="w-full rounded-xl border border-line px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted">
                Display Order
              </label>
              <input
                type="number"
                min={0}
                value={editOrder}
                onChange={(e) =>
                  setEditOrder(Math.max(0, Number(e.target.value) || 0))
                }
                className="w-full rounded-xl border border-line px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingCat(null)}
                className="cursor-pointer rounded-full border border-line px-4 py-2 text-xs font-semibold text-muted"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="cursor-pointer rounded-full bg-gold px-6 py-2 text-xs font-bold text-black hover:bg-gold-hi disabled:opacity-60"
              >
                {savingEdit ? "Saving..." : "Save changes"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
