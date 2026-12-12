import "server-only";

import { randomUUID } from "crypto";
import { DEFAULT_AWARD_CATEGORY_TITLES } from "@/lib/award-constants";
import type {
  AdminAwardCategoryRecord,
  AdminAwardNomineeRecord,
  AdminCategoriesPageData,
  AdminNomineesPageData,
  NomineePersonOption,
} from "@/lib/admin/awards-shared";
import {
  copyPrivatePhotoToPublicBucket,
  revalidatePublicSiteCache,
} from "@/lib/admin/contestants";
import {
  detectImageTypeFromBytes,
  MAX_REGISTRATION_PHOTO_BYTES,
} from "@/lib/registration";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

export { copyPrivatePhotoToPublicBucket, revalidatePublicSiteCache };

export const STARTER_AWARD_CATEGORIES = DEFAULT_AWARD_CATEGORY_TITLES.map(
  (cat, idx) => ({
    name: cat.title,
    description: null as string | null,
    display_order: idx + 1,
    is_published: false,
    is_archived: false,
  })
);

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

export async function fetchAdminCategoriesData(): Promise<AdminCategoriesPageData> {
  const admin = createAdminSupabaseClient();

  const [catsRes, nomineesRes, settingsRes] = await Promise.all([
    admin
      .from("award_categories")
      .select("*")
      .order("is_archived", { ascending: true })
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: true }),
    admin
      .from("award_nominees")
      .select("id, category_id, is_published, cached_votes"),
    admin
      .from("site_settings")
      .select("nominees_published")
      .eq("id", 1)
      .maybeSingle(),
  ]);

  if (catsRes.error) {
    throw new Error(catsRes.error.message);
  }
  if (nomineesRes.error) {
    throw new Error(nomineesRes.error.message);
  }

  const statsMap = new Map<
    string,
    { total: number; published: number; votes: number }
  >();
  for (const n of nomineesRes.data ?? []) {
    const cur = statsMap.get(n.category_id) ?? {
      total: 0,
      published: 0,
      votes: 0,
    };
    cur.total += 1;
    if (n.is_published) cur.published += 1;
    cur.votes += n.cached_votes ?? 0;
    statsMap.set(n.category_id, cur);
  }

  const items: AdminAwardCategoryRecord[] = (catsRes.data ?? []).map((cat) => {
    const st = statsMap.get(cat.id) ?? { total: 0, published: 0, votes: 0 };
    return {
      id: cat.id,
      name: cat.name,
      description: cat.description,
      displayOrder: cat.display_order,
      isPublished: cat.is_published,
      isArchived: cat.is_archived,
      totalNominees: st.total,
      publishedNominees: st.published,
      totalVotes: st.votes,
      createdAt: cat.created_at,
      updatedAt: cat.updated_at,
    };
  });

  return {
    items,
    nomineesPublished: Boolean(settingsRes.data?.nominees_published),
  };
}

export async function fetchAdminNomineesData(): Promise<AdminNomineesPageData> {
  const admin = createAdminSupabaseClient();

  const [nomineesRes, catsRes, peopleRes, settingsRes] = await Promise.all([
    admin
      .from("award_nominees")
      .select("*")
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: true }),
    admin
      .from("award_categories")
      .select("id, name, is_published, is_archived, display_order")
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: true }),
    admin
      .from("people")
      .select(
        "id, full_name, registration_ref, faculty, department, interest, photo_url"
      )
      .order("created_at", { ascending: false }),
    admin
      .from("site_settings")
      .select("nominees_published")
      .eq("id", 1)
      .maybeSingle(),
  ]);

  if (nomineesRes.error) throw new Error(nomineesRes.error.message);
  if (catsRes.error) throw new Error(catsRes.error.message);
  if (peopleRes.error) throw new Error(peopleRes.error.message);

  const catMap = new Map<
    string,
    { id: string; name: string; isPublished: boolean; isArchived: boolean }
  >();
  for (const cat of catsRes.data ?? []) {
    catMap.set(cat.id, {
      id: cat.id,
      name: cat.name,
      isPublished: cat.is_published,
      isArchived: cat.is_archived,
    });
  }

  const personMap = new Map<
    string,
    {
      id: string;
      fullName: string;
      registrationRef: string;
      faculty: string;
      department: string;
      interest: string;
      photoUrl: string | null;
    }
  >();
  for (const p of peopleRes.data ?? []) {
    personMap.set(p.id, {
      id: p.id,
      fullName: p.full_name,
      registrationRef: p.registration_ref,
      faculty: p.faculty,
      department: p.department,
      interest: p.interest,
      photoUrl: p.photo_url,
    });
  }

  const allPaths: (string | null)[] = [];
  for (const n of nomineesRes.data ?? []) {
    allPaths.push(n.photo_url);
    if (n.person_id) {
      allPaths.push(personMap.get(n.person_id)?.photoUrl ?? null);
    }
  }
  const previewMap = await resolvePreviewUrls(allPaths);

  const personAssignments = new Map<
    string,
    { categoryId: string; categoryName: string }[]
  >();

  const items: AdminAwardNomineeRecord[] = (nomineesRes.data ?? []).map((n) => {
    const cat = catMap.get(n.category_id);
    const person = n.person_id ? personMap.get(n.person_id) : undefined;
    const effectivePath = n.photo_url ?? person?.photoUrl ?? null;

    if (n.person_id && !n.is_organisation && cat) {
      const list = personAssignments.get(n.person_id) ?? [];
      list.push({ categoryId: cat.id, categoryName: cat.name });
      personAssignments.set(n.person_id, list);
    }

    return {
      id: n.id,
      categoryId: n.category_id,
      categoryName: cat?.name ?? "Unknown category",
      categoryIsPublished: Boolean(cat?.isPublished && !cat?.isArchived),
      personId: n.person_id,
      personFullName: person?.fullName ?? null,
      personRegistrationRef: person?.registrationRef ?? null,
      displayName: n.display_name,
      shortLine: n.short_line,
      isOrganisation: n.is_organisation,
      nomineePhotoPath: n.photo_url,
      personPhotoPath: person?.photoUrl ?? null,
      previewPhotoUrl: effectivePath
        ? (previewMap.get(effectivePath) ?? null)
        : null,
      hasAnyPhoto: Boolean(effectivePath),
      hasPublicPhoto: isHttpUrl(n.photo_url),
      cachedVotes: n.cached_votes,
      displayOrder: n.display_order,
      isPublished: n.is_published,
      createdAt: n.created_at,
      updatedAt: n.updated_at,
    };
  });

  const people: NomineePersonOption[] = (peopleRes.data ?? []).map((p) => ({
    id: p.id,
    fullName: p.full_name,
    registrationRef: p.registration_ref,
    faculty: p.faculty,
    department: p.department,
    interest: p.interest,
    hasPhoto: Boolean(p.photo_url),
    existingNomineeCategories: personAssignments.get(p.id) ?? [],
  }));

  return {
    items,
    categories: (catsRes.data ?? []).map((c) => ({
      id: c.id,
      name: c.name,
      isPublished: c.is_published,
      isArchived: c.is_archived,
    })),
    people,
    nomineesPublished: Boolean(settingsRes.data?.nominees_published),
  };
}

export async function uploadNomineePhoto(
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
  const objectPath = `nominees/${randomUUID()}.${detected.ext}`;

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
