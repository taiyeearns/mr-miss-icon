"use client";

import { useState } from "react";
import { useAdminSession } from "@/components/admin/AdminSessionContext";
import { canManageSettings } from "@/lib/admin-permissions";
import type {
  AdminNomineesPageData,
  NomineePersonOption,
} from "@/lib/admin/awards-shared";
import { MAX_REGISTRATION_PHOTO_BYTES } from "@/lib/registration";

export default function AddNomineeModal({
  isOpen,
  categories,
  people,
  initialCategoryId,
  initialPersonId,
  onClose,
  onSaved,
}: {
  isOpen: boolean;
  categories: AdminNomineesPageData["categories"];
  people: NomineePersonOption[];
  initialCategoryId?: string | null;
  initialPersonId?: string | null;
  onClose: () => void;
  onSaved: (data: AdminNomineesPageData) => void;
}) {
  const session = useAdminSession();
  const isSuperAdmin = canManageSettings(session.role);

  const activeCategories = categories.filter((c) => !c.isArchived);
  const initialPerson =
    people.find((p) => p.id === initialPersonId) ?? people[0] ?? null;

  const [mode, setMode] = useState<"person" | "organisation">(
    initialPersonId ? "person" : people.length > 0 ? "person" : "organisation"
  );
  const [categoryId, setCategoryId] = useState(
    (initialCategoryId &&
      activeCategories.some((c) => c.id === initialCategoryId) &&
      initialCategoryId) ||
      activeCategories[0]?.id ||
      ""
  );
  const [personSearch, setPersonSearch] = useState("");
  const [personId, setPersonId] = useState(initialPerson?.id ?? "");
  const [contactPersonId, setContactPersonId] = useState("");
  const [displayName, setDisplayName] = useState(
    initialPerson?.fullName ?? ""
  );
  const [shortLine, setShortLine] = useState(initialPerson?.faculty ?? "");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [isPublished, setIsPublished] = useState(false);
  const [allowOverride, setAllowOverride] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const isOrganisation = mode === "organisation";
  const selectedPerson =
    people.find((p) => p.id === personId) ?? null;

  const existingElsewhere =
    !isOrganisation && selectedPerson
      ? selectedPerson.existingNomineeCategories.filter(
          (c) => c.categoryId !== categoryId
        )
      : [];

  const alreadyInSelected =
    !isOrganisation && selectedPerson
      ? selectedPerson.existingNomineeCategories.some(
          (c) => c.categoryId === categoryId
        )
      : false;

  const hasAnyPhoto = isOrganisation
    ? Boolean(photoFile)
    : Boolean(photoFile || selectedPerson?.hasPhoto);

  const filteredPeople = people.filter((p) => {
    const q = personSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      p.fullName.toLowerCase().includes(q) ||
      p.registrationRef.toLowerCase().includes(q) ||
      p.faculty.toLowerCase().includes(q)
    );
  });

  const handleSelectPerson = (nextId: string) => {
    setPersonId(nextId);
    setAllowOverride(false);
    const next = people.find((p) => p.id === nextId);
    if (next) {
      setDisplayName(next.fullName);
      setShortLine(next.faculty);
      if (!next.hasPhoto && !photoFile) {
        setIsPublished(false);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    if (!categoryId) {
      setError("Create or select an award category first.");
      return;
    }

    if (!isOrganisation && existingElsewhere.length > 0) {
      if (!isSuperAdmin) {
        setError(
          `${selectedPerson?.fullName} is already nominated in ${existingElsewhere
            .map((c) => c.categoryName)
            .join(", ")}. Only a super admin can override the one-category limit.`
        );
        return;
      }
      if (!allowOverride) {
        setError(
          "Confirm the super-admin override box below to assign this person to a second category."
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.set("categoryId", categoryId);
      formData.set("isOrganisation", isOrganisation ? "true" : "false");
      if (isOrganisation) {
        if (contactPersonId) formData.set("personId", contactPersonId);
        formData.set("displayName", displayName.trim());
      } else {
        formData.set("personId", personId);
        formData.set("displayName", displayName.trim());
      }
      formData.set("shortLine", shortLine.trim());
      formData.set("isPublished", isPublished ? "true" : "false");
      formData.set("allowMultipleCategories", allowOverride ? "true" : "false");
      if (photoFile) {
        formData.set("photo", photoFile);
      }

      const res = await fetch("/api/admin/nominees", {
        method: "POST",
        body: formData,
      });
      const payload = await res.json();
      if (!res.ok || !payload?.ok) {
        setError(payload?.error ?? "Unable to save nominee.");
        return;
      }

      onSaved({
        items: payload.items,
        categories: payload.categories,
        people: payload.people,
        nomineesPublished: payload.nomineesPublished,
      });
      onClose();
    } catch {
      setError("Network error while saving nominee.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Add award nominee"
    >
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />

      <div className="relative z-10 flex max-h-[92vh] w-full max-w-[620px] flex-col overflow-hidden rounded-[24px] bg-white text-ink shadow-2xl">
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <div>
            <p className="text-[0.72rem] font-bold uppercase tracking-[0.22em] text-gold-deep">
              Icon Awards Shortlist
            </p>
            <h2 className="mt-1 text-xl font-bold text-ink">Add award nominee</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex size-9 cursor-pointer items-center justify-center rounded-full border border-line text-muted hover:border-black hover:text-ink"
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

        <form
          onSubmit={handleSubmit}
          className="flex-1 space-y-4 overflow-y-auto px-6 py-5 text-sm"
        >
          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-2 rounded-xl border border-line bg-soft p-1">
            <button
              type="button"
              onClick={() => {
                setMode("person");
                setError(null);
              }}
              className={`cursor-pointer rounded-lg py-2 text-xs font-bold transition-colors ${
                !isOrganisation
                  ? "bg-white text-ink shadow-xs"
                  : "text-muted hover:text-ink"
              }`}
            >
              Promote a person
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("organisation");
                setDisplayName("");
                setShortLine("");
                setAllowOverride(false);
                setError(null);
              }}
              className={`cursor-pointer rounded-lg py-2 text-xs font-bold transition-colors ${
                isOrganisation
                  ? "bg-white text-ink shadow-xs"
                  : "text-muted hover:text-ink"
              }`}
            >
              Organisation / brand
            </button>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-900">
              {error}
            </div>
          )}

          {activeCategories.length === 0 ? (
            <div className="rounded-2xl border border-line bg-soft p-6 text-center text-sm text-muted">
              No active award categories exist yet. Create categories in Award
              Categories first.
            </div>
          ) : (
            <>
              <div>
                <label className="mb-1 block text-xs font-semibold text-muted">
                  Award Category *
                </label>
                <select
                  required
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full rounded-xl border border-line bg-white px-3 py-2"
                >
                  {activeCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              {!isOrganisation ? (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-muted">
                    Search directory person
                  </label>
                  <input
                    type="search"
                    value={personSearch}
                    onChange={(e) => setPersonSearch(e.target.value)}
                    placeholder="Filter by name, faculty, or ICON26-REG-..."
                    className="mb-2 w-full rounded-xl border border-line px-3 py-2"
                  />
                  <label className="mb-1 block text-xs font-semibold text-muted">
                    Select person *
                  </label>
                  <select
                    required
                    value={personId}
                    onChange={(e) => handleSelectPerson(e.target.value)}
                    className="w-full rounded-xl border border-line bg-white px-3 py-2"
                  >
                    {filteredPeople.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.fullName} ({p.registrationRef})
                        {p.existingNomineeCategories.length > 0
                          ? ` [In: ${p.existingNomineeCategories
                              .map((c) => c.categoryName)
                              .join(", ")}]`
                          : ""}
                      </option>
                    ))}
                  </select>

                  {alreadyInSelected && (
                    <div className="mt-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900">
                      This person is already nominated in the selected category.
                    </div>
                  )}

                  {existingElsewhere.length > 0 && (
                    <div className="mt-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950 space-y-2">
                      <p>
                        <strong>One-category limit warning:</strong>{" "}
                        {selectedPerson?.fullName} is already nominated in{" "}
                        <strong>
                          {existingElsewhere
                            .map((c) => c.categoryName)
                            .join(", ")}
                        </strong>
                        . One person can hold only one category at a time unless
                        a super admin overrides it.
                      </p>
                      {isSuperAdmin && (
                        <label className="flex items-center gap-2 font-bold text-ink">
                          <input
                            type="checkbox"
                            checked={allowOverride}
                            onChange={(e) => setAllowOverride(e.target.checked)}
                          />
                          Super admin override: allow second category assignment
                        </label>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-muted">
                    Optional contact person from People directory
                  </label>
                  <select
                    value={contactPersonId}
                    onChange={(e) => setContactPersonId(e.target.value)}
                    className="w-full rounded-xl border border-line bg-white px-3 py-2"
                  >
                    <option value="">No linked contact person</option>
                    {people.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.fullName} ({p.registrationRef})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-muted">
                    {isOrganisation
                      ? "Organisation / brand name *"
                      : "Display name *"}
                  </label>
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder={
                      isOrganisation
                        ? "e.g. Atelier Benin"
                        : "Nominee public display name"
                    }
                    className="w-full rounded-xl border border-line px-3 py-2"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-muted">
                    Short line (faculty, brand, or city)
                  </label>
                  <input
                    type="text"
                    value={shortLine}
                    onChange={(e) => setShortLine(e.target.value)}
                    placeholder="e.g. Benin City or Arts"
                    className="w-full rounded-xl border border-line px-3 py-2"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-muted">
                  {isOrganisation
                    ? "Logo or photo upload (JPG, PNG, WebP, max 5 MB)"
                    : "Custom nominee photo (optional, defaults to person's photo)"}
                </label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    const f = e.target.files?.[0] ?? null;
                    if (f && f.size > MAX_REGISTRATION_PHOTO_BYTES) {
                      setError("Photo must be 5 MB or smaller.");
                      e.target.value = "";
                      setPhotoFile(null);
                      return;
                    }
                    setPhotoFile(f);
                  }}
                  className="w-full rounded-xl border border-line px-3 py-1.5 text-xs"
                />
              </div>

              <label className="flex items-start gap-2.5 rounded-xl border border-line bg-soft p-3 text-xs text-ink">
                <input
                  type="checkbox"
                  checked={isPublished}
                  disabled={!hasAnyPhoto}
                  onChange={(e) => setIsPublished(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  <strong>Publish nominee immediately:</strong>{" "}
                  {hasAnyPhoto
                    ? "copies image to public storage and includes them when both this category and the global switch are live."
                    : "upload a photo or logo first before publishing."}
                </span>
              </label>
            </>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-full border border-line px-5 py-2 text-xs font-semibold text-muted hover:text-ink"
            >
              Cancel
            </button>
            {activeCategories.length > 0 && (
              <button
                type="submit"
                disabled={submitting || alreadyInSelected}
                className="cursor-pointer rounded-full bg-gold px-6 py-2 text-xs font-bold text-black hover:bg-gold-hi disabled:opacity-60"
              >
                {submitting ? "Saving..." : "Save nominee"}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
