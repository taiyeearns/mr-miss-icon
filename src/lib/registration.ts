import type { RecordSource, RegistrationInterest } from "@/types/database";

export const MAX_REGISTRATION_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB

export const REGISTRATION_INTEREST_OPTIONS: {
  value: RegistrationInterest;
  label: string;
}[] = [
  { value: "contestant_mr", label: "Contestant: Mr ICON" },
  { value: "contestant_miss", label: "Contestant: Miss ICON" },
  {
    value: "award_nominee",
    label: "Award nominee: put myself or my work forward for an award category",
  },
  {
    value: "attendee",
    label: "Attendee or supporter: I want updates, tickets and voting news",
  },
];

export const UNIBEN_FACULTIES = [
  "Agriculture",
  "Arts",
  "Basic Medical Sciences",
  "Dentistry",
  "Education",
  "Engineering",
  "Environmental Sciences",
  "Law",
  "Life Sciences",
  "Management Sciences",
  "Medicine",
  "Pharmacy",
  "Physical Sciences",
  "Social Sciences",
  "Veterinary Medicine",
  "Vocational and Technical Education",
  "Other",
] as const;

export const REGISTRATION_LEVEL_OPTIONS = [
  "100",
  "200",
  "300",
  "400",
  "500",
  "Graduate",
  "Not a UNIBEN student",
] as const;

export const DUPLICATE_REGISTRATION_MESSAGE =
  "You are already registered with this email or phone number. ICON.CO has your details. If anything has changed, call or WhatsApp 0813 682 0173.";

export const REGISTRATION_CONSENT_TEXT =
  "I agree to be contacted about Mr & Miss ICON 2026 and for my name and photo to be used on the site and event materials if I am selected as a contestant or nominee.";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const VALID_INTERESTS = new Set<RegistrationInterest>([
  "contestant_mr",
  "contestant_miss",
  "award_nominee",
  "attendee",
]);
const VALID_SOURCES = new Set<RecordSource>(["homepage", "register_page"]);
const REF_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

export function isValidRegistrationEmail(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  return normalized.length <= 254 && EMAIL_PATTERN.test(normalized);
}

/**
 * Strips spaces, symbols, and leading Nigerian country code (+234 / 234) and
 * leading trunk zero when present so different Nigerian phone formats resolve
 * cleanly for duplicate detection while still enforcing >= 10 digits.
 */
export function cleanRegistrationPhone(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (!digits) return "";

  let national = digits;
  if (national.startsWith("234") && national.length >= 13) {
    national = national.slice(3);
  }
  if (national.length === 11 && national.startsWith("0")) {
    national = national.slice(1);
  }
  return national;
}

export function isValidRegistrationPhone(value: string): boolean {
  return cleanRegistrationPhone(value).length >= 10;
}

export function isValidInterest(value: string): value is RegistrationInterest {
  return VALID_INTERESTS.has(value as RegistrationInterest);
}

export function normalizeSource(value: string): RecordSource {
  return VALID_SOURCES.has(value as RecordSource)
    ? (value as RecordSource)
    : "homepage";
}

export function normalizeInstagramHandle(value: string): string | null {
  const cleaned = value.trim().replace(/^@+/, "");
  return cleaned ? cleaned : null;
}

export function generateRegistrationReference(): string {
  let suffix = "";
  for (let i = 0; i < 6; i += 1) {
    suffix += REF_CHARS[Math.floor(Math.random() * REF_CHARS.length)];
  }
  return `ICON26-REG-${suffix}`;
}

export function detectImageTypeFromBytes(
  bytes: Uint8Array
): { ext: "jpg" | "png" | "webp"; mime: string } | null {
  if (bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ext: "jpg", mime: "image/jpeg" };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { ext: "png", mime: "image/png" };
  }

  // WebP: RIFF .... WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { ext: "webp", mime: "image/webp" };
  }

  return null;
}
