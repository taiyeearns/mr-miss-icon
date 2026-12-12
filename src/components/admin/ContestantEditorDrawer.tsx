"use client";

import { useEffect, useState } from "react";
import type { ContestantCategory } from "@/types/database";
import { useAdminSession } from "@/components/admin/AdminSessionContext";
import { canDeleteRecords, canEditContent } from "@/lib/admin-permissions";
import {
  CONTESTANT_CATEGORY_LABELS,
  type AdminContestantRecord,
  type AdminContestantsPageData,
} from "@/lib/admin/contestants-shared";
import { formatAdminDate } from "@/lib/admin/people-shared";
import { MAX_REGISTRATION_PHOTO_BYTES } from "@/lib/registration";

export default function ContestantEditorDrawer({
  contestant,
  onClose,
  onDataUpdated,
}: {
  contestant: AdminContestantRecord;
  onClose: () => void;
  onDataUpdated: (data: AdminContestantsPageData) => void;
}) {
  const session = useAdminSession();
  const editable = canEditContent(session.role);
  const deletable = canDeleteRecords(session.role);

  const [title, setTitle] = useState(contestant.title);
  const [category, setCategory] = useState<ContestantCategory>(
    contestant.category
  );
  const [displayOrder, setDisplayOrder] = useState(contestant.displayOrder);
  const [isPublished, setIsPublished] = useState(contestant.isPublished);
  const [isActive, setIsActive] = useState(contestant.isActive);

  const [imgDimensions, setImgDimensions] = useState<{
    w: number;
    h: number;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [adjustments, setAdjustments] = useState<
    {
      id: string;
      quantityDelta: number;
      reason: string;
      adminName: string;
      createdAt: string;
    }[]
  >([]);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetch(
      `/api/admin/vote-adjustments?targetType=contestant&targetId=${encodeURIComponent(
        contestant.id
      )}`
    )
      .then((res) => res.json())
      .then((payload) => {
        if (active && payload?.ok && Array.isArray(payload.items)) {
          setAdjustments(payload.items);
        }
      })
      .catch(() => {
        // Ignore transient history fetch errors
      });
    return () => {
      active = false;
    };
  }, [contestant.id]);

  const isSmallPhoto =
    imgDimensions !== null && (imgDimensions.w < 600 || imgDimensions.h < 800);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editable || saving) return;
    setSaving(true);
    setFeedback(null);

    try {
      const res = await fetch(`/api/admin/contestants/${contestant.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          category,
          displayOrder,
          isPublished,
          isActive,
        }),
      });
      const payload = await res.json();
      if (!res.ok || !payload?.ok) {
        setFeedback({
          type: "error",
          text: payload?.error ?? "Unable to save contestant updates.",
        });
        return;
      }
      onDataUpdated({
        items: payload.items,
        eligiblePeople: payload.eligiblePeople,
      });
      setFeedback({ type: "success", text: "Contestant updated." });
    } catch {
      setFeedback({ type: "error", text: "Network error while saving." });
    } finally {
      setSaving(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !editable || uploading) return;

    if (file.size > MAX_REGISTRATION_PHOTO_BYTES) {
      setFeedback({
        type: "error",
        text: "Photo must be 5 MB or smaller.",
      });
      return;
    }

    setUploading(true);
    setFeedback(null);
    setImgDimensions(null);
    try {
      const formData = new FormData();
      formData.set("photo", file);
      const res = await fetch(`/api/admin/contestants/${contestant.id}`, {
        method: "PATCH",
        body: formData,
      });
      const payload = await res.json();
      if (!res.ok || !payload?.ok) {
        setFeedback({
          type: "error",
          text: payload?.error ?? "Unable to upload contestant photo.",
        });
        return;
      }
      onDataUpdated({
        items: payload.items,
        eligiblePeople: payload.eligiblePeople,
      });
      setFeedback({ type: "success", text: "Contestant photo updated." });
    } catch {
      setFeedback({
        type: "error",
        text: "Network error while uploading photo.",
      });
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async () => {
    if (!deletable || deleting) return;
    setDeleting(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/contestants/${contestant.id}`, {
        method: "DELETE",
      });
      const payload = await res.json();
      if (!res.ok || !payload?.ok) {
        setFeedback({
          type: "error",
          text: payload?.error ?? "Unable to remove contestant.",
        });
        return;
      }
      onDataUpdated({
        items: payload.items,
        eligiblePeople: payload.eligiblePeople,
      });
      onClose();
    } catch {
      setFeedback({ type: "error", text: "Network error removing contestant." });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`Edit contestant ${contestant.fullName}`}
    >
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />

      <div className="relative z-10 flex h-full w-full max-w-[580px] flex-col bg-white text-ink shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold-deep">
              {CONTESTANT_CATEGORY_LABELS[contestant.category]} ·{" "}
              {contestant.registrationRef}
            </p>
            <h2 className="mt-1 text-2xl font-bold text-ink">
              {contestant.fullName}
            </h2>
            <p className="text-xs text-muted">
              {contestant.faculty} · {contestant.department} · Level{" "}
              {contestant.level}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-line text-muted hover:border-black hover:text-ink"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6 text-sm">
          {feedback && (
            <div
              className={`rounded-xl border px-4 py-3 text-sm font-medium ${
                feedback.type === "error"
                  ? "border-rose-200 bg-rose-50 text-rose-900"
                  : "border-emerald-200 bg-emerald-50 text-emerald-900"
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* 3:4 Card Crop Preview & Photo Upload */}
          <div className="rounded-2xl border border-line bg-soft p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <span className="text-xs font-bold uppercase tracking-[0.16em] text-muted">
                Public Card Preview (3:4 crop)
              </span>
              {imgDimensions && (
                <span className="text-xs text-muted tabular-nums">
                  {imgDimensions.w} × {imgDimensions.h}px
                </span>
              )}
            </div>

            <div className="mx-auto max-w-[240px] rounded-[22px] border border-line bg-white p-3 pb-4 shadow-xs">
              <div className="relative aspect-[3/4] w-full overflow-hidden rounded-[14px] bg-soft">
                {contestant.previewPhotoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={contestant.previewPhotoUrl}
                    alt={`3 by 4 crop preview for ${contestant.fullName}`}
                    onLoad={(e) => {
                      setImgDimensions({
                        w: e.currentTarget.naturalWidth,
                        h: e.currentTarget.naturalHeight,
                      });
                    }}
                    className="h-full w-full object-cover object-top"
                  />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center p-4 text-center text-xs text-muted">
                    <strong className="text-ink">No photo uploaded</strong>
                    <span className="mt-1">Required to publish card</span>
                  </div>
                )}
              </div>
              <div className="px-1.5 pt-3">
                <p className="text-[0.68rem] font-bold uppercase tracking-[0.22em] text-gold-deep">
                  {title || contestant.title}
                </p>
                <p className="font-display mt-1 text-lg text-ink">
                  {contestant.fullName}
                </p>
              </div>
            </div>

            {isSmallPhoto && (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                <strong>Small photo warning:</strong> Image resolution is{" "}
                {imgDimensions.w} × {imgDimensions.h}px. For crisp public
                contestant cards, upload at least 600 × 800px.
              </div>
            )}

            {editable && (
              <div className="mt-4 flex flex-col items-center gap-2">
                <label className="inline-flex cursor-pointer items-center rounded-full border border-black bg-black px-5 py-2 text-xs font-bold text-white hover:border-gold hover:bg-gold hover:text-black transition-colors">
                  {uploading
                    ? "Uploading photo..."
                    : contestant.hasAnyPhoto
                      ? "Upload / replace portrait photo"
                      : "Upload portrait photo"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={uploading}
                    onChange={handlePhotoUpload}
                    className="sr-only"
                  />
                </label>
                <p className="text-[0.72rem] text-muted">
                  JPG, PNG, or WebP, max 5 MB. Published photos copy to public
                  storage automatically.
                </p>
              </div>
            )}
          </div>

          {/* Settings Form */}
          <form
            onSubmit={handleSave}
            className="rounded-2xl border border-line p-5 space-y-4"
          >
            <h3 className="text-sm font-bold text-ink">Contestant Settings</h3>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-muted">
                  Contestant Title *
                </label>
                <input
                  type="text"
                  required
                  disabled={!editable}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-xl border border-line px-3 py-2 disabled:bg-soft"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-muted">
                  Category
                </label>
                <select
                  disabled={!editable}
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as ContestantCategory)
                  }
                  className="w-full rounded-xl border border-line bg-white px-3 py-2 disabled:bg-soft"
                >
                  <option value="miss_icon">Miss ICON</option>
                  <option value="mr_icon">Mr ICON</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-muted">
                  Display Order
                </label>
                <input
                  type="number"
                  min={0}
                  disabled={!editable}
                  value={displayOrder}
                  onChange={(e) =>
                    setDisplayOrder(Math.max(0, Number(e.target.value) || 0))
                  }
                  className="w-full rounded-xl border border-line px-3 py-2 disabled:bg-soft"
                />
              </div>
            </div>

            <div className="space-y-2.5 pt-1">
              <label className="flex items-start gap-2.5 rounded-xl border border-line bg-soft p-3 text-xs text-ink">
                <input
                  type="checkbox"
                  disabled={!editable || !contestant.hasAnyPhoto}
                  checked={isPublished}
                  onChange={(e) => setIsPublished(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  <strong>Published:</strong> visible on the public site when
                  contestant voting is open. Unpublishing hides the card while
                  keeping the person record and vote history intact.
                </span>
              </label>

              <label className="flex items-start gap-2.5 rounded-xl border border-line bg-soft p-3 text-xs text-ink">
                <input
                  type="checkbox"
                  disabled={!editable}
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  <strong>Active competitor:</strong> eligible to receive votes
                  while voting is open.
                </span>
              </label>
            </div>

            {editable && (
              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={saving}
                  className="cursor-pointer rounded-full bg-gold px-6 py-2 text-xs font-bold text-black hover:bg-gold-hi disabled:opacity-60"
                >
                  {saving ? "Saving..." : "Save changes"}
                </button>
              </div>
            )}
          </form>

          <div className="rounded-2xl border border-line p-4 text-xs text-muted space-y-2">
            <p>
              <strong className="text-ink">Cached votes:</strong>{" "}
              {contestant.cachedVotes}
            </p>
            <p>
              <strong className="text-ink">Promoted:</strong>{" "}
              {formatAdminDate(contestant.promotedAt)}
              {contestant.promotedByName
                ? ` by ${contestant.promotedByName}`
                : ""}
            </p>
            {adjustments.length > 0 && (
              <div className="pt-2 border-t border-line">
                <p className="font-bold text-ink mb-1">
                  Manual vote adjustments
                </p>
                <ul className="space-y-1">
                  {adjustments.map((adj) => (
                    <li key={adj.id}>
                      <span className="font-semibold text-ink">
                        {adj.quantityDelta > 0 ? "+" : ""}
                        {adj.quantityDelta} votes
                      </span>{" "}
                      ({adj.reason}) by {adj.adminName} on{" "}
                      {formatAdminDate(adj.createdAt)}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {deletable && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-xs font-bold text-rose-900">
                    Remove contestant entry (Super admin)
                  </h3>
                  <p className="text-[0.72rem] text-rose-800">
                    Keeps the People record. Blocked if vote transactions exist;
                    use Unpublish instead.
                  </p>
                </div>

                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="cursor-pointer rounded-full border border-rose-300 bg-white px-4 py-1.5 text-xs font-bold text-rose-800 hover:bg-rose-100"
                  >
                    Remove
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="cursor-pointer rounded-full border border-line bg-white px-3 py-1.5 text-xs font-semibold text-ink"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={handleDelete}
                      className="cursor-pointer rounded-full bg-rose-700 px-4 py-1.5 text-xs font-bold text-white hover:bg-rose-800 disabled:opacity-60"
                    >
                      {deleting ? "Removing..." : "Confirm remove"}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
