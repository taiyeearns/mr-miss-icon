import type {
  ContestantCategory,
  RecordSource,
  RegistrationInterest,
  RegistrationStatus,
} from "@/types/database";

export type DateRangeFilter = "all" | "today" | "7d" | "30d";
export type PhotoFilter = "all" | "has_photo" | "missing_photo";

export interface LinkedContestantSummary {
  id: string;
  title: string;
  category: ContestantCategory;
  isPublished: boolean;
  isActive: boolean;
  promotedAt: string;
}

export interface LinkedNomineeSummary {
  id: string;
  categoryId: string;
  categoryName: string | null;
  displayName: string;
  isPublished: boolean;
  createdAt: string;
}

export interface AdminAuditEntry {
  id: string;
  action: string;
  adminName: string;
  details: Record<string, unknown> | null;
  createdAt: string;
}

export interface AdminPersonRecord {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  phoneClean: string;
  whatsappNumber: string;
  whatsappClean: string;
  whatsappSameAsPhone: boolean;
  faculty: string;
  department: string;
  level: string;
  instagramHandle: string | null;
  photoPath: string | null;
  signedPhotoUrl: string | null;
  interest: RegistrationInterest;
  awardCategoryInterestId: string | null;
  awardCategoryInterestName: string | null;
  note: string | null;
  source: RecordSource;
  registrationRef: string;
  consentGiven: boolean;
  consentAt: string | null;
  status: RegistrationStatus;
  adminNotes: string | null;
  duplicateAttemptCount: number;
  lastDuplicateAttemptAt: string | null;
  createdAt: string;
  updatedAt: string;
  contestant: LinkedContestantSummary | null;
  nominees: LinkedNomineeSummary[];
}

export interface StatusCounts {
  all: number;
  new: number;
  reviewed: number;
  contacted: number;
  approved: number;
  rejected: number;
}

export interface AdminPeopleListResult {
  items: AdminPersonRecord[];
  totalCount: number;
  page: number;
  pageSize: number;
  statusCounts: StatusCounts;
  faculties: string[];
  awardCategories: { id: string; name: string }[];
}

export const INTEREST_LABELS: Record<RegistrationInterest, string> = {
  contestant_mr: "Contestant: Mr ICON",
  contestant_miss: "Contestant: Miss ICON",
  award_nominee: "Award nominee",
  attendee: "Attendee / Supporter",
};

export const STATUS_LABELS: Record<RegistrationStatus, string> = {
  new: "New",
  reviewed: "Reviewed",
  contacted: "Contacted",
  approved: "Approved",
  rejected: "Rejected",
};

export const STATUS_BADGE_CLASSES: Record<RegistrationStatus, string> = {
  new: "border-gold/50 bg-gold/15 text-ink",
  reviewed: "border-line bg-soft text-ink",
  contacted: "border-sky-200 bg-sky-50 text-sky-900",
  approved: "border-emerald-200 bg-emerald-50 text-emerald-900",
  rejected: "border-rose-200 bg-rose-50 text-rose-900",
};

export const SOURCE_LABELS: Record<RecordSource, string> = {
  homepage: "Homepage",
  register_page: "Register page",
  admin_created: "Admin created",
};

export function formatWhatsAppUrl(whatsappClean: string): string | null {
  const digits = whatsappClean.replace(/\D/g, "");
  if (digits.length < 10) return null;
  if (digits.length === 10) {
    return `https://wa.me/234${digits}`;
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    return `https://wa.me/234${digits.slice(1)}`;
  }
  return `https://wa.me/${digits}`;
}

export function formatAdminDate(iso: string | null): string {
  if (!iso) return "Not recorded";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Invalid date";
  return d.toLocaleString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
