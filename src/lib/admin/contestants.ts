import "server-only";

import { randomUUID } from "crypto";
import { revalidatePath, revalidateTag } from "next/cache";
import type { ContestantCategory, RegistrationInterest } from "@/types/database";
import type {
  AdminContestantRecord,
  AdminContestantsPageData,
  PromotablePersonOption,
} from "@/lib/admin/contestants-shared";
import {
  detectImageTypeFromBytes,
  MAX_REGISTRATION_PHOTO_BYTES,
} from "@/lib/registration";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

export type {
  AdminContestantRecord,
  AdminContestantsPageData,
  PromotablePersonOption,
};

function isHttpUrl(value: string | null | undefined): value is string {
  return Boolean(
    value && (value.startsWith("http://") || value.startsWith("https://"))
  );
}

async function resolvePreviewUrls(
  paths: (string | null)[]
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const privatePaths: string[] = [];

  for (const path of paths) {
    if (!path) continue;
    if (isHttpUrl(path)) {
      map.set(path, path);
    } else {
      privatePaths.push(path);
    }
  }

  const uniquePrivate = Array.from(new Set(privatePaths));
  if (uniquePrivate.length === 0) return map;

  const admin = createAdminSupabaseClient();
  const { data } = await admin.storage
    .from("registration-photos")
    .createSignedUrls(uniquePrivate, 3600);

  if (data) {
    for (const item of data) {
      if (item.path && item.signedUrl) {
        map.set(item.path, item.signedUrl);
      }
    }
  }

  return map;
}

export async function fetchAdminContestantsData(): Promise<AdminContestantsPageData> {
  const admin = createAdminSupabaseClient();

  const [contestantsRes, peopleRes, profilesRes] = await Promise.all([
    admin
      .from("contestants")
      .select("*")
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: true }),
    admin
      .from("people")
      .select("id, full_name, registration_ref, faculty, department, level, interest, photo_url")
      .order("created_at", { ascending: false }),
    admin.from("admin_profiles").select("id, display_name"),
  ]);

  if (contestantsRes.error) {
    throw new Error(contestantsRes.error.message);
  }
  if (peopleRes.error) {
    throw new Error(peopleRes.error.message);
  }

  const personMap = new Map<
    string,
    {
      id: string;
      full_name: string;
      registration_ref: string;
      faculty: string;
      department: string;
      level: string;
      interest: RegistrationInterest;
      photo_url: string | null;
    }
  >();

  for (const p of peopleRes.data ?? []) {
    personMap.set(p.id, p);
  }

  const adminNameMap = new Map<string, string>();
  for (const prof of profilesRes.data ?? []) {
    adminNameMap.set(prof.id, prof.display_name);
  }

  const allPaths: (string | null)[] = [];
  for (const c of contestantsRes.data ?? []) {
    allPaths.push(c.photo_url);
    allPaths.push(personMap.get(c.person_id)?.photo_url ?? null);
  }
  for (const p of peopleRes.data ?? []) {
    allPaths.push(p.photo_url);
  }

  const previewMap = await resolvePreviewUrls(allPaths);
  const existingContestantPersonIds = new Set<string>();

  const items: AdminContestantRecord[] = (contestantsRes.data ?? []).map((row) => {
    existingContestantPersonIds.add(row.person_id);
    const person = personMap.get(row.person_id);
    const effectivePath = row.photo_url ?? person?.photo_url ?? null;

    return {
      id: row.id,
      personId: row.person_id,
      fullName: person?.full_name ?? "Unknown person",
      registrationRef: person?.registration_ref ?? "",
      faculty: person?.faculty ?? "",
      department: person?.department ?? "",
      level: person?.level ?? "",
      title: row.title,
      category: row.category,
      contestantPhotoPath: row.photo_url,
      personPhotoPath: person?.photo_url ?? null,
      previewPhotoUrl: effectivePath ? (previewMap.get(effectivePath) ?? null) : null,
      hasAnyPhoto: Boolean(effectivePath),
      hasPublicPhoto: isHttpUrl(row.photo_url),
      displayOrder: row.display_order,
      cachedVotes: row.cached_votes,
      isPublished: row.is_published,
      isActive: row.is_active,
      promotedByName: row.promoted_by
        ? (adminNameMap.get(row.promoted_by) ?? "Admin")
        : null,
      promotedAt: row.promoted_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  });

  const eligiblePeople: PromotablePersonOption[] = (peopleRes.data ?? [])
    .filter((p) => !existingContestantPersonIds.has(p.id))
    .map((p) => ({
      id: p.id,
      fullName: p.full_name,
      registrationRef: p.registration_ref,
      faculty: p.faculty,
      department: p.department,
      level: p.level,
      interest: p.interest,
      hasPhoto: Boolean(p.photo_url),
      previewPhotoUrl: p.photo_url ? (previewMap.get(p.photo_url) ?? null) : null,
    }));

  return { items, eligiblePeople };
}

/**
 * Ensures a published contestant photo exists in the public-images bucket.
 * Private registration photos remain private until copied into public-images upon publish.
 */
export async function copyPrivatePhotoToPublicBucket(
  privateObjectPath: string,
  folder: "contestants" | "nominees" = "contestants"
): Promise<{ ok: true; publicUrl: string } | { ok: false; error: string }> {
  if (isHttpUrl(privateObjectPath)) {
    return { ok: true, publicUrl: privateObjectPath };
  }

  const admin = createAdminSupabaseClient();
  const { data: blob, error: dlErr } = await admin.storage
    .from("registration-photos")
    .download(privateObjectPath);

  if (dlErr || !blob) {
    return {
      ok: false,
      error: "Unable to read registration photo for publishing.",
    };
  }

  const buffer = Buffer.from(await blob.arrayBuffer());
  const detected = detectImageTypeFromBytes(buffer);
  if (!detected) {
    return {
      ok: false,
      error: "Stored photo format is invalid. Upload a new JPG, PNG, or WebP.",
    };
  }

  const publicPath = `${folder}/${randomUUID()}.${detected.ext}`;
  const { error: upErr } = await admin.storage
    .from("public-images")
    .upload(publicPath, buffer, {
      contentType: detected.mime,
      upsert: false,
    });

  if (upErr) {
    console.error("Failed copying photo to public-images:", upErr);
    return { ok: false, error: "Failed to publish photo to public storage." };
  }

  const {
    data: { publicUrl },
  } = admin.storage.from("public-images").getPublicUrl(publicPath);

  return { ok: true, publicUrl };
}

export async function uploadContestantPhoto(
  file: File,
  publishToPublicBucket: boolean
): Promise<
  | { ok: true; storedPathOrUrl: string }
  | { ok: false; error: string; status: number }
> {
  if (file.size === 0) {
    return { ok: false, error: "Uploaded photo is empty.", status: 400 };
  }
  if (file.size > MAX_REGISTRATION_PHOTO_BYTES) {
    return { ok: false, error: "Photo must be 5 MB or smaller.", status: 400 };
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

  const admin = createAdminSupabaseClient();
  const objectPath = `contestants/${randomUUID()}.${detected.ext}`;

  if (publishToPublicBucket) {
    const { error } = await admin.storage
      .from("public-images")
      .upload(objectPath, buffer, {
        contentType: detected.mime,
        upsert: false,
      });
    if (error) {
      return { ok: false, error: "Failed to upload public photo.", status: 500 };
    }
    const {
      data: { publicUrl },
    } = admin.storage.from("public-images").getPublicUrl(objectPath);
    return { ok: true, storedPathOrUrl: publicUrl };
  }

  const { error } = await admin.storage
    .from("registration-photos")
    .upload(objectPath, buffer, {
      contentType: detected.mime,
      upsert: false,
    });

  if (error) {
    return { ok: false, error: "Failed to upload private photo.", status: 500 };
  }
  return { ok: true, storedPathOrUrl: objectPath };
}

export function isValidContestantCategory(
  value: string
): value is ContestantCategory {
  return value === "mr_icon" || value === "miss_icon";
}

export function revalidatePublicSiteCache() {
  revalidateTag("public-site-data", { expire: 0 });
  revalidatePath("/", "layout");
}
