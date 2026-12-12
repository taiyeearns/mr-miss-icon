"use client";

import { useState } from "react";
import type { RegistrationInterest } from "@/types/database";
import {
  MAX_REGISTRATION_PHOTO_BYTES,
  REGISTRATION_INTEREST_OPTIONS,
  REGISTRATION_LEVEL_OPTIONS,
  UNIBEN_FACULTIES,
} from "@/lib/registration";

export default function ManualPersonModal({
  isOpen,
  awardCategories,
  onClose,
  onCreated,
}: {
  isOpen: boolean;
  awardCategories: { id: string; name: string }[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsappSameAsPhone, setWhatsappSameAsPhone] = useState(true);
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [interest, setInterest] =
    useState<RegistrationInterest>("contestant_miss");
  const [awardCategoryInterestId, setAwardCategoryInterestId] = useState("");
  const [facultyChoice, setFacultyChoice] = useState<string>("");
  const [otherFaculty, setOtherFaculty] = useState("");
  const [department, setDepartment] = useState("");
  const [level, setLevel] = useState<string>("200");
  const [instagramHandle, setInstagramHandle] = useState("");
  const [note, setNote] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const resolvedFaculty =
    facultyChoice === "Other" ? otherFaculty.trim() : facultyChoice;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    if (!resolvedFaculty) {
      setError("Please select or enter a faculty.");
      return;
    }
    if (!consentConfirmed) {
      setError("Confirm ICON.CO has consent from this person.");
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.set("fullName", fullName.trim());
      formData.set("email", email.trim().toLowerCase());
      formData.set("phone", phone.trim());
      formData.set(
        "whatsappSameAsPhone",
        whatsappSameAsPhone ? "true" : "false"
      );
      formData.set(
        "whatsappNumber",
        whatsappSameAsPhone ? phone.trim() : whatsappNumber.trim()
      );
      formData.set("interest", interest);
      if (interest === "award_nominee" && awardCategoryInterestId) {
        formData.set("awardCategoryInterestId", awardCategoryInterestId);
      }
      formData.set("faculty", resolvedFaculty);
      formData.set("department", department.trim());
      formData.set("level", level);
      formData.set("instagramHandle", instagramHandle.trim());
      formData.set("note", note.trim());
      formData.set("consentConfirmed", consentConfirmed ? "true" : "false");
      if (photoFile) {
        formData.set("photo", photoFile);
      }

      const res = await fetch("/api/admin/people", {
        method: "POST",
        body: formData,
      });
      const payload = await res.json();
      if (!res.ok || !payload?.ok) {
        setError(payload?.error ?? "Unable to create person.");
        return;
      }

      setFullName("");
      setEmail("");
      setPhone("");
      setWhatsappNumber("");
      setWhatsappSameAsPhone(true);
      setFacultyChoice("");
      setOtherFaculty("");
      setDepartment("");
      setInstagramHandle("");
      setNote("");
      setPhotoFile(null);
      setConsentConfirmed(false);
      onCreated();
      onClose();
    } catch {
      setError("Network error while saving person.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Add person manually"
    >
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />

      <div className="relative z-10 flex max-h-[92vh] w-full max-w-[660px] flex-col overflow-hidden rounded-[24px] bg-white text-ink shadow-2xl">
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <div>
            <p className="text-[0.72rem] font-bold uppercase tracking-[0.22em] text-gold-deep">
              Admin-created record
            </p>
            <h2 className="mt-1 text-xl font-bold text-ink">
              Add person to directory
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted">
                Full name *
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-line px-3 py-2"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-muted">
                Email *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-line px-3 py-2"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-muted">
                Phone number (call line) *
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
                placeholder="e.g. 0803 000 0000"
                className="w-full rounded-xl border border-line px-3 py-2"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-muted">
                WhatsApp number *
              </label>
              <input
                type="tel"
                required
                disabled={whatsappSameAsPhone}
                value={whatsappSameAsPhone ? phone : whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                className="w-full rounded-xl border border-line px-3 py-2 disabled:bg-soft"
              />
              <label className="mt-1.5 flex items-center gap-1.5 text-xs text-muted">
                <input
                  type="checkbox"
                  checked={whatsappSameAsPhone}
                  onChange={(e) => {
                    setWhatsappSameAsPhone(e.target.checked);
                    if (e.target.checked) setWhatsappNumber(phone);
                  }}
                />
                WhatsApp number is the same as my phone number
              </label>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-muted">
                Role / Interest *
              </label>
              <select
                value={interest}
                onChange={(e) =>
                  setInterest(e.target.value as RegistrationInterest)
                }
                className="w-full rounded-xl border border-line bg-white px-3 py-2"
              >
                {REGISTRATION_INTEREST_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {interest === "award_nominee" && awardCategories.length > 0 && (
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-muted">
                  Award category of interest (optional)
                </label>
                <select
                  value={awardCategoryInterestId}
                  onChange={(e) => setAwardCategoryInterestId(e.target.value)}
                  className="w-full rounded-xl border border-line bg-white px-3 py-2"
                >
                  <option value="">Not sure yet</option>
                  {awardCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-muted">
                Faculty *
              </label>
              <select
                required
                value={facultyChoice}
                onChange={(e) => setFacultyChoice(e.target.value)}
                className="w-full rounded-xl border border-line bg-white px-3 py-2"
              >
                <option value="">Select faculty</option>
                {UNIBEN_FACULTIES.map((fac) => (
                  <option key={fac} value={fac}>
                    {fac}
                  </option>
                ))}
              </select>
            </div>

            {facultyChoice === "Other" && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-muted">
                  Specify faculty *
                </label>
                <input
                  type="text"
                  required
                  value={otherFaculty}
                  onChange={(e) => setOtherFaculty(e.target.value)}
                  className="w-full rounded-xl border border-line px-3 py-2"
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-muted">
                Department *
              </label>
              <input
                type="text"
                required
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full rounded-xl border border-line px-3 py-2"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-muted">
                Level *
              </label>
              <select
                required
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                className="w-full rounded-xl border border-line bg-white px-3 py-2"
              >
                {REGISTRATION_LEVEL_OPTIONS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-muted">
                Instagram handle (optional)
              </label>
              <input
                type="text"
                value={instagramHandle}
                onChange={(e) => setInstagramHandle(e.target.value)}
                placeholder="Without @"
                className="w-full rounded-xl border border-line px-3 py-2"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-muted">
                Photo upload (JPG, PNG, WebP, max 5 MB)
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

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-muted">
                Note (optional)
              </label>
              <textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Added by admin note, category context, etc."
                className="w-full rounded-xl border border-line px-3 py-2"
              />
            </div>
          </div>

          <label className="flex items-start gap-2.5 rounded-xl border border-line bg-soft p-3 text-xs text-ink">
            <input
              type="checkbox"
              checked={consentConfirmed}
              onChange={(e) => setConsentConfirmed(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              <strong>Consent confirmed:</strong> I confirm ICON.CO has permission
              from this person to store their details and use their name and
              photo if selected as a contestant or nominee.
            </span>
          </label>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-full border border-line px-5 py-2 text-xs font-semibold text-muted hover:text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="cursor-pointer rounded-full bg-gold px-6 py-2 text-xs font-bold text-black hover:bg-gold-hi disabled:opacity-60"
            >
              {submitting ? "Saving..." : "Save person"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
