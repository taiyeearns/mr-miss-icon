"use client";

import { useState } from "react";
import type { ContestantCategory } from "@/types/database";
import type {
  AdminContestantsPageData,
  PromotablePersonOption,
} from "@/lib/admin/contestants-shared";

function inferCategory(interest: string): ContestantCategory {
  return interest === "contestant_mr" ? "mr_icon" : "miss_icon";
}

export default function PromoteContestantModal({
  isOpen,
  eligiblePeople,
  initialPersonId,
  nextDisplayOrder,
  onClose,
  onPromoted,
}: {
  isOpen: boolean;
  eligiblePeople: PromotablePersonOption[];
  initialPersonId?: string | null;
  nextDisplayOrder: number;
  onClose: () => void;
  onPromoted: (updated: AdminContestantsPageData) => void;
}) {
  const initialPerson =
    eligiblePeople.find((p) => p.id === initialPersonId) ??
    eligiblePeople[0] ??
    null;

  const [search, setSearch] = useState("");
  const [personId, setPersonId] = useState(initialPerson?.id ?? "");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<ContestantCategory>(
    initialPerson ? inferCategory(initialPerson.interest) : "miss_icon"
  );
  const [displayOrder, setDisplayOrder] = useState(nextDisplayOrder);
  const [isPublished, setIsPublished] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const filtered = eligiblePeople.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.fullName.toLowerCase().includes(q) ||
      p.registrationRef.toLowerCase().includes(q) ||
      p.faculty.toLowerCase().includes(q)
    );
  });

  const selectedPerson =
    eligiblePeople.find((p) => p.id === personId) ?? null;

  const handleSelectPerson = (nextId: string) => {
    setPersonId(nextId);
    const next = eligiblePeople.find((p) => p.id === nextId);
    if (next) {
      setCategory(inferCategory(next.interest));
      if (!next.hasPhoto) {
        setIsPublished(false);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    if (!personId) {
      setError("Select a person from the directory first.");
      return;
    }
    if (title.trim().length < 2) {
      setError("Enter a contestant title (for example, Miss Law).");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/contestants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          personId,
          title: title.trim(),
          category,
          displayOrder,
          isPublished,
          isActive: true,
        }),
      });
      const payload = await res.json();
      if (!res.ok || !payload?.ok) {
        setError(payload?.error ?? "Unable to promote person to contestant.");
        return;
      }

      onPromoted({
        items: payload.items,
        eligiblePeople: payload.eligiblePeople,
      });
      onClose();
    } catch {
      setError("Network error while promoting contestant.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Promote person to contestant"
    >
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />

      <div className="relative z-10 flex max-h-[90vh] w-full max-w-[580px] flex-col overflow-hidden rounded-[24px] bg-white text-ink shadow-2xl">
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <div>
            <p className="text-[0.72rem] font-bold uppercase tracking-[0.22em] text-gold-deep">
              Directory Promotion
            </p>
            <h2 className="mt-1 text-xl font-bold text-ink">
              Promote person to contestant
            </h2>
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
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-900">
              {error}
            </div>
          )}

          {eligiblePeople.length === 0 ? (
            <div className="rounded-2xl border border-line bg-soft p-6 text-center text-sm text-muted">
              Every person in the directory is already promoted, or no people
              exist yet. Add a person in People first.
            </div>
          ) : (
            <>
              <div>
                <label className="mb-1 block text-xs font-semibold text-muted">
                  Search directory
                </label>
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter by name, faculty, or ICON26-REG-..."
                  className="mb-2 w-full rounded-xl border border-line px-3 py-2 text-sm"
                />
                <label className="mb-1 block text-xs font-semibold text-muted">
                  Select person *
                </label>
                <select
                  required
                  value={personId}
                  onChange={(e) => handleSelectPerson(e.target.value)}
                  className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
                >
                  {filtered.map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.fullName} ({person.registrationRef}) -{" "}
                      {person.faculty}
                      {person.hasPhoto ? "" : " [No photo]"}
                    </option>
                  ))}
                </select>
              </div>

              {selectedPerson && !selectedPerson.hasPhoto && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                  <strong>Missing photo:</strong> {selectedPerson.fullName} has
                  no photo yet. You can promote them as unpublished now and
                  upload their portrait photo before publishing.
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-muted">
                    Contestant Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Miss Engineering or Mr Law"
                    className="w-full rounded-xl border border-line px-3 py-2"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-muted">
                    Category *
                  </label>
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as ContestantCategory)
                    }
                    className="w-full rounded-xl border border-line bg-white px-3 py-2"
                  >
                    <option value="miss_icon">Miss ICON</option>
                    <option value="mr_icon">Mr ICON</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-muted">
                    Display order
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={displayOrder}
                    onChange={(e) =>
                      setDisplayOrder(Math.max(0, Number(e.target.value) || 0))
                    }
                    className="w-full rounded-xl border border-line px-3 py-2"
                  />
                </div>
              </div>

              <label className="flex items-start gap-2.5 rounded-xl border border-line bg-soft p-3 text-xs text-ink">
                <input
                  type="checkbox"
                  checked={isPublished}
                  disabled={!selectedPerson?.hasPhoto}
                  onChange={(e) => setIsPublished(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  <strong>Publish immediately:</strong> copies their portrait
                  photo to public storage so they appear publicly whenever
                  contestant voting is open.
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
            {eligiblePeople.length > 0 && (
              <button
                type="submit"
                disabled={submitting}
                className="cursor-pointer rounded-full bg-gold px-6 py-2 text-xs font-bold text-black hover:bg-gold-hi disabled:opacity-60"
              >
                {submitting ? "Promoting..." : "Promote contestant"}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
