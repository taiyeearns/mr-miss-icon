import { NextResponse } from "next/server";
import type { Database } from "@/types/database";
import { canDeleteRecords, canEditContent } from "@/lib/admin-permissions";
import {
  copyPrivatePhotoToPublicBucket,
  fetchAdminContestantsData,
  isValidContestantCategory,
  revalidatePublicSiteCache,
  uploadContestantPhoto,
} from "@/lib/admin/contestants";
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
      { error: "Your role does not allow editing contestants." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) {
    return NextResponse.json(
      { error: "Invalid contestant id." },
      { status: 400 }
    );
  }

  const admin = createAdminSupabaseClient();
  const { data: existing, error: fetchErr } = await admin
    .from("contestants")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (fetchErr || !existing) {
    return NextResponse.json(
      { error: "Contestant not found." },
      { status: 404 }
    );
  }

  const { data: person } = await admin
    .from("people")
    .select("id, full_name, photo_url")
    .eq("id", existing.person_id)
    .maybeSingle();

  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("multipart/form-data")) {
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return NextResponse.json({ error: "Invalid upload." }, { status: 400 });
    }

    const photoEntry = formData.get("photo");
    if (!(photoEntry instanceof File) || photoEntry.size === 0) {
      return NextResponse.json(
        { error: "Select a JPG, PNG, or WebP photo to upload." },
        { status: 400 }
      );
    }

    const uploadRes = await uploadContestantPhoto(
      photoEntry,
      existing.is_published
    );
    if (!uploadRes.ok) {
      return NextResponse.json(
        { error: uploadRes.error },
        { status: uploadRes.status }
      );
    }

    const { error: updateErr } = await admin
      .from("contestants")
      .update({ photo_url: uploadRes.storedPathOrUrl })
      .eq("id", id);

    if (updateErr) {
      return NextResponse.json(
        { error: "Failed to update contestant photo." },
        { status: 500 }
      );
    }

    await recordAdminAuditLog({
      adminId: session.userId,
      action: "replace_contestant_photo",
      targetType: "contestants",
      targetId: id,
      details: { personId: existing.person_id },
    });

    revalidatePublicSiteCache();
    const data = await fetchAdminContestantsData();
    return NextResponse.json({ ok: true, ...data });
  }

  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  if (!body) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const updates: Database["public"]["Tables"]["contestants"]["Update"] = {};
  const auditTags: string[] = [];

  if (typeof body.title === "string") {
    const title = body.title.trim();
    if (title.length < 2) {
      return NextResponse.json(
        { error: "Title must be at least 2 characters." },
        { status: 400 }
      );
    }
    updates.title = title;
  }

  if (typeof body.category === "string") {
    if (!isValidContestantCategory(body.category)) {
      return NextResponse.json(
        { error: "Select Mr ICON or Miss ICON." },
        { status: 400 }
      );
    }
    updates.category = body.category;
  }

  if (
    typeof body.displayOrder === "number" &&
    Number.isFinite(body.displayOrder)
  ) {
    updates.display_order = Math.max(0, Math.floor(body.displayOrder));
  }

  if (typeof body.isActive === "boolean") {
    updates.is_active = body.isActive;
    auditTags.push(body.isActive ? "activate_contestant" : "deactivate_contestant");
  }

  if (typeof body.isPublished === "boolean") {
    if (body.isPublished) {
      const candidatePath = existing.photo_url ?? person?.photo_url ?? null;
      if (!candidatePath) {
        return NextResponse.json(
          { error: "Upload a portrait photo before publishing this contestant." },
          { status: 400 }
        );
      }

      if (
        !candidatePath.startsWith("http://") &&
        !candidatePath.startsWith("https://")
      ) {
        const copied = await copyPrivatePhotoToPublicBucket(
          candidatePath,
          "contestants"
        );
        if (!copied.ok) {
          return NextResponse.json({ error: copied.error }, { status: 400 });
        }
        updates.photo_url = copied.publicUrl;
      } else if (!existing.photo_url && candidatePath) {
        updates.photo_url = candidatePath;
      }

      updates.is_published = true;
      auditTags.push("publish_contestant");
    } else {
      updates.is_published = false;
      auditTags.push("unpublish_contestant");
    }
  }

  if (Object.keys(updates).length > 0) {
    const { error: updateErr } = await admin
      .from("contestants")
      .update(updates)
      .eq("id", id);

    if (updateErr) {
      return NextResponse.json(
        { error: "Failed to save contestant updates." },
        { status: 500 }
      );
    }

    await recordAdminAuditLog({
      adminId: session.userId,
      action:
        auditTags.length > 0 ? auditTags.join(",") : "update_contestant",
      targetType: "contestants",
      targetId: id,
      details: {
        personId: existing.person_id,
        updatedFields: Object.keys(updates),
      },
    });

    revalidatePublicSiteCache();
  }

  const data = await fetchAdminContestantsData();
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
      { error: "Only a super admin can delete contestant records." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) {
    return NextResponse.json(
      { error: "Invalid contestant id." },
      { status: 400 }
    );
  }

  const admin = createAdminSupabaseClient();
  const { data: existing } = await admin
    .from("contestants")
    .select("id, person_id, title, cached_votes")
    .eq("id", id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json(
      { error: "Contestant not found." },
      { status: 404 }
    );
  }

  const { error: delErr } = await admin.from("contestants").delete().eq("id", id);
  if (delErr) {
    return NextResponse.json(
      {
        error:
          "Cannot delete a contestant with recorded vote transactions. Unpublish instead.",
      },
      { status: 409 }
    );
  }

  await recordAdminAuditLog({
    adminId: session.userId,
    action: "delete_contestant",
    targetType: "contestants",
    targetId: id,
    details: { personId: existing.person_id, title: existing.title },
  });

  revalidatePublicSiteCache();
  const data = await fetchAdminContestantsData();
  return NextResponse.json({ ok: true, ...data });
}
