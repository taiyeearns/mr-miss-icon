import { NextResponse } from "next/server";
import type { Database } from "@/types/database";
import { canDeleteRecords, canEditContent } from "@/lib/admin-permissions";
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

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  if (!canEditContent(session.role)) {
    return NextResponse.json(
      { error: "Your role does not allow editing nominees." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) {
    return NextResponse.json({ error: "Invalid nominee id." }, { status: 400 });
  }

  const admin = createAdminSupabaseClient();
  const { data: existing } = await admin
    .from("award_nominees")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Nominee not found." }, { status: 404 });
  }

  let personPhotoUrl: string | null = null;
  let personFullName: string | null = null;
  if (existing.person_id) {
    const { data: person } = await admin
      .from("people")
      .select("full_name, photo_url")
      .eq("id", existing.person_id)
      .maybeSingle();
    personPhotoUrl = person?.photo_url ?? null;
    personFullName = person?.full_name ?? null;
  }

  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("multipart/form-data")) {
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return NextResponse.json({ error: "Invalid upload." }, { status: 400 });
    }

    const fileEntry = formData.get("photo");
    if (!(fileEntry instanceof File) || fileEntry.size === 0) {
      return NextResponse.json(
        { error: "Select a JPG, PNG, or WebP photo or logo." },
        { status: 400 }
      );
    }

    const uploadRes = await uploadNomineePhoto(fileEntry, existing.is_published);
    if (!uploadRes.ok) {
      return NextResponse.json(
        { error: uploadRes.error },
        { status: uploadRes.status }
      );
    }

    const { error: updateErr } = await admin
      .from("award_nominees")
      .update({ photo_url: uploadRes.storedPathOrUrl })
      .eq("id", id);

    if (updateErr) {
      return NextResponse.json(
        { error: "Failed to save nominee photo." },
        { status: 500 }
      );
    }

    await recordAdminAuditLog({
      adminId: session.userId,
      action: "replace_nominee_photo",
      targetType: "award_nominees",
      targetId: id,
    });

    revalidatePublicSiteCache();
    const data = await fetchAdminNomineesData();
    return NextResponse.json({ ok: true, ...data });
  }

  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  if (!body) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const updates: Database["public"]["Tables"]["award_nominees"]["Update"] = {};
  const auditTags: string[] = [];

  if (typeof body.displayName === "string") {
    const name = body.displayName.trim();
    if (name.length < 2) {
      return NextResponse.json(
        { error: "Display name must be at least 2 characters." },
        { status: 400 }
      );
    }
    updates.display_name = name;
  }

  if (typeof body.shortLine === "string" || body.shortLine === null) {
    updates.short_line =
      typeof body.shortLine === "string" ? body.shortLine.trim() || null : null;
  }

  if (
    typeof body.displayOrder === "number" &&
    Number.isFinite(body.displayOrder)
  ) {
    updates.display_order = Math.max(0, Math.floor(body.displayOrder));
  }

  if (
    typeof body.categoryId === "string" &&
    body.categoryId !== existing.category_id
  ) {
    if (!UUID_PATTERN.test(body.categoryId)) {
      return NextResponse.json({ error: "Invalid category." }, { status: 400 });
    }

    const { data: targetCat } = await admin
      .from("award_categories")
      .select("id, name, is_archived")
      .eq("id", body.categoryId)
      .maybeSingle();

    if (!targetCat || targetCat.is_archived) {
      return NextResponse.json(
        { error: "Target category not found or archived." },
        { status: 404 }
      );
    }

    if (!existing.is_organisation && existing.person_id) {
      const { data: otherAssignments } = await admin
        .from("award_nominees")
        .select("id, category_id")
        .eq("person_id", existing.person_id)
        .eq("is_organisation", false)
        .neq("id", id);

      if (otherAssignments && otherAssignments.length > 0) {
        const alreadyInTarget = otherAssignments.some(
          (a) => a.category_id === body.categoryId
        );
        if (alreadyInTarget) {
          return NextResponse.json(
            { error: `Already assigned in ${targetCat.name}.` },
            { status: 409 }
          );
        }

        const allowOverride = body.allowMultipleCategories === true;
        if (session.role !== "super_admin") {
          return NextResponse.json(
            {
              error: `${personFullName ?? existing.display_name} is already assigned to another category. Only a super admin can override this.`,
            },
            { status: 403 }
          );
        }
        if (!allowOverride) {
          return NextResponse.json(
            {
              requiresOverride: true,
              error: `${personFullName ?? existing.display_name} is already assigned to another category. Confirm super-admin override to reassign.`,
            },
            { status: 409 }
          );
        }
      }
    }

    updates.category_id = body.categoryId;
    auditTags.push("reassign_nominee_category");
  }

  if (typeof body.isPublished === "boolean") {
    if (body.isPublished) {
      const candidatePath = existing.photo_url ?? personPhotoUrl ?? null;
      if (!candidatePath) {
        return NextResponse.json(
          { error: "Upload a photo or logo before publishing this nominee." },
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
        updates.photo_url = copied.publicUrl;
      } else if (!existing.photo_url) {
        updates.photo_url = candidatePath;
      }
      updates.is_published = true;
      auditTags.push("publish_nominee");
    } else {
      updates.is_published = false;
      auditTags.push("unpublish_nominee");
    }
  }

  if (Object.keys(updates).length > 0) {
    const { error: updateErr } = await admin
      .from("award_nominees")
      .update(updates)
      .eq("id", id);

    if (updateErr) {
      return NextResponse.json(
        { error: "Failed to save nominee changes." },
        { status: 500 }
      );
    }

    await recordAdminAuditLog({
      adminId: session.userId,
      action: auditTags.length > 0 ? auditTags.join(",") : "update_nominee",
      targetType: "award_nominees",
      targetId: id,
      details: { updatedFields: Object.keys(updates) },
    });

    revalidatePublicSiteCache();
  }

  const data = await fetchAdminNomineesData();
  return NextResponse.json({ ok: true, ...data });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  if (!canDeleteRecords(session.role)) {
    return NextResponse.json(
      { error: "Only a super admin can remove nominee records." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) {
    return NextResponse.json({ error: "Invalid nominee id." }, { status: 400 });
  }

  const admin = createAdminSupabaseClient();
  const { data: existing } = await admin
    .from("award_nominees")
    .select("id, display_name, category_id")
    .eq("id", id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Nominee not found." }, { status: 404 });
  }

  const { error: delErr } = await admin
    .from("award_nominees")
    .delete()
    .eq("id", id);

  if (delErr) {
    return NextResponse.json(
      {
        error:
          "Cannot delete a nominee with recorded vote transactions. Unpublish instead.",
      },
      { status: 409 }
    );
  }

  await recordAdminAuditLog({
    adminId: session.userId,
    action: "delete_nominee",
    targetType: "award_nominees",
    targetId: id,
    details: { displayName: existing.display_name },
  });

  revalidatePublicSiteCache();
  const data = await fetchAdminNomineesData();
  return NextResponse.json({ ok: true, ...data });
}
