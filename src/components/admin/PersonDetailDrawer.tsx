"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type {
  ContestantCategory,
  RegistrationInterest,
  RegistrationStatus,
} from "@/types/database";
import { useAdminSession } from "@/components/admin/AdminSessionContext";
import { canDeleteRecords, canEditContent } from "@/lib/admin-permissions";
import {
  formatAdminDate,
  formatWhatsAppUrl,
  INTEREST_LABELS,
  SOURCE_LABELS,
  STATUS_BADGE_CLASSES,
  STATUS_LABELS,
  type AdminAuditEntry,
  type AdminPersonRecord,
} from "@/lib/admin/people-shared";
import {
  MAX_REGISTRATION_PHOTO_BYTES,
  REGISTRATION_INTEREST_OPTIONS,
  REGISTRATION_LEVEL_OPTIONS,
  UNIBEN_FACULTIES,
} from "@/lib/registration";

export default function PersonDetailDrawer({
  personId,
  initialPerson,
  onClose,
  onUpdated,
  onDeleted,
}: {
  personId: string | null;
  initialPerson: AdminPersonRecord | null;
  onClose: () => void;
  onUpdated: (updated: AdminPersonRecord) => void;
  onDeleted: (deletedId: string) => void;
}) {
  const session = useAdminSession();
  const editable = canEditContent(session.role);
  const deletable = canDeleteRecords(session.role);

  const [person, setPerson] = useState<AdminPersonRecord | null>(initialPerson);
  const [history, setHistory] = useState<AdminAuditEntry[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(Boolean(personId));

  const [status, setStatus] = useState<RegistrationStatus>(
    initialPerson?.status ?? "new"
  );
  const [adminNotes, setAdminNotes] = useState(
    initialPerson?.adminNotes ?? ""
  );
  const [savingNotes, setSavingNotes] = useState(false);

  const [isEditingFields, setIsEditingFields] = useState(false);
  const [fullName, setFullName] = useState(initialPerson?.fullName ?? "");
  const [email, setEmail] = useState(initialPerson?.email ?? "");
  const [phone, setPhone] = useState(initialPerson?.phone ?? "");
  const [whatsappSameAsPhone, setWhatsappSameAsPhone] = useState(
    initialPerson?.whatsappSameAsPhone ?? false
  );
  const [whatsappNumber, setWhatsappNumber] = useState(
    initialPerson?.whatsappNumber ?? ""
  );
  const [faculty, setFaculty] = useState(initialPerson?.faculty ?? "");
  const [department, setDepartment] = useState(initialPerson?.department ?? "");
  const [level, setLevel] = useState(initialPerson?.level ?? "");
  const [instagramHandle, setInstagramHandle] = useState(
    initialPerson?.instagramHandle ?? ""
  );
  const [interest, setInterest] = useState<RegistrationInterest>(
    initialPerson?.interest ?? "attendee"
  );
  const [note, setNote] = useState(initialPerson?.note ?? "");
  const [savingFields, setSavingFields] = useState(false);

  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [promoteOpen, setPromoteOpen] = useState(false);
  const [promoteTitle, setPromoteTitle] = useState("");
  const [promoteCategory, setPromoteCategory] = useState<ContestantCategory>(
    initialPerson?.interest === "contestant_mr" ? "mr_icon" : "miss_icon"
  );
  const [promotePublish, setPromotePublish] = useState(false);
  const [promoting, setPromoting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const syncFormState = (record: AdminPersonRecord) => {
    setPerson(record);
    setStatus(record.status);
    setAdminNotes(record.adminNotes ?? "");
    setFullName(record.fullName);
    setEmail(record.email);
    setPhone(record.phone);
    setWhatsappSameAsPhone(record.whatsappSameAsPhone);
    setWhatsappNumber(record.whatsappNumber);
    setFaculty(record.faculty);
    setDepartment(record.department);
    setLevel(record.level);
    setInstagramHandle(record.instagramHandle ?? "");
    setInterest(record.interest);
    setNote(record.note ?? "");
  };

  useEffect(() => {
    if (!personId) return;

    let active = true;
    fetch(`/api/admin/people/${personId}`)
      .then((res) => res.json())
      .then((payload) => {
        if (!active || !payload?.ok || !payload.person) return;
        syncFormState(payload.person);
        setHistory(Array.isArray(payload.history) ? payload.history : []);
      })
      .catch(() => {
        // Ignore transient detail fetch errors
      })
      .finally(() => {
        if (active) setLoadingDetail(false);
      });

    return () => {
      active = false;
    };
  }, [personId]);

  useEffect(() => {
    if (!personId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [personId, onClose]);

  if (!personId || !person) {
    return null;
  }

  const waUrl = formatWhatsAppUrl(person.whatsappClean);

  const handleSaveStatusAndNotes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editable || savingNotes) return;
    setSavingNotes(true);
    setFeedback(null);

    try {
      const res = await fetch(`/api/admin/people/${person.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, adminNotes }),
      });
      const payload = await res.json();
      if (!res.ok || !payload?.ok || !payload.person) {
        setFeedback({
          type: "error",
          text: payload?.error ?? "Unable to save updates.",
        });
        return;
      }
      syncFormState(payload.person);
      setHistory(payload.history ?? []);
      onUpdated(payload.person);
      setFeedback({ type: "success", text: "Status and notes saved." });
    } catch {
      setFeedback({ type: "error", text: "Network error while saving." });
    } finally {
      setSavingNotes(false);
    }
  };

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editable || savingFields) return;
    setSavingFields(true);
    setFeedback(null);

    try {
      const res = await fetch(`/api/admin/people/${person.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          phone,
          whatsappSameAsPhone,
          whatsappNumber: whatsappSameAsPhone ? phone : whatsappNumber,
          faculty,
          department,
          level,
          instagramHandle,
          interest,
          note,
        }),
      });
      const payload = await res.json();
      if (!res.ok || !payload?.ok || !payload.person) {
        setFeedback({
          type: "error",
          text: payload?.error ?? "Unable to save details.",
        });
        return;
      }
      syncFormState(payload.person);
      setHistory(payload.history ?? []);
      setIsEditingFields(false);
      onUpdated(payload.person);
      setFeedback({ type: "success", text: "Person details updated." });
    } catch {
      setFeedback({ type: "error", text: "Network error while saving." });
    } finally {
      setSavingFields(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !editable || uploadingPhoto) return;

    if (file.size > MAX_REGISTRATION_PHOTO_BYTES) {
      setFeedback({
        type: "error",
        text: "Photo must be 5 MB or smaller.",
      });
      return;
    }

    setUploadingPhoto(true);
    setFeedback(null);
    try {
      const formData = new FormData();
      formData.set("photo", file);
      const res = await fetch(`/api/admin/people/${person.id}`, {
        method: "PATCH",
        body: formData,
      });
      const payload = await res.json();
      if (!res.ok || !payload?.ok || !payload.person) {
        setFeedback({
          type: "error",
          text: payload?.error ?? "Failed to upload photo.",
        });
        return;
      }
      syncFormState(payload.person);
      setHistory(payload.history ?? []);
      onUpdated(payload.person);
      setFeedback({ type: "success", text: "Photo saved." });
    } catch {
      setFeedback({ type: "error", text: "Network error uploading photo." });
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = async () => {
    if (!editable || uploadingPhoto || !person.photoPath) return;
    setUploadingPhoto(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/people/${person.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ removePhoto: true }),
      });
      const payload = await res.json();
      if (!res.ok || !payload?.ok || !payload.person) {
        setFeedback({
          type: "error",
          text: payload?.error ?? "Unable to remove photo.",
        });
        return;
      }
      syncFormState(payload.person);
      setHistory(payload.history ?? []);
      onUpdated(payload.person);
      setFeedback({ type: "success", text: "Photo removed." });
    } catch {
      setFeedback({ type: "error", text: "Network error removing photo." });
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleDelete = async () => {
    if (!deletable || deleting) return;
    setDeleting(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/people/${person.id}`, {
        method: "DELETE",
      });
      const payload = await res.json();
      if (!res.ok || !payload?.ok) {
        setFeedback({
          type: "error",
          text: payload?.error ?? "Unable to delete record.",
        });
        return;
      }
      onDeleted(person.id);
      onClose();
    } catch {
      setFeedback({ type: "error", text: "Network error while deleting." });
    } finally {
      setDeleting(false);
    }
  };

  const handlePromoteContestant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editable || promoting || person.contestant) return;
    if (promoteTitle.trim().length < 2) {
      setFeedback({
        type: "error",
        text: "Enter a contestant title (for example, Miss Law or Mr UNIBEN).",
      });
      return;
    }

    setPromoting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/contestants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          personId: person.id,
          title: promoteTitle.trim(),
          category: promoteCategory,
          isPublished: promotePublish,
          isActive: true,
        }),
      });
      const payload = await res.json();
      if (!res.ok || !payload?.ok) {
        setFeedback({
          type: "error",
          text: payload?.error ?? "Unable to promote to contestant.",
        });
        return;
      }

      const detailRes = await fetch(`/api/admin/people/${person.id}`);
      const detailJson = await detailRes.json();
      if (detailJson?.ok && detailJson.person) {
        syncFormState(detailJson.person);
        setHistory(Array.isArray(detailJson.history) ? detailJson.history : []);
        onUpdated(detailJson.person);
      }
      setPromoteOpen(false);
      setPromoteTitle("");
      setPromotePublish(false);
      setFeedback({
        type: "success",
        text: "Promoted to contestant.",
      });
    } catch {
      setFeedback({
        type: "error",
        text: "Network error while promoting contestant.",
      });
    } finally {
      setPromoting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`Details for ${person.fullName}`}
    >
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />

      <div className="relative z-10 flex h-full w-full max-w-[640px] flex-col bg-white text-ink shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg border border-gold/45 bg-gold/10 px-2.5 py-0.5 text-xs font-bold tracking-[0.08em] text-ink">
                {person.registrationRef}
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS_BADGE_CLASSES[person.status]}`}
              >
                {STATUS_LABELS[person.status]}
              </span>
              <span className="rounded-full border border-line bg-soft px-2.5 py-0.5 text-xs font-semibold text-muted">
                {SOURCE_LABELS[person.source]}
              </span>
            </div>
            <h2 className="mt-2 text-2xl font-bold text-ink">
              {person.fullName}
            </h2>
            <p className="text-sm text-muted">
              {INTEREST_LABELS[person.interest]}
              {person.awardCategoryInterestName
                ? ` · ${person.awardCategoryInterestName}`
                : ""}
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

        {/* Drawer Body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6">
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

          {person.duplicateAttemptCount > 0 && (
            <div className="rounded-xl border border-gold/45 bg-gold/10 px-4 py-3 text-xs text-ink">
              <strong>Duplicate registration attempts:</strong>{" "}
              {person.duplicateAttemptCount} recorded (latest:{" "}
              {formatAdminDate(person.lastDuplicateAttemptAt)}).
            </div>
          )}

          {/* Photo + Quick Actions */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-[170px_1fr]">
            <div className="space-y-2">
              <div className="relative aspect-[3/4] w-full overflow-hidden rounded-2xl border border-line bg-soft">
                {person.signedPhotoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={person.signedPhotoUrl}
                    alt={`Photo of ${person.fullName}`}
                    className="h-full w-full object-cover object-top"
                  />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center p-4 text-center text-xs text-muted">
                    <span className="font-semibold text-ink">No photo yet</span>
                    <span className="mt-1">
                      Required before public publishing
                    </span>
                  </div>
                )}
              </div>

              {editable && (
                <div className="flex flex-col gap-1.5">
                  <label className="inline-flex cursor-pointer items-center justify-center rounded-full border border-black bg-black px-3 py-1.5 text-xs font-semibold text-white hover:border-gold hover:bg-gold hover:text-black transition-colors">
                    {uploadingPhoto
                      ? "Uploading..."
                      : person.photoPath
                        ? "Replace photo"
                        : "Upload photo"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={uploadingPhoto}
                      onChange={handlePhotoUpload}
                      className="sr-only"
                    />
                  </label>
                  {person.photoPath && (
                    <button
                      type="button"
                      disabled={uploadingPhoto}
                      onClick={handleRemovePhoto}
                      className="cursor-pointer rounded-full border border-line px-3 py-1 text-xs font-medium text-muted hover:border-rose-300 hover:text-rose-700"
                    >
                      Remove photo
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-3 text-sm">
              <div className="rounded-2xl border border-line bg-soft p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-[0.14em] text-muted">
                    Contact
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center rounded-full bg-emerald-600 px-3 py-1 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        Open WhatsApp
                      </a>
                    )}
                    <a
                      href={`tel:${person.phone}`}
                      className="inline-flex items-center rounded-full border border-line bg-white px-3 py-1 text-xs font-semibold text-ink hover:border-black"
                    >
                      Call
                    </a>
                  </div>
                </div>

                <div>
                  <p className="text-xs text-muted">Email</p>
                  <p className="font-medium text-ink break-all">
                    {person.email}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-xs text-muted">Phone (call line)</p>
                    <p className="font-medium text-ink">{person.phone}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted">
                      WhatsApp{" "}
                      {person.whatsappSameAsPhone ? "(same as phone)" : ""}
                    </p>
                    <p className="font-medium text-ink">
                      {person.whatsappNumber}
                    </p>
                  </div>
                </div>
                {person.instagramHandle && (
                  <div>
                    <p className="text-xs text-muted">Instagram</p>
                    <p className="font-medium text-ink">
                      @{person.instagramHandle}
                    </p>
                  </div>
                )}
              </div>

              {/* Roles & Promotion Links */}
              <div className="rounded-2xl border border-line bg-white p-4 space-y-2">
                <span className="block text-xs font-bold uppercase tracking-[0.14em] text-muted">
                  Directory Roles
                </span>
                <div className="flex flex-wrap gap-2">
                  <span className="rounded-full border border-line bg-soft px-3 py-1 text-xs font-semibold text-ink">
                    Registered person
                  </span>
                  {person.contestant && (
                    <span className="rounded-full border border-gold/60 bg-gold/15 px-3 py-1 text-xs font-semibold text-ink">
                      Contestant ({person.contestant.title})
                    </span>
                  )}
                  {person.nominees.map((nom) => (
                    <span
                      key={nom.id}
                      className="rounded-full border border-gold/60 bg-gold/15 px-3 py-1 text-xs font-semibold text-ink"
                    >
                      Nominee ({nom.categoryName ?? "Award"})
                    </span>
                  ))}
                </div>

                {editable && (
                  <div className="space-y-3 pt-2">
                    <div className="flex flex-wrap gap-2">
                      {!person.contestant ? (
                        <button
                          type="button"
                          onClick={() => {
                            setPromoteCategory(
                              person.interest === "contestant_mr"
                                ? "mr_icon"
                                : "miss_icon"
                            );
                            setPromoteOpen((prev) => !prev);
                          }}
                          className="cursor-pointer rounded-full border border-gold bg-gold/15 px-3 py-1 text-xs font-bold text-ink hover:bg-gold"
                        >
                          {promoteOpen
                            ? "Close promote"
                            : "Promote to contestant"}
                        </button>
                      ) : (
                        <Link
                          href="/admin/contestants"
                          className="rounded-full border border-gold bg-gold/15 px-3 py-1 text-xs font-bold text-ink hover:bg-gold"
                        >
                          Manage in Contestants
                        </Link>
                      )}
                      <Link
                        href={`/admin/nominees?promote=${person.id}`}
                        className="rounded-full border border-line px-3 py-1 text-xs font-semibold text-ink hover:border-black"
                      >
                        Add as award nominee
                      </Link>
                    </div>

                    {promoteOpen && !person.contestant && (
                      <form
                        onSubmit={handlePromoteContestant}
                        className="rounded-xl border border-gold/45 bg-soft p-3 space-y-2.5 text-xs"
                      >
                        <p className="font-bold text-ink">
                          One-click promote to contestant
                        </p>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <input
                            type="text"
                            required
                            value={promoteTitle}
                            onChange={(e) => setPromoteTitle(e.target.value)}
                            placeholder="Title (e.g. Miss Law)"
                            className="w-full rounded-lg border border-line bg-white px-2.5 py-1.5"
                          />
                          <select
                            value={promoteCategory}
                            onChange={(e) =>
                              setPromoteCategory(
                                e.target.value as ContestantCategory
                              )
                            }
                            className="w-full rounded-lg border border-line bg-white px-2.5 py-1.5"
                          >
                            <option value="miss_icon">Miss ICON</option>
                            <option value="mr_icon">Mr ICON</option>
                          </select>
                        </div>
                        <label className="flex items-center gap-2 text-[0.72rem] text-muted">
                          <input
                            type="checkbox"
                            disabled={!person.photoPath}
                            checked={promotePublish}
                            onChange={(e) => setPromotePublish(e.target.checked)}
                          />
                          <span>
                            Publish immediately
                            {!person.photoPath ? " (upload photo first)" : ""}
                          </span>
                        </label>
                        <div className="flex justify-end">
                          <button
                            type="submit"
                            disabled={promoting}
                            className="cursor-pointer rounded-full bg-gold px-4 py-1.5 font-bold text-black hover:bg-gold-hi disabled:opacity-60"
                          >
                            {promoting ? "Promoting..." : "Confirm promote"}
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Academic & Registration Details (View or Edit) */}
          <div className="rounded-2xl border border-line p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-ink">Profile Details</h3>
              {editable && (
                <button
                  type="button"
                  onClick={() => setIsEditingFields((prev) => !prev)}
                  className="cursor-pointer text-xs font-bold text-gold-deep hover:underline"
                >
                  {isEditingFields ? "Cancel edit" : "Edit fields"}
                </button>
              )}
            </div>

            {!isEditingFields ? (
              <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-muted">Faculty</dt>
                  <dd className="font-medium text-ink">{person.faculty}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Department</dt>
                  <dd className="font-medium text-ink">{person.department}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Level</dt>
                  <dd className="font-medium text-ink">{person.level}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Consent</dt>
                  <dd className="font-medium text-ink">
                    {person.consentGiven
                      ? `Confirmed (${formatAdminDate(person.consentAt)})`
                      : "Not recorded"}
                  </dd>
                </div>
                {person.note && (
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-muted">Applicant note</dt>
                    <dd className="mt-0.5 rounded-xl bg-soft p-3 text-sm text-ink whitespace-pre-wrap">
                      {person.note}
                    </dd>
                  </div>
                )}
              </dl>
            ) : (
              <form onSubmit={handleSaveDetails} className="space-y-3 text-sm">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-muted">
                      Full name
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full rounded-xl border border-line px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-muted">
                      Email
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-xl border border-line px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-muted">
                      Phone (call line)
                    </label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        if (whatsappSameAsPhone) {
                          setWhatsappNumber(e.target.value);
                        }
                      }}
                      className="w-full rounded-xl border border-line px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-muted">
                      WhatsApp number
                    </label>
                    <input
                      type="tel"
                      required
                      disabled={whatsappSameAsPhone}
                      value={whatsappSameAsPhone ? phone : whatsappNumber}
                      onChange={(e) => setWhatsappNumber(e.target.value)}
                      className="w-full rounded-xl border border-line px-3 py-2 text-sm disabled:bg-soft"
                    />
                    <label className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                      <input
                        type="checkbox"
                        checked={whatsappSameAsPhone}
                        onChange={(e) => {
                          setWhatsappSameAsPhone(e.target.checked);
                          if (e.target.checked) setWhatsappNumber(phone);
                        }}
                      />
                      Same as phone
                    </label>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-muted">
                      Interest
                    </label>
                    <select
                      value={interest}
                      onChange={(e) =>
                        setInterest(e.target.value as RegistrationInterest)
                      }
                      className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
                    >
                      {REGISTRATION_INTEREST_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-muted">
                      Faculty
                    </label>
                    <input
                      list="admin-faculty-list"
                      value={faculty}
                      onChange={(e) => setFaculty(e.target.value)}
                      className="w-full rounded-xl border border-line px-3 py-2 text-sm"
                    />
                    <datalist id="admin-faculty-list">
                      {UNIBEN_FACULTIES.map((fac) => (
                        <option key={fac} value={fac} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-muted">
                      Department
                    </label>
                    <input
                      type="text"
                      required
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      className="w-full rounded-xl border border-line px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-muted">
                      Level
                    </label>
                    <select
                      value={level}
                      onChange={(e) => setLevel(e.target.value)}
                      className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
                    >
                      {REGISTRATION_LEVEL_OPTIONS.map((lvl) => (
                        <option key={lvl} value={lvl}>
                          {lvl}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-muted">
                      Instagram handle
                    </label>
                    <input
                      type="text"
                      value={instagramHandle}
                      onChange={(e) => setInstagramHandle(e.target.value)}
                      placeholder="Without @"
                      className="w-full rounded-xl border border-line px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-muted">
                      Note
                    </label>
                    <textarea
                      rows={2}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      className="w-full rounded-xl border border-line px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setIsEditingFields(false)}
                    className="cursor-pointer rounded-full border border-line px-4 py-1.5 text-xs font-semibold text-muted hover:text-ink"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingFields}
                    className="cursor-pointer rounded-full bg-gold px-4 py-1.5 text-xs font-bold text-black hover:bg-gold-hi disabled:opacity-60"
                  >
                    {savingFields ? "Saving..." : "Save details"}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Workflow Status & Admin Notes */}
          <form
            onSubmit={handleSaveStatusAndNotes}
            className="rounded-2xl border border-line p-4 space-y-3"
          >
            <h3 className="text-sm font-bold text-ink">
              Workflow Status &amp; Admin Notes
            </h3>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[200px_1fr]">
              <div>
                <label className="mb-1 block text-xs font-semibold text-muted">
                  Workflow Status
                </label>
                {editable ? (
                  <select
                    value={status}
                    onChange={(e) =>
                      setStatus(e.target.value as RegistrationStatus)
                    }
                    className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm font-medium"
                  >
                    {Object.entries(STATUS_LABELS).map(([val, lbl]) => (
                      <option key={val} value={val}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="text-sm font-semibold text-ink">
                    {STATUS_LABELS[person.status]}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-muted">
                  Internal Notes (not public)
                </label>
                {editable ? (
                  <textarea
                    rows={3}
                    value={adminNotes}
                    onChange={(e) => setAdminNotes(e.target.value)}
                    placeholder="Screening notes, audition updates, call follow-ups..."
                    className="w-full rounded-xl border border-line px-3 py-2 text-sm"
                  />
                ) : (
                  <p className="rounded-xl bg-soft p-3 text-sm text-ink whitespace-pre-wrap">
                    {person.adminNotes || "No internal notes yet."}
                  </p>
                )}
              </div>
            </div>

            {editable && (
              <div className="flex items-center justify-between gap-3 pt-1">
                <p className="text-xs text-muted">
                  Status is workflow-only and never publishes publicly.
                </p>
                <button
                  type="submit"
                  disabled={savingNotes}
                  className="cursor-pointer rounded-full bg-black px-5 py-2 text-xs font-bold text-white hover:bg-gold hover:text-black transition-colors disabled:opacity-60"
                >
                  {savingNotes ? "Saving..." : "Save status & notes"}
                </button>
              </div>
            )}
          </form>

          {/* Record History */}
          <div className="rounded-2xl border border-line p-4 space-y-2.5">
            <h3 className="text-sm font-bold text-ink">Record History</h3>
            <ul className="space-y-1.5 text-xs text-muted">
              <li>
                Registered on{" "}
                <strong className="font-semibold text-ink">
                  {formatAdminDate(person.createdAt)}
                </strong>{" "}
                via {SOURCE_LABELS[person.source]}
              </li>
              {person.contestant && (
                <li>
                  Promoted to contestant ({person.contestant.title}) on{" "}
                  <strong className="font-semibold text-ink">
                    {formatAdminDate(person.contestant.promotedAt)}
                  </strong>
                </li>
              )}
              {person.nominees.map((nom) => (
                <li key={nom.id}>
                  Added as nominee in {nom.categoryName ?? "category"} on{" "}
                  <strong className="font-semibold text-ink">
                    {formatAdminDate(nom.createdAt)}
                  </strong>
                </li>
              ))}
              {loadingDetail ? (
                <li>Loading activity log...</li>
              ) : (
                history.map((entry) => (
                  <li key={entry.id}>
                    {formatAdminDate(entry.createdAt)}: {entry.action} by{" "}
                    <strong className="font-semibold text-ink">
                      {entry.adminName}
                    </strong>
                  </li>
                ))
              )}
            </ul>
          </div>

          {/* Super Admin Delete */}
          {deletable && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-rose-900">
                    Delete record (Super admin only)
                  </h3>
                  <p className="text-xs text-rose-800">
                    Only delete spam or duplicate entries.
                  </p>
                </div>

                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="cursor-pointer rounded-full border border-rose-300 bg-white px-4 py-1.5 text-xs font-bold text-rose-800 hover:bg-rose-100"
                  >
                    Delete record
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={deleting}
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
                      {deleting ? "Deleting..." : "Confirm delete"}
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
