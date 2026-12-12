import { NextResponse } from "next/server";
import { canEditContent, canManageSettings } from "@/lib/admin-permissions";
import {
  copyPrivatePhotoToPublicBucket,
  fetchAdminNomineesData,
  revalidatePublicSiteCache,
  uploadNomineePhoto,
} from "@/lib/admin/awards";
import { recordAdminAuditLog } from "@/lib/admin/registrations-people";
import { getAdminSession } from "@/lib/supabase/admin-auth";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const data = await fetchAdminNomineesData();
  return NextResponse.json({ ok: true, ...data });
}

/**
 * Super-admin toggle for global site_settings.nominees_published switch.
 */
export async function PATCH(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  if (!canManageSettings(session.role)) {
    return NextResponse.json(
      { error: "Only a super admin can change the global nominees switch." },
      { status: 403 }
    );
  }

  const body = (await request.json().catch(() => null)) as {
    nomineesPublished?: unknown;
  } | null;

  if (typeof body?.nomineesPublished !== "boolean") {
    return NextResponse.json(
      { error: "Provide nomineesPublished boolean." },
      { status: 400 }
    );
  }

  const admin = createAdminSupabaseClient();
  const { error } = await admin
    .from("site_settings")
    .update({
      nominees_published: body.nomineesPublished,
      updated_by: session.userId,
    })
    .eq("id", 1);

  if (error) {
    return NextResponse.json(
      { error: "Unable to update nominees visibility." },
      { status: 500 }
    );
  }

  await recordAdminAuditLog({
    adminId: session.userId,
    action: body.nomineesPublished
      ? "publish_award_nominees_global"
      : "unpublish_award_nominees_global",
    targetType: "site_settings",
    details: { nomineesPublished: body.nomineesPublished },
  });

  revalidatePublicSiteCache();
  const data = await fetchAdminNomineesData();
  return NextResponse.json({ ok: true, ...data });
}

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  if (!canEditContent(session.role)) {
    return NextResponse.json(
      { error: "Your role does not allow adding award nominees." },
      { status: 403 }
    );
  }

  const contentType = request.headers.get("content-type") ?? "";
  let categoryId = "";
  let isOrganisation = false;
  let personId: string | null = null;
  let displayName = "";
  let shortLine: string | null = null;
  let displayOrder: number | null = null;
  let requestedPublished = false;
  let allowMultipleCategories = false;
  let photoFile: File | null = null;

  if (contentType.includes("multipart/form-data")) {
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return NextResponse.json({ error: "Invalid form data." }, { status: 400 });
    }
    categoryId = String(formData.get("categoryId") ?? "").trim();
    isOrganisation = String(formData.get("isOrganisation") ?? "") === "true";
    const rawPersonId = String(formData.get("personId") ?? "").trim();
    personId = rawPersonId ? rawPersonId : null;
    displayName = String(formData.get("displayName") ?? "").trim();
    shortLine = String(formData.get("shortLine") ?? "").trim() || null;
    const rawOrder = String(formData.get("displayOrder") ?? "").trim();
    if (rawOrder !== "" && Number.isFinite(Number(rawOrder))) {
      displayOrder = Math.max(0, Math.floor(Number(rawOrder)));
    }
    requestedPublished = String(formData.get("isPublished") ?? "") === "true";
    allowMultipleCategories =
      String(formData.get("allowMultipleCategories") ?? "") === "true";
    const fileEntry = formData.get("photo");
    if (fileEntry instanceof File && fileEntry.size > 0) {
      photoFile = fileEntry;
    }
  } else {
    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!body) {
      return NextResponse.json(
        { error: "Invalid request body." },
        { status: 400 }
      );
    }
    categoryId = typeof body.categoryId === "string" ? body.categoryId.trim() : "";
    isOrganisation = body.isOrganisation === true;
    personId =
      typeof body.personId === "string" && body.personId.trim()
        ? body.personId.trim()
        : null;
    displayName =
      typeof body.displayName === "string" ? body.displayName.trim() : "";
    shortLine =
      typeof body.shortLine === "string" ? body.shortLine.trim() || null : null;
    if (
      typeof body.displayOrder === "number" &&
      Number.isFinite(body.displayOrder)
    ) {
      displayOrder = Math.max(0, Math.floor(body.displayOrder));
    }
    requestedPublished = body.isPublished === true;
    allowMultipleCategories = body.allowMultipleCategories === true;
  }

  if (!UUID_PATTERN.test(categoryId)) {
    return NextResponse.json(
      { error: "Select an award category." },
      { status: 400 }
    );
  }

  const admin = createAdminSupabaseClient();

  const { data: categoryRow } = await admin
    .from("award_categories")
    .select("id, name, is_archived")
    .eq("id", categoryId)
    .maybeSingle();

  if (!categoryRow || categoryRow.is_archived) {
    return NextResponse.json(
      { error: "Selected category was not found or is archived." },
      { status: 404 }
    );
  }

  let personRow: {
    id: string;
    full_name: string;
    faculty: string;
    photo_url: string | null;
  } | null = null;

  if (personId) {
    if (!UUID_PATTERN.test(personId)) {
      return NextResponse.json(
        { error: "Invalid person selection." },
        { status: 400 }
      );
    }
    const { data: p } = await admin
      .from("people")
      .select("id, full_name, faculty, photo_url")
      .eq("id", personId)
      .maybeSingle();
    if (!p) {
      return NextResponse.json(
        { error: "Selected person was not found." },
        { status: 404 }
      );
    }
    personRow = p;
  }

  if (!isOrganisation && !personRow) {
    return NextResponse.json(
      { error: "Select an existing person, or switch to Organisation / Brand." },
      { status: 400 }
    );
  }

  const resolvedDisplayName = isOrganisation
    ? displayName
    : displayName || personRow?.full_name || "";

  if (resolvedDisplayName.length < 2) {
    return NextResponse.json(
      { error: "Enter a display name for the nominee or brand." },
      { status: 400 }
    );
  }

  const resolvedShortLine =
    shortLine ?? (!isOrganisation && personRow ? personRow.faculty : null);

  // One person can be a nominee in only one category unless a super admin overrides it
  let usedSuperAdminOverride = false;
  if (!isOrganisation && personRow) {
    const { data: existingAssignments } = await admin
      .from("award_nominees")
      .select("id, category_id")
      .eq("person_id", personRow.id)
      .eq("is_organisation", false);

    if (existingAssignments && existingAssignments.length > 0) {
      const sameCategory = existingAssignments.some(
        (row) => row.category_id === categoryId
      );
      if (sameCategory) {
        return NextResponse.json(
          {
            error: `${personRow.full_name} is already a nominee in ${categoryRow.name}.`,
          },
          { status: 409 }
        );
      }

      const assignedCategoryIds = existingAssignments.map((a) => a.category_id);
      const { data: assignedCats } = await admin
        .from("award_categories")
        .select("name")
        .in("id", assignedCategoryIds);
      const assignedNames =
        (assignedCats ?? []).map((c) => c.name).join(", ") || "another category";

      if (session.role !== "super_admin") {
        return NextResponse.json(
          {
            error: `${personRow.full_name} is already nominated in ${assignedNames}. Only a super admin can assign a second category.`,
          },
          { status: 403 }
        );
      }

      if (!allowMultipleCategories) {
        return NextResponse.json(
          {
            requiresOverride: true,
            existingCategories: assignedNames,
            error: `${personRow.full_name} is already nominated in ${assignedNames}. Confirm super-admin override to add them to a second category.`,
          },
          { status: 409 }
        );
      }

      usedSuperAdminOverride = true;
    }
  }

  let storedPhotoUrl: string | null = null;
  if (photoFile) {
    const uploadRes = await uploadNomineePhoto(photoFile, requestedPublished);
    if (!uploadRes.ok) {
      return NextResponse.json(
        { error: uploadRes.error },
        { status: uploadRes.status }
      );
    }
    storedPhotoUrl = uploadRes.storedPathOrUrl;
  }

  if (requestedPublished) {
    const candidatePath = storedPhotoUrl ?? personRow?.photo_url ?? null;
    if (!candidatePath) {
      return NextResponse.json(
        {
          error:
            "Upload a photo or logo before publishing this nominee. You can save as unpublished first.",
        },
        { status: 400 }
      );
    }

    if (
      !candidatePath.startsWith("http://") &&
      !candidatePath.startsWith("https://")
    ) {
      const copied = await copyPrivatePhotoToPublicBucket(
        candidatePath,
        "nominees"
      );
      if (!copied.ok) {
        return NextResponse.json({ error: copied.error }, { status: 400 });
      }
      storedPhotoUrl = copied.publicUrl;
    } else if (!storedPhotoUrl) {
      storedPhotoUrl = candidatePath;
    }
  }

  let finalOrder = displayOrder;
  if (finalOrder === null) {
    const { data: maxRow } = await admin
      .from("award_nominees")
      .select("display_order")
      .eq("category_id", categoryId)
      .order("display_order", { ascending: false })
      .limit(1)
      .maybeSingle();
    finalOrder = (maxRow?.display_order ?? 0) + 1;
  }

  const { data: inserted, error: insertErr } = await admin
    .from("award_nominees")
    .insert({
      category_id: categoryId,
      person_id: personRow?.id ?? null,
      display_name: resolvedDisplayName,
      short_line: resolvedShortLine,
      photo_url: storedPhotoUrl,
      is_organisation: isOrganisation,
      display_order: finalOrder,
      is_published: requestedPublished,
    })
    .select("id")
    .single();

  if (insertErr || !inserted) {
    return NextResponse.json(
      { error: "Unable to create nominee record." },
      { status: 500 }
    );
  }

  await recordAdminAuditLog({
    adminId: session.userId,
    action: isOrganisation ? "create_org_nominee" : "promote_person_nominee",
    targetType: personRow ? "people" : "award_nominees",
    targetId: personRow?.id ?? inserted.id,
    details: {
      nomineeId: inserted.id,
      categoryId,
      categoryName: categoryRow.name,
      displayName: resolvedDisplayName,
      isPublished: requestedPublished,
      superAdminOverride: usedSuperAdminOverride,
    },
  });

  revalidatePublicSiteCache();
  const data = await fetchAdminNomineesData();
  return NextResponse.json(
    { ok: true, id: inserted.id, ...data },
    { status: 201 }
  );
}
