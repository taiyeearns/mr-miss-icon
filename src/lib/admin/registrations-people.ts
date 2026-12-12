import "server-only";

import { randomUUID } from "crypto";
import type {
  AdminRole,
  RecordSource,
  RegistrationInterest,
  RegistrationStatus,
} from "@/types/database";
import {
  type AdminAuditEntry,
  type AdminPeopleListResult,
  type AdminPersonRecord,
  type DateRangeFilter,
  INTEREST_LABELS,
  type LinkedContestantSummary,
  type LinkedNomineeSummary,
  type PhotoFilter,
  STATUS_LABELS,
  type StatusCounts,
} from "@/lib/admin/people-shared";
import {
  detectImageTypeFromBytes,
  MAX_REGISTRATION_PHOTO_BYTES,
} from "@/lib/registration";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

export type {
  AdminAuditEntry,
  AdminPeopleListResult,
  AdminPersonRecord,
  DateRangeFilter,
  PhotoFilter,
  StatusCounts,
};

export interface AdminDirectoryFilters {
  page?: number;
  pageSize?: number;
  status?: RegistrationStatus | "all";
  interest?: RegistrationInterest | "all";
  faculty?: string;
  dateRange?: DateRangeFilter;
  photo?: PhotoFilter;
  source?: RecordSource | "all";
  search?: string;
}

export function sanitizeCsvCell(value: string | number | null | undefined): string {
  const str = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildRegistrationsCsv(rows: AdminPersonRecord[]): string {
  const header = [
    "Reference",
    "Full Name",
    "Phone (Call Line)",
    "WhatsApp Number",
    "Email",
    "Interest",
    "Faculty",
    "Department",
    "Level",
    "Status",
    "Date Registered",
  ]
    .map(sanitizeCsvCell)
    .join(",");

  const body = rows.map((row) =>
    [
      row.registrationRef,
      row.fullName,
      row.phone,
      row.whatsappNumber,
      row.email,
      INTEREST_LABELS[row.interest] ?? row.interest,
      row.faculty,
      row.department,
      row.level,
      STATUS_LABELS[row.status] ?? row.status,
      row.createdAt,
    ]
      .map(sanitizeCsvCell)
      .join(",")
  );

  return [header, ...body].join("\r\n");
}

function getDateCutoffIso(range: DateRangeFilter): string | null {
  if (range === "all") return null;
  const now = new Date();
  if (range === "today") {
    const startOfDay = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
    );
    return startOfDay.toISOString();
  }
  if (range === "7d") {
    return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
  }
  if (range === "30d") {
    return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
  }
  return null;
}

async function resolveSignedPhotoMap(
  paths: (string | null)[]
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const privatePaths = Array.from(
    new Set(
      paths.filter(
        (p): p is string => Boolean(p && !p.startsWith("http://") && !p.startsWith("https://"))
      )
    )
  );

  for (const p of paths) {
    if (p && (p.startsWith("http://") || p.startsWith("https://"))) {
      map.set(p, p);
    }
  }

  if (privatePaths.length === 0) return map;

  const admin = createAdminSupabaseClient();
  const { data, error } = await admin.storage
    .from("registration-photos")
    .createSignedUrls(privatePaths, 3600);

  if (!error && data) {
    for (const item of data) {
      if (item.path && item.signedUrl) {
        map.set(item.path, item.signedUrl);
      }
    }
  }

  return map;
}

interface RawPersonRow {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  phone_clean: string;
  whatsapp_number: string;
  whatsapp_clean: string;
  whatsapp_same_as_phone: boolean;
  faculty: string;
  department: string;
  level: string;
  instagram_handle: string | null;
  photo_url: string | null;
  interest: RegistrationInterest;
  award_category_interest_id: string | null;
  note: string | null;
  source: RecordSource;
  registration_ref: string;
  consent_given: boolean;
  consent_at: string | null;
  status: RegistrationStatus;
  admin_notes: string | null;
  duplicate_attempt_count: number;
  last_duplicate_attempt_at: string | null;
  created_at: string;
  updated_at: string;
}

async function enrichPeopleRows(
  rows: RawPersonRow[]
): Promise<AdminPersonRecord[]> {
  if (rows.length === 0) return [];

  const admin = createAdminSupabaseClient();
  const personIds = rows.map((r) => r.id);
  const interestCategoryIds = Array.from(
    new Set(
      rows
        .map((r) => r.award_category_interest_id)
        .filter((id): id is string => Boolean(id))
    )
  );

  const [signedMap, contestantsRes, nomineesRes, categoriesRes] =
    await Promise.all([
      resolveSignedPhotoMap(rows.map((r) => r.photo_url)),
      admin
        .from("contestants")
        .select("id, person_id, title, category, is_published, is_active, promoted_at")
        .in("person_id", personIds),
      admin
        .from("award_nominees")
        .select("id, person_id, category_id, display_name, is_published, created_at")
        .in("person_id", personIds),
      interestCategoryIds.length > 0
        ? admin
            .from("award_categories")
            .select("id, name")
            .in("id", interestCategoryIds)
        : Promise.resolve({ data: [] as { id: string; name: string }[] }),
    ]);

  const nomineeCategoryIds = Array.from(
    new Set(
      (nomineesRes.data ?? [])
        .map((n) => n.category_id)
        .filter((id): id is string => Boolean(id))
    )
  );
  const missingNomCatIds = nomineeCategoryIds.filter(
    (id) => !(categoriesRes.data ?? []).some((c) => c.id === id)
  );

  let extraNomCategories: { id: string; name: string }[] = [];
  if (missingNomCatIds.length > 0) {
    const { data } = await admin
      .from("award_categories")
      .select("id, name")
      .in("id", missingNomCatIds);
    extraNomCategories = data ?? [];
  }

  const categoryNameMap = new Map<string, string>();
  for (const cat of [...(categoriesRes.data ?? []), ...extraNomCategories]) {
    categoryNameMap.set(cat.id, cat.name);
  }

  const contestantMap = new Map<string, LinkedContestantSummary>();
  for (const c of contestantsRes.data ?? []) {
    contestantMap.set(c.person_id, {
      id: c.id,
      title: c.title,
      category: c.category,
      isPublished: c.is_published,
      isActive: c.is_active,
      promotedAt: c.promoted_at,
    });
  }

  const nomineeMap = new Map<string, LinkedNomineeSummary[]>();
  for (const n of nomineesRes.data ?? []) {
    if (!n.person_id) continue;
    const list = nomineeMap.get(n.person_id) ?? [];
    list.push({
      id: n.id,
      categoryId: n.category_id,
      categoryName: categoryNameMap.get(n.category_id) ?? null,
      displayName: n.display_name,
      isPublished: n.is_published,
      createdAt: n.created_at,
    });
    nomineeMap.set(n.person_id, list);
  }

  return rows.map((row) => ({
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    phoneClean: row.phone_clean,
    whatsappNumber: row.whatsapp_number,
    whatsappClean: row.whatsapp_clean,
    whatsappSameAsPhone: row.whatsapp_same_as_phone,
    faculty: row.faculty,
    department: row.department,
    level: row.level,
    instagramHandle: row.instagram_handle,
    photoPath: row.photo_url,
    signedPhotoUrl: row.photo_url ? (signedMap.get(row.photo_url) ?? null) : null,
    interest: row.interest,
    awardCategoryInterestId: row.award_category_interest_id,
    awardCategoryInterestName: row.award_category_interest_id
      ? (categoryNameMap.get(row.award_category_interest_id) ?? null)
      : null,
    note: row.note,
    source: row.source,
    registrationRef: row.registration_ref,
    consentGiven: row.consent_given,
    consentAt: row.consent_at,
    status: row.status,
    adminNotes: row.admin_notes,
    duplicateAttemptCount: row.duplicate_attempt_count,
    lastDuplicateAttemptAt: row.last_duplicate_attempt_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    contestant: contestantMap.get(row.id) ?? null,
    nominees: nomineeMap.get(row.id) ?? [],
  }));
}

export async function fetchAdminPeopleList(
  filters: AdminDirectoryFilters = {}
): Promise<AdminPeopleListResult> {
  const admin = createAdminSupabaseClient();
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(200, Math.max(5, filters.pageSize ?? 25));
  const status = filters.status ?? "all";
  const interest = filters.interest ?? "all";
  const faculty = (filters.faculty ?? "all").trim();
  const dateRange = filters.dateRange ?? "all";
  const photo = filters.photo ?? "all";
  const source = filters.source ?? "all";
  const search = (filters.search ?? "").trim();

  let query = admin
    .from("people")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false });

  if (status !== "all") {
    query = query.eq("status", status);
  }
  if (interest !== "all") {
    query = query.eq("interest", interest);
  }
  if (faculty && faculty !== "all") {
    query = query.eq("faculty", faculty);
  }
  if (source !== "all") {
    query = query.eq("source", source);
  }
  if (photo === "has_photo") {
    query = query.not("photo_url", "is", null);
  } else if (photo === "missing_photo") {
    query = query.is("photo_url", null);
  }

  const dateCutoff = getDateCutoffIso(dateRange);
  if (dateCutoff) {
    query = query.gte("created_at", dateCutoff);
  }

  if (search) {
    const safeSearch = search.replace(/[,%()]/g, " ").trim();
    if (safeSearch) {
      query = query.or(
        `full_name.ilike.%${safeSearch}%,email.ilike.%${safeSearch}%,phone.ilike.%${safeSearch}%,whatsapp_number.ilike.%${safeSearch}%,registration_ref.ilike.%${safeSearch}%`
      );
    }
  }

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  query = query.range(from, to);

  const [listRes, allMetaRes, awardCategoriesRes] = await Promise.all([
    query,
    admin.from("people").select("status, faculty"),
    admin
      .from("award_categories")
      .select("id, name")
      .eq("is_archived", false)
      .order("display_order", { ascending: true }),
  ]);

  if (listRes.error) {
    throw new Error(listRes.error.message);
  }

  const statusCounts: StatusCounts = {
    all: 0,
    new: 0,
    reviewed: 0,
    contacted: 0,
    approved: 0,
    rejected: 0,
  };
  const facultySet = new Set<string>();

  for (const row of allMetaRes.data ?? []) {
    statusCounts.all += 1;
    statusCounts[row.status] += 1;
    if (row.faculty) facultySet.add(row.faculty);
  }

  const items = await enrichPeopleRows((listRes.data ?? []) as RawPersonRow[]);

  return {
    items,
    totalCount: listRes.count ?? items.length,
    page,
    pageSize,
    statusCounts,
    faculties: Array.from(facultySet).sort((a, b) => a.localeCompare(b)),
    awardCategories: awardCategoriesRes.data ?? [],
  };
}

export async function fetchAdminPeopleExportRows(
  filters: AdminDirectoryFilters & { ids?: string[] }
): Promise<AdminPersonRecord[]> {
  const admin = createAdminSupabaseClient();

  let query = admin
    .from("people")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(5000);

  if (filters.ids && filters.ids.length > 0) {
    query = query.in("id", filters.ids);
  } else {
    const status = filters.status ?? "all";
    const interest = filters.interest ?? "all";
    const faculty = (filters.faculty ?? "all").trim();
    const dateRange = filters.dateRange ?? "all";
    const photo = filters.photo ?? "all";
    const source = filters.source ?? "all";
    const search = (filters.search ?? "").trim();

    if (status !== "all") query = query.eq("status", status);
    if (interest !== "all") query = query.eq("interest", interest);
    if (faculty && faculty !== "all") query = query.eq("faculty", faculty);
    if (source !== "all") query = query.eq("source", source);
    if (photo === "has_photo") query = query.not("photo_url", "is", null);
    else if (photo === "missing_photo") query = query.is("photo_url", null);

    const dateCutoff = getDateCutoffIso(dateRange);
    if (dateCutoff) query = query.gte("created_at", dateCutoff);

    if (search) {
      const safeSearch = search.replace(/[,%()]/g, " ").trim();
      if (safeSearch) {
        query = query.or(
          `full_name.ilike.%${safeSearch}%,email.ilike.%${safeSearch}%,phone.ilike.%${safeSearch}%,whatsapp_number.ilike.%${safeSearch}%,registration_ref.ilike.%${safeSearch}%`
        );
      }
    }
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message);
  }

  return enrichPeopleRows((data ?? []) as RawPersonRow[]);
}

export async function fetchAdminPersonDetail(personId: string): Promise<{
  person: AdminPersonRecord | null;
  history: AdminAuditEntry[];
}> {
  const admin = createAdminSupabaseClient();

  const [{ data: row, error }, { data: auditRows }] = await Promise.all([
    admin.from("people").select("*").eq("id", personId).maybeSingle(),
    admin
      .from("audit_log")
      .select("id, action, admin_id, details, created_at")
      .eq("target_id", personId)
      .order("created_at", { ascending: false })
      .limit(25),
  ]);

  if (error || !row) {
    return { person: null, history: [] };
  }

  const [enriched] = await enrichPeopleRows([row as RawPersonRow]);

  const adminIds = Array.from(
    new Set(
      (auditRows ?? [])
        .map((a) => a.admin_id)
        .filter((id): id is string => Boolean(id))
    )
  );
  const adminNames = new Map<string, string>();
  if (adminIds.length > 0) {
    const { data: profiles } = await admin
      .from("admin_profiles")
      .select("id, display_name")
      .in("id", adminIds);
    for (const p of profiles ?? []) {
      adminNames.set(p.id, p.display_name);
    }
  }

  const history: AdminAuditEntry[] = (auditRows ?? []).map((entry) => ({
    id: entry.id,
    action: entry.action,
    adminName: entry.admin_id
      ? (adminNames.get(entry.admin_id) ?? "Admin")
      : "System",
    details:
      entry.details &&
      typeof entry.details === "object" &&
      !Array.isArray(entry.details)
        ? (entry.details as Record<string, unknown>)
        : null,
    createdAt: entry.created_at,
  }));

  return { person: enriched ?? null, history };
}

export async function recordAdminAuditLog({
  adminId,
  action,
  targetType,
  targetId,
  details,
}: {
  adminId: string;
  action: string;
  targetType: string;
  targetId?: string | null;
  details?: Record<string, unknown> | null;
  role?: AdminRole;
}) {
  const admin = createAdminSupabaseClient();
  const { error } = await admin.from("audit_log").insert({
    admin_id: adminId,
    action,
    target_type: targetType,
    target_id: targetId ?? null,
    details: (details as never) ?? null,
  });

  if (error) {
    console.error("Failed to insert audit_log entry:", error);
  }
}

export async function uploadPrivatePersonPhoto(
  file: File,
  folder: "people" | "registrations" = "people"
): Promise<
  | { ok: true; objectPath: string }
  | { ok: false; error: string; status: number }
> {
  if (file.size === 0) {
    return { ok: false, error: "Uploaded photo file is empty.", status: 400 };
  }
  if (file.size > MAX_REGISTRATION_PHOTO_BYTES) {
    return {
      ok: false,
      error: "Photo must be 5 MB or smaller.",
      status: 400,
    };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const detected = detectImageTypeFromBytes(buffer);
  if (!detected) {
    return {
      ok: false,
      error: "Please upload a JPG, PNG, or WebP image.",
      status: 400,
    };
  }

  const objectPath = `${folder}/${randomUUID()}.${detected.ext}`;
  const admin = createAdminSupabaseClient();
  const { error } = await admin.storage
    .from("registration-photos")
    .upload(objectPath, buffer, {
      contentType: detected.mime,
      upsert: false,
    });

  if (error) {
    console.error("Admin private photo upload error:", error);
    return {
      ok: false,
      error: "Unable to upload photo right now. Please try again.",
      status: 500,
    };
  }

  return { ok: true, objectPath };
}
