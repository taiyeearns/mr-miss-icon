"use client";

import { useState } from "react";
import { useAdminSession } from "@/components/admin/AdminSessionContext";
import {
  canDeleteRecords,
  canEditContent,
  canManageSettings,
} from "@/lib/admin-permissions";
import type {
  AdminAwardNomineeRecord,
  AdminNomineesPageData,
} from "@/lib/admin/awards-shared";
import { MAX_REGISTRATION_PHOTO_BYTES } from "@/lib/registration";

export default function NomineeEditorDrawer({
  nominee,
  categories,
  onClose,
  onDataUpdated,
}: {
  nominee: AdminAwardNomineeRecord;
  categories: AdminNomineesPageData["categories"];
  onClose: () => void;
  onDataUpdated: (data: AdminNomineesPageData) => void;
}) {
  const session = useAdminSession();
  const editable = canEditContent(session.role);
  const isSuperAdmin = canManageSettings(session.role);
  const deletable = canDeleteRecords(session.role);

  const activeCategories = categories.filter((c) => !c.isArchived);

  const [displayName, setDisplayName] = useState(nominee.displayName);
  const [shortLine, setShortLine] = useState(nominee.shortLine ?? "");
  const [categoryId, setCategoryId] = useState(nominee.categoryId);
  const [displayOrder, setDisplayOrder] = useState(nominee.displayOrder);
  const [isPublished, setIsPublished] = useState(nominee.isPublished);
  const [allowOverride, setAllowOverride] = useState(false);
  const [requiresOverridePrompt, setRequiresOverridePrompt] = useState(false);

  const [imgDimensions, setImgDimensions] = useState<{
    w: number;
    h: number;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error" | "warning";
    text: string;
  } | null>(null);

  const isSmallPhoto =
    imgDimensions !== null && (imgDimensions.w < 400 || imgDimensions.h < 400);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editable || saving) return;
    setSaving(true);
    setFeedback(null);

    try {
      const res = await fetch(`/api/admin/nominees/${nominee.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: displayName.trim(),
          shortLine: shortLine.trim(),
          categoryId,
          displayOrder,
          isPublished,
          allowMultipleCategories: allowOverride,
        }),
      });
      const payload = await res.json();
      if (!res.ok || !payload?.ok) {
        if (payload?.requiresOverride) {
          setRequiresOverridePrompt(true);
        }
        setFeedback({
          type: payload?.requiresOverride ? "warning" : "error",
          text: payload?.error ?? "Unable to save nominee changes.",
        });
        return;
      }

      setRequiresOverridePrompt(false);
      onDataUpdated({
        items: payload.items,
        categories: payload.categories,
        people: payload.people,
        nomineesPublished: payload.nomineesPublished,
      });
      setFeedback({ type: "success", text: "Nominee updated." });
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
      setFeedback({ type: "error", text: "Photo must be 5 MB or smaller." });
      return;
    }

    setUploading(true);
    setFeedback(null);
    setImgDimensions(null);
    try {
      const formData = new FormData();
      formData.set("photo", file);
      const res = await fetch(`/api/admin/nominees/${nominee.id}`, {
        method: "PATCH",
        body: formData,
      });
      const payload = await res.json();
      if (!res.ok || !payload?.ok) {
        setFeedback({
          type: "error",
          text: payload?.error ?? "Unable to upload nominee image.",
        });
        return;
      }

      onDataUpdated({
        items: payload.items,
        categories: payload.categories,
        people: payload.people,
        nomineesPublished: payload.nomineesPublished,
      });
      setFeedback({ type: "success", text: "Nominee image updated." });
    } catch {
      setFeedback({ type: "error", text: "Network error uploading image." });
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async () => {
    if (!deletable || deleting) return;
    setDeleting(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/nominees/${nominee.id}`, {
        method: "DELETE",
      });
      const payload = await res.json();
      if (!res.ok || !payload?.ok) {
        setFeedback({
          type: "error",
          text: payload?.error ?? "Unable to remove nominee.",
        });
        return;
      }

      onDataUpdated({
        items: payload.items,
        categories: payload.categories,
        people: payload.people,
        nomineesPublished: payload.nomineesPublished,
      });
      onClose();
    } catch {
      setFeedback({ type: "error", text: "Network error deleting nominee." });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`Edit nominee ${nominee.displayName}`}
    >
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />

      <div className="relative z-10 flex h-full w-full max-w-[560px] flex-col bg-white text-ink shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold-deep">
              {nominee.isOrganisation ? "Organisation / Brand" : "Person Nominee"}{" "}
              · {nominee.categoryName}
            </p>
            <h2 className="mt-1 text-2xl font-bold text-ink">
              {nominee.displayName}
            </h2>
            {nominee.personFullName && (
              <p className="text-xs text-muted">
                Linked contact: {nominee.personFullName} (
                {nominee.personRegistrationRef})
              </p>
            )}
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
              className={`rounded-xl border px-4 py-3 text-xs font-medium ${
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

          {/* Nominee Preview & Photo/Logo Upload */}
          <div className="rounded-2xl border border-line bg-soft p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="text-xs font-bold uppercase tracking-[0.16em] text-muted">
                Award Card Preview (4:5)
              </span>
              {imgDimensions && (
                <span className="text-xs text-muted tabular-nums">
                  {imgDimensions.w} × {imgDimensions.h}px
                </span>
              )}
            </div>

            <div className="mx-auto w-[156px]">
              <div className="relative h-[195px] w-[156px] overflow-hidden rounded-[14px] border border-line bg-white">
                {nominee.previewPhotoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={nominee.previewPhotoUrl}
                    alt={nominee.displayName}
                    onLoad={(e) => {
                      setImgDimensions({
                        w: e.currentTarget.naturalWidth,
                        h: e.currentTarget.naturalHeight,
                      });
                    }}
                    className="h-full w-full object-cover object-top"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center p-3 text-center text-xs text-muted">
                    No photo / logo yet
                  </div>
                )}
              </div>
              <p className="mt-2 font-semibold text-ink text-sm">
                {displayName || nominee.displayName}
              </p>
              {(shortLine || nominee.shortLine) && (
                <p className="text-xs text-muted">
                  {shortLine || nominee.shortLine}
                </p>
              )}
            </div>

            {isSmallPhoto && (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                <strong>Small photo warning:</strong> Resolution is{" "}
                {imgDimensions.w} × {imgDimensions.h}px.
              </div>
            )}

            {editable && (
              <div className="mt-4 flex justify-center">
                <label className="inline-flex cursor-pointer items-center rounded-full border border-black bg-black px-5 py-2 text-xs font-bold text-white hover:border-gold hover:bg-gold hover:text-black transition-colors">
                  {uploading
                    ? "Uploading..."
                    : nominee.hasAnyPhoto
                      ? "Upload / replace image"
                      : "Upload photo or logo"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={uploading}
                    onChange={handlePhotoUpload}
                    className="sr-only"
                  />
                </label>
              </div>
            )}
          </div>

          {/* Fields */}
          <form
            onSubmit={handleSave}
            className="rounded-2xl border border-line p-5 space-y-4"
          >
            <h3 className="text-sm font-bold text-ink">Nominee Settings</h3>

            <div>
              <label className="mb-1 block text-xs font-semibold text-muted">
                Display Name *
              </label>
              <input
                type="text"
                required
                disabled={!editable}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full rounded-xl border border-line px-3 py-2 disabled:bg-soft"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-muted">
                Category
              </label>
              <select
                disabled={!editable}
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setRequiresOverridePrompt(false);
                }}
                className="w-full rounded-xl border border-line bg-white px-3 py-2 disabled:bg-soft"
              >
                {activeCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            {requiresOverridePrompt && isSuperAdmin && (
              <label className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-bold text-amber-950">
                <input
                  type="checkbox"
                  checked={allowOverride}
                  onChange={(e) => setAllowOverride(e.target.checked)}
                />
                Super admin override: confirm category reassignment
              </label>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-muted">
                  Short line
                </label>
                <input
                  type="text"
                  disabled={!editable}
                  value={shortLine}
                  onChange={(e) => setShortLine(e.target.value)}
                  className="w-full rounded-xl border border-line px-3 py-2 disabled:bg-soft"
                />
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

            <label className="flex items-start gap-2.5 rounded-xl border border-line bg-soft p-3 text-xs text-ink">
              <input
                type="checkbox"
                disabled={!editable || !nominee.hasAnyPhoto}
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                <strong>Published:</strong> shown publicly when both this
                category and the global nominees switch are enabled.
              </span>
            </label>

            {editable && (
              <div className="flex justify-end">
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

          {deletable && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-xs font-bold text-rose-900">
                    Remove nominee (Super admin)
                  </h3>
                  <p className="text-[0.72rem] text-rose-800">
                    Blocked if votes exist; unpublish instead.
                  </p>
                </div>

                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="cursor-pointer rounded-full border border-rose-300 bg-white px-4 py-1.5 text-xs font-bold text-rose-800"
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
                      className="cursor-pointer rounded-full bg-rose-700 px-4 py-1.5 text-xs font-bold text-white"
                    >
                      {deleting ? "Removing..." : "Confirm"}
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
