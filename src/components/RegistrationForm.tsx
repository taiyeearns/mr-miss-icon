"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { SOCIAL_ITEMS, SocialIcon } from "@/components/SocialIcons";
import {
  REGISTERED_EVENT,
  REGISTERED_STORAGE_KEY,
} from "@/lib/use-registration-flag";
import { useToast } from "@/components/ToastContext";
import { FillButton } from "@/components/ui/fill-button";
import { ShinyButton } from "@/components/ui/shiny-button";
import { useLenis } from "@/components/ui/SmoothScroll";
import {
  DUPLICATE_REGISTRATION_MESSAGE,
  isValidInterest,
  isValidRegistrationEmail,
  isValidRegistrationPhone,
  MAX_REGISTRATION_PHOTO_BYTES,
  REGISTRATION_CONSENT_TEXT,
  REGISTRATION_INTEREST_OPTIONS,
  REGISTRATION_LEVEL_OPTIONS,
  UNIBEN_FACULTIES,
} from "@/lib/registration";
import type { RecordSource, RegistrationInterest } from "@/types/database";

interface RegistrationFormProps {
  source: Extract<RecordSource, "homepage" | "register_page">;
  categories: { id: string; name: string }[];
  registrationOpen: boolean;
}

interface RegistrationSuccess {
  firstName: string;
  registrationRef: string;
}

export default function RegistrationForm({
  source,
  categories,
  registrationOpen,
}: RegistrationFormProps) {
  const { showToast } = useToast();
  const lenis = useLenis();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsappSameAsPhone, setWhatsappSameAsPhone] = useState(false);
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [interest, setInterest] = useState<RegistrationInterest | "">("");
  const [awardCategoryInterestId, setAwardCategoryInterestId] = useState("");
  const [facultySelect, setFacultySelect] = useState("");
  const [facultyOther, setFacultyOther] = useState("");
  const [department, setDepartment] = useState("");
  const [level, setLevel] = useState("");
  const [instagramHandle, setInstagramHandle] = useState("");
  const [note, setNote] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [consentGiven, setConsentGiven] = useState(false);
  const [websiteHoneypot, setWebsiteHoneypot] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [duplicateNotice, setDuplicateNotice] = useState<string | null>(null);
  const [successData, setSuccessData] = useState<RegistrationSuccess | null>(
    null
  );

  const fullNameRef = useRef<HTMLInputElement | null>(null);
  const emailRef = useRef<HTMLInputElement | null>(null);
  const phoneRef = useRef<HTMLInputElement | null>(null);
  const whatsappRef = useRef<HTMLInputElement | null>(null);
  const interestRef = useRef<HTMLSelectElement | null>(null);
  const facultySelectRef = useRef<HTMLSelectElement | null>(null);
  const facultyOtherRef = useRef<HTMLInputElement | null>(null);
  const departmentRef = useRef<HTMLInputElement | null>(null);
  const levelRef = useRef<HTMLSelectElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const consentRef = useRef<HTMLInputElement | null>(null);

  const handlePhoneChange = (nextPhone: string) => {
    setPhone(nextPhone);
    if (whatsappSameAsPhone) {
      setWhatsappNumber(nextPhone);
    }
  };

  const handleWhatsappToggle = (checked: boolean) => {
    setWhatsappSameAsPhone(checked);
    if (checked) {
      setWhatsappNumber(phone);
    } else {
      setWhatsappNumber("");
    }
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      setPhotoFile(null);
      return;
    }

    if (file.size > MAX_REGISTRATION_PHOTO_BYTES) {
      showToast(
        <>
          Photo must be{" "}
          <strong className="font-bold text-gold-hi">5 MB or smaller</strong>.
        </>
      );
      e.target.value = "";
      setPhotoFile(null);
      return;
    }

    const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
    if (file.type && !allowedTypes.has(file.type)) {
      showToast(
        <>
          Please select a{" "}
          <strong className="font-bold text-gold-hi">JPG or PNG</strong> image.
        </>
      );
      e.target.value = "";
      setPhotoFile(null);
      return;
    }

    setPhotoFile(file);
  };

  const clearPhoto = () => {
    setPhotoFile(null);
    if (photoInputRef.current) {
      photoInputRef.current.value = "";
    }
  };

  const scrollToTop = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (source !== "homepage") return;
    const target = document.querySelector<HTMLElement>("#top");
    if (!target) return;
    e.preventDefault();
    if (lenis) {
      lenis.scrollTo(0, { duration: 1.2 });
    } else {
      const reduced = window.matchMedia?.(
        "(prefers-reduced-motion: reduce)"
      )?.matches;
      window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;

    setDuplicateNotice(null);

    const trimmedName = fullName.trim();
    if (trimmedName.length < 2) {
      showToast(
        <>
          Please enter{" "}
          <strong className="font-bold text-gold-hi">your full name</strong>.
        </>
      );
      fullNameRef.current?.focus();
      return;
    }

    if (!isValidRegistrationEmail(email)) {
      showToast(
        <>
          Please enter a valid{" "}
          <strong className="font-bold text-gold-hi">email address</strong>.
        </>
      );
      emailRef.current?.focus();
      return;
    }

    if (!isValidRegistrationPhone(phone)) {
      showToast(
        <>
          Please enter a valid{" "}
          <strong className="font-bold text-gold-hi">phone number</strong> (at
          least 10 digits).
        </>
      );
      phoneRef.current?.focus();
      return;
    }

    const effectiveWhatsapp = whatsappSameAsPhone ? phone : whatsappNumber;
    if (!isValidRegistrationPhone(effectiveWhatsapp)) {
      showToast(
        <>
          Please enter a valid{" "}
          <strong className="font-bold text-gold-hi">WhatsApp number</strong>{" "}
          (at least 10 digits).
        </>
      );
      if (whatsappSameAsPhone) {
        phoneRef.current?.focus();
      } else {
        whatsappRef.current?.focus();
      }
      return;
    }

    if (!isValidInterest(interest)) {
      showToast(
        <>
          Please select{" "}
          <strong className="font-bold text-gold-hi">your interest</strong>.
        </>
      );
      interestRef.current?.focus();
      return;
    }

    const resolvedFaculty =
      facultySelect === "Other" ? facultyOther.trim() : facultySelect.trim();
    if (!resolvedFaculty) {
      showToast(
        <>
          Please select or enter{" "}
          <strong className="font-bold text-gold-hi">your faculty</strong>.
        </>
      );
      if (facultySelect === "Other") {
        facultyOtherRef.current?.focus();
      } else {
        facultySelectRef.current?.focus();
      }
      return;
    }

    if (!department.trim()) {
      showToast(
        <>
          Please enter{" "}
          <strong className="font-bold text-gold-hi">your department</strong>.
        </>
      );
      departmentRef.current?.focus();
      return;
    }

    if (!level) {
      showToast(
        <>
          Please select{" "}
          <strong className="font-bold text-gold-hi">your level</strong>.
        </>
      );
      levelRef.current?.focus();
      return;
    }

    if (!consentGiven) {
      showToast(
        <>
          Please tick the{" "}
          <strong className="font-bold text-gold-hi">consent box</strong> to
          continue.
        </>
      );
      consentRef.current?.focus();
      return;
    }

    setIsSubmitting(true);

    try {
      const formData = new FormData();
      formData.set("fullName", trimmedName);
      formData.set("email", email.trim().toLowerCase());
      formData.set("phone", phone.trim());
      formData.set(
        "whatsappSameAsPhone",
        whatsappSameAsPhone ? "true" : "false"
      );
      formData.set("whatsappNumber", effectiveWhatsapp.trim());
      formData.set("interest", interest);
      if (interest === "award_nominee" && awardCategoryInterestId) {
        formData.set("awardCategoryInterestId", awardCategoryInterestId);
      }
      formData.set("faculty", resolvedFaculty);
      formData.set("department", department.trim());
      formData.set("level", level);
      formData.set("instagramHandle", instagramHandle.trim());
      formData.set("note", note.trim());
      formData.set("consentGiven", "true");
      formData.set("source", source);
      formData.set("website", websiteHoneypot);

      if (photoFile) {
        formData.set("photo", photoFile);
      }

      const response = await fetch("/api/registrations", {
        method: "POST",
        body: formData,
      });

      const payload = (await response.json().catch(() => null)) as {
        ok?: boolean;
        duplicate?: boolean;
        error?: string;
        registrationRef?: string;
        firstName?: string;
      } | null;

      if (response.status === 409 || payload?.duplicate) {
        const message = payload?.error || DUPLICATE_REGISTRATION_MESSAGE;
        setDuplicateNotice(message);
        showToast(message);
        return;
      }

      if (!response.ok || !payload?.ok || !payload.registrationRef) {
        showToast(
          payload?.error || "Unable to complete registration. Please try again."
        );
        return;
      }

      try {
        window.localStorage.setItem(REGISTERED_STORAGE_KEY, "1");
        window.dispatchEvent(new Event(REGISTERED_EVENT));
      } catch {
        // Ignore storage access errors in private browsing modes
      }

      setSuccessData({
        firstName: payload.firstName || trimmedName.split(/\s+/)[0],
        registrationRef: payload.registrationRef,
      });
    } catch {
      showToast("Network error while submitting. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!registrationOpen) {
    return (
      <div className="rounded-[24px] border border-line bg-soft p-8 text-center">
        <p className="text-[0.8rem] font-bold uppercase tracking-[0.26em] text-gold-deep">
          Registration Closed
        </p>
        <h3 className="font-display mt-2 text-3xl text-ink">
          Registration is currently closed
        </h3>
        <p className="mx-auto mt-3 max-w-md text-base text-muted">
          For registration enquiries or late updates, call or WhatsApp{" "}
          <a
            href="tel:+2348136820173"
            className="font-bold text-ink underline hover:text-gold-deep"
          >
            0813 682 0173
          </a>
          .
        </p>
      </div>
    );
  }

  if (successData) {
    return (
      <div className="py-4 text-center">
        <div className="mx-auto mb-5 grid size-[72px] place-items-center rounded-full border-2 border-gold text-gold-deep">
          <svg
            width="34"
            height="34"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M20 6L9 17l-5-5" />
          </svg>
        </div>

        <h3 className="font-display text-[2.2rem] leading-[1.1] text-ink">
          You are registered.
        </h3>

        <p className="mx-auto mt-3 max-w-[46ch] text-[1.1rem] leading-[1.6] text-muted">
          Thank you,{" "}
          <strong className="font-bold text-ink">{successData.firstName}</strong>
          . Your registration for Mr &amp; Miss ICON 2026 is in. ICON.CO will
          reach out on WhatsApp or email with the next steps. Voting and award
          nominees will be announced soon.
        </p>

        <div className="mt-5 mb-7 inline-block rounded-xl border-[1.5px] border-dashed border-gold px-5 py-2.5 font-sans text-[1.05rem] font-bold tracking-[0.14em] text-ink">
          REF: {successData.registrationRef}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3.5">
          <FillButton
            href={source === "homepage" ? "#top" : "/"}
            direction="up"
            onClick={scrollToTop}
            className="min-h-[54px] border-black bg-black px-8 py-3 text-[1.05rem] font-bold text-white hover:border-gold"
            fillClassName="bg-gold text-white font-bold"
          >
            Back to home
          </FillButton>

          <div className="flex items-center gap-2 rounded-full border border-line bg-soft px-4 py-2">
            <span className="text-xs font-bold uppercase tracking-[0.16em] text-muted mr-1">
              Follow the journey
            </span>
            {SOCIAL_ITEMS.map((social) => (
              <Link
                key={social.platform}
                href={source === "homepage" ? social.href : "/"}
                aria-label={social.label}
                className="flex size-9 items-center justify-center rounded-full border border-line bg-white text-ink hover:border-gold hover:text-gold-deep transition-colors"
              >
                <SocialIcon platform={social.platform} />
              </Link>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-5">
      {/* Honeypot field */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -left-[9999px] top-auto h-px w-px overflow-hidden opacity-0"
      >
        <label htmlFor={`reg-website-${source}`}>Website</label>
        <input
          id={`reg-website-${source}`}
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={websiteHoneypot}
          onChange={(e) => setWebsiteHoneypot(e.target.value)}
        />
      </div>

      {duplicateNotice && (
        <div
          role="alert"
          className="rounded-2xl border-[1.5px] border-gold bg-gold/10 px-5 py-4 text-sm font-medium leading-relaxed text-ink"
        >
          {duplicateNotice}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div>
          <label
            htmlFor={`reg-name-${source}`}
            className="mb-2 block text-[0.78rem] font-bold uppercase tracking-[0.2em] text-muted"
          >
            Full Name *
          </label>
          <input
            ref={fullNameRef}
            id={`reg-name-${source}`}
            type="text"
            required
            autoComplete="name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Your full name"
            className="w-full rounded-2xl border-[1.5px] border-line bg-white px-4 py-3.5 font-sans text-[1.05rem] text-ink placeholder:text-muted/60 focus:border-black focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor={`reg-email-${source}`}
            className="mb-2 block text-[0.78rem] font-bold uppercase tracking-[0.2em] text-muted"
          >
            Email Address *
          </label>
          <input
            ref={emailRef}
            id={`reg-email-${source}`}
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-2xl border-[1.5px] border-line bg-white px-4 py-3.5 font-sans text-[1.05rem] text-ink placeholder:text-muted/60 focus:border-black focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div>
          <label
            htmlFor={`reg-phone-${source}`}
            className="mb-2 block text-[0.78rem] font-bold uppercase tracking-[0.2em] text-muted"
          >
            Phone Number (Call Line) *
          </label>
          <input
            ref={phoneRef}
            id={`reg-phone-${source}`}
            type="tel"
            required
            autoComplete="tel"
            value={phone}
            onChange={(e) => handlePhoneChange(e.target.value)}
            placeholder="e.g. 0803 000 0000"
            className="w-full rounded-2xl border-[1.5px] border-line bg-white px-4 py-3.5 font-sans text-[1.05rem] text-ink placeholder:text-muted/60 focus:border-black focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor={`reg-whatsapp-${source}`}
            className="mb-2 block text-[0.78rem] font-bold uppercase tracking-[0.2em] text-muted"
          >
            WhatsApp Number *
          </label>
          <input
            ref={whatsappRef}
            id={`reg-whatsapp-${source}`}
            type="tel"
            required
            readOnly={whatsappSameAsPhone}
            value={whatsappSameAsPhone ? phone : whatsappNumber}
            onChange={(e) => setWhatsappNumber(e.target.value)}
            placeholder="e.g. 0803 000 0000"
            className={`w-full rounded-2xl border-[1.5px] border-line px-4 py-3.5 font-sans text-[1.05rem] placeholder:text-muted/60 focus:outline-none ${
              whatsappSameAsPhone
                ? "cursor-not-allowed bg-soft text-muted"
                : "bg-white text-ink focus:border-black"
            }`}
          />
          <label className="mt-2.5 flex cursor-pointer items-center gap-2.5 text-sm text-ink select-none">
            <input
              type="checkbox"
              checked={whatsappSameAsPhone}
              onChange={(e) => handleWhatsappToggle(e.target.checked)}
              className="size-4 accent-black cursor-pointer"
            />
            <span>WhatsApp number is the same as my phone number</span>
          </label>
        </div>
      </div>

      <div>
        <label
          htmlFor={`reg-interest-${source}`}
          className="mb-2 block text-[0.78rem] font-bold uppercase tracking-[0.2em] text-muted"
        >
          I am registering as *
        </label>
        <select
          ref={interestRef}
          id={`reg-interest-${source}`}
          required
          value={interest}
          onChange={(e) =>
            setInterest(e.target.value as RegistrationInterest | "")
          }
          className="w-full cursor-pointer rounded-2xl border-[1.5px] border-line bg-white px-4 py-3.5 font-sans text-[1.05rem] text-ink focus:border-black focus:outline-none"
        >
          <option value="">Select your interest</option>
          {REGISTRATION_INTEREST_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {interest === "award_nominee" && (
        <div>
          <label
            htmlFor={`reg-award-cat-${source}`}
            className="mb-2 block text-[0.78rem] font-bold uppercase tracking-[0.2em] text-muted"
          >
            Award Category of Interest (Optional)
          </label>
          <select
            id={`reg-award-cat-${source}`}
            value={awardCategoryInterestId}
            onChange={(e) => setAwardCategoryInterestId(e.target.value)}
            className="w-full cursor-pointer rounded-2xl border-[1.5px] border-line bg-white px-4 py-3.5 font-sans text-[1.05rem] text-ink focus:border-black focus:outline-none"
          >
            <option value="">Not sure yet</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <div>
          <label
            htmlFor={`reg-faculty-${source}`}
            className="mb-2 block text-[0.78rem] font-bold uppercase tracking-[0.2em] text-muted"
          >
            Faculty *
          </label>
          <select
            ref={facultySelectRef}
            id={`reg-faculty-${source}`}
            required
            value={facultySelect}
            onChange={(e) => setFacultySelect(e.target.value)}
            className="w-full cursor-pointer rounded-2xl border-[1.5px] border-line bg-white px-4 py-3.5 font-sans text-[1.05rem] text-ink focus:border-black focus:outline-none"
          >
            <option value="">Select faculty</option>
            {UNIBEN_FACULTIES.map((facultyName) => (
              <option key={facultyName} value={facultyName}>
                {facultyName}
              </option>
            ))}
          </select>
          {facultySelect === "Other" && (
            <input
              ref={facultyOtherRef}
              type="text"
              aria-label="Specify your faculty or affiliation"
              value={facultyOther}
              onChange={(e) => setFacultyOther(e.target.value)}
              placeholder="Enter faculty or affiliation"
              className="mt-2.5 w-full rounded-2xl border-[1.5px] border-line bg-white px-4 py-3 font-sans text-base text-ink placeholder:text-muted/60 focus:border-black focus:outline-none"
            />
          )}
        </div>

        <div>
          <label
            htmlFor={`reg-dept-${source}`}
            className="mb-2 block text-[0.78rem] font-bold uppercase tracking-[0.2em] text-muted"
          >
            Department *
          </label>
          <input
            ref={departmentRef}
            id={`reg-dept-${source}`}
            type="text"
            required
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            placeholder="e.g. Mass Communication"
            className="w-full rounded-2xl border-[1.5px] border-line bg-white px-4 py-3.5 font-sans text-[1.05rem] text-ink placeholder:text-muted/60 focus:border-black focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor={`reg-level-${source}`}
            className="mb-2 block text-[0.78rem] font-bold uppercase tracking-[0.2em] text-muted"
          >
            Level *
          </label>
          <select
            ref={levelRef}
            id={`reg-level-${source}`}
            required
            value={level}
            onChange={(e) => setLevel(e.target.value)}
            className="w-full cursor-pointer rounded-2xl border-[1.5px] border-line bg-white px-4 py-3.5 font-sans text-[1.05rem] text-ink focus:border-black focus:outline-none"
          >
            <option value="">Select level</option>
            {REGISTRATION_LEVEL_OPTIONS.map((lvl) => (
              <option key={lvl} value={lvl}>
                {lvl}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div>
          <label
            htmlFor={`reg-ig-${source}`}
            className="mb-2 block text-[0.78rem] font-bold uppercase tracking-[0.2em] text-muted"
          >
            Instagram Handle (Optional)
          </label>
          <input
            id={`reg-ig-${source}`}
            type="text"
            value={instagramHandle}
            onChange={(e) => setInstagramHandle(e.target.value)}
            placeholder="e.g. unibenicon"
            className="w-full rounded-2xl border-[1.5px] border-line bg-white px-4 py-3.5 font-sans text-[1.05rem] text-ink placeholder:text-muted/60 focus:border-black focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor={`reg-photo-${source}`}
            className="mb-2 block text-[0.78rem] font-bold uppercase tracking-[0.2em] text-muted"
          >
            Photo Upload (Optional, JPG/PNG, max 5 MB)
          </label>
          <div className="flex items-center gap-3 rounded-2xl border-[1.5px] border-dashed border-line bg-soft/60 px-4 py-2.5">
            <input
              ref={photoInputRef}
              id={`reg-photo-${source}`}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handlePhotoChange}
              className="w-full cursor-pointer text-sm text-muted file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-black file:px-4 file:py-1.5 file:text-xs file:font-bold file:text-white hover:file:bg-panel2"
            />
            {photoFile && (
              <button
                type="button"
                onClick={clearPhoto}
                className="shrink-0 cursor-pointer text-xs font-bold text-gold-deep hover:text-ink"
              >
                Remove
              </button>
            )}
          </div>
          {photoFile && (
            <p className="mt-1.5 text-xs text-muted">
              Selected: {photoFile.name} (
              {(photoFile.size / (1024 * 1024)).toFixed(2)} MB)
            </p>
          )}
        </div>
      </div>

      <div>
        <label
          htmlFor={`reg-note-${source}`}
          className="mb-2 block text-[0.78rem] font-bold uppercase tracking-[0.2em] text-muted"
        >
          Short Note (Optional)
        </label>
        <textarea
          id={`reg-note-${source}`}
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Talent, brand or business name for award nominees, or anything ICON.CO should know"
          className="w-full rounded-2xl border-[1.5px] border-line bg-white px-4 py-3 font-sans text-[1.02rem] text-ink placeholder:text-muted/60 focus:border-black focus:outline-none"
        />
      </div>

      <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line bg-soft/70 p-4 text-sm leading-relaxed text-ink">
        <input
          ref={consentRef}
          type="checkbox"
          required
          checked={consentGiven}
          onChange={(e) => setConsentGiven(e.target.checked)}
          className="mt-1 size-4 shrink-0 cursor-pointer accent-black"
        />
        <span>{REGISTRATION_CONSENT_TEXT}</span>
      </label>

      <ShinyButton
        type="submit"
        disabled={isSubmitting}
        className="w-full min-h-[60px] px-8 py-4 text-[1.15rem] sm:text-[1.25rem]"
      >
        {isSubmitting ? "Submitting registration..." : "Complete Registration"}
      </ShinyButton>
    </form>
  );
}
