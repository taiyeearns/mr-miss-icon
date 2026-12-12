import { NextResponse } from "next/server";
import type { Database, RegistrationStatus } from "@/types/database";
import { canDeleteRecords, canEditContent } from "@/lib/admin-permissions";
import {
  fetchAdminPersonDetail,
  recordAdminAuditLog,
  uploadPrivatePersonPhoto,
} from "@/lib/admin/registrations-people";
import {
  cleanRegistrationPhone,
  isValidInterest,
  isValidRegistrationEmail,
  normalizeInstagramHandle,
  REGISTRATION_LEVEL_OPTIONS,
} from "@/lib/registration";
import { getAdminSession } from "@/lib/supabase/admin-auth";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

const ALLOWED_STATUSES = new Set<RegistrationStatus>([
  "new",
  "reviewed",
  "contacted",
  "approved",
  "rejected",
]);
const ALLOWED_LEVELS = new Set<string>(REGISTRATION_LEVEL_OPTIONS);
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) {
    return NextResponse.json({ error: "Invalid person id." }, { status: 400 });
  }

  const detail = await fetchAdminPersonDetail(id);
  if (!detail.person) {
    return NextResponse.json({ error: "Person not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true, ...detail });
}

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
      { error: "Your role does not allow editing records." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) {
    return NextResponse.json({ error: "Invalid person id." }, { status: 400 });
  }

  const admin = createAdminSupabaseClient();
  const { data: existing, error: fetchErr } = await admin
    .from("people")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (fetchErr || !existing) {
    return NextResponse.json({ error: "Person not found." }, { status: 404 });
  }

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

    const uploadRes = await uploadPrivatePersonPhoto(photoEntry, "people");
    if (!uploadRes.ok) {
      return NextResponse.json(
        { error: uploadRes.error },
        { status: uploadRes.status }
      );
    }

    const { error: updateErr } = await admin
      .from("people")
      .update({ photo_url: uploadRes.objectPath })
      .eq("id", id);

    if (updateErr) {
      return NextResponse.json(
        { error: "Failed to save new photo." },
        { status: 500 }
      );
    }

    // Best-effort cleanup of replaced private photo object
    if (
      existing.photo_url &&
      !existing.photo_url.startsWith("http://") &&
      !existing.photo_url.startsWith("https://")
    ) {
      await admin.storage
        .from("registration-photos")
        .remove([existing.photo_url]);
    }

    await recordAdminAuditLog({
      adminId: session.userId,
      action: existing.photo_url ? "replace_person_photo" : "add_person_photo",
      targetType: "people",
      targetId: id,
    });

    const detail = await fetchAdminPersonDetail(id);
    return NextResponse.json({ ok: true, ...detail });
  }

  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  if (!body) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const updates: Database["public"]["Tables"]["people"]["Update"] = {};
  const auditActions: string[] = [];

  if (body.removePhoto === true && existing.photo_url) {
    updates.photo_url = null;
    if (
      !existing.photo_url.startsWith("http://") &&
      !existing.photo_url.startsWith("https://")
    ) {
      await admin.storage
        .from("registration-photos")
        .remove([existing.photo_url]);
    }
    auditActions.push("remove_person_photo");
  }

  if (typeof body.status === "string") {
    if (!ALLOWED_STATUSES.has(body.status as RegistrationStatus)) {
      return NextResponse.json({ error: "Invalid status." }, { status: 400 });
    }
    if (body.status !== existing.status) {
      updates.status = body.status as RegistrationStatus;
      auditActions.push(`status_${body.status}`);
    }
  }

  if (typeof body.adminNotes === "string" || body.adminNotes === null) {
    const cleaned =
      typeof body.adminNotes === "string" ? body.adminNotes.trim() || null : null;
    if (cleaned !== existing.admin_notes) {
      updates.admin_notes = cleaned;
      auditActions.push("update_admin_notes");
    }
  }

  if (typeof body.fullName === "string") {
    const fullName = body.fullName.trim();
    if (fullName.length < 2) {
      return NextResponse.json(
        { error: "Full name must be at least 2 characters." },
        { status: 400 }
      );
    }
    updates.full_name = fullName;
  }

  if (typeof body.email === "string") {
    const email = body.email.trim().toLowerCase();
    if (!isValidRegistrationEmail(email)) {
      return NextResponse.json({ error: "Invalid email." }, { status: 400 });
    }
    if (email !== existing.email) {
      const { data: emailConflict } = await admin
        .from("people")
        .select("id")
        .eq("email", email)
        .neq("id", id)
        .limit(1);
      if (emailConflict && emailConflict.length > 0) {
        return NextResponse.json(
          { error: "Another person already uses this email." },
          { status: 409 }
        );
      }
      updates.email = email;
    }
  }

  if (typeof body.phone === "string") {
    const phone = body.phone.trim();
    const phoneClean = cleanRegistrationPhone(phone);
    if (phoneClean.length < 10) {
      return NextResponse.json(
        { error: "Phone number must have at least 10 digits." },
        { status: 400 }
      );
    }
    if (phoneClean !== existing.phone_clean) {
      const { data: phoneConflict } = await admin
        .from("people")
        .select("id")
        .eq("phone_clean", phoneClean)
        .neq("id", id)
        .limit(1);
      if (phoneConflict && phoneConflict.length > 0) {
        return NextResponse.json(
          { error: "Another person already uses this phone number." },
          { status: 409 }
        );
      }
    }
    updates.phone = phone;
    updates.phone_clean = phoneClean;
  }

  if (
    typeof body.whatsappSameAsPhone === "boolean" ||
    typeof body.whatsappNumber === "string"
  ) {
    const same =
      typeof body.whatsappSameAsPhone === "boolean"
        ? body.whatsappSameAsPhone
        : existing.whatsapp_same_as_phone;
    const effectivePhone =
      typeof updates.phone === "string" ? updates.phone : existing.phone;
    const rawWa =
      typeof body.whatsappNumber === "string"
        ? body.whatsappNumber.trim()
        : existing.whatsapp_number;
    const finalWa = same ? effectivePhone : rawWa;
    const waClean = cleanRegistrationPhone(finalWa);
    if (waClean.length < 10) {
      return NextResponse.json(
        { error: "WhatsApp number must have at least 10 digits." },
        { status: 400 }
      );
    }
    updates.whatsapp_same_as_phone = same;
    updates.whatsapp_number = finalWa;
    updates.whatsapp_clean = waClean;
  }

  if (typeof body.faculty === "string") {
    const faculty = body.faculty.trim();
    if (!faculty) {
      return NextResponse.json({ error: "Faculty is required." }, { status: 400 });
    }
    updates.faculty = faculty;
  }

  if (typeof body.department === "string") {
    const department = body.department.trim();
    if (!department) {
      return NextResponse.json(
        { error: "Department is required." },
        { status: 400 }
      );
    }
    updates.department = department;
  }

  if (typeof body.level === "string") {
    if (!ALLOWED_LEVELS.has(body.level)) {
      return NextResponse.json({ error: "Invalid level." }, { status: 400 });
    }
    updates.level = body.level;
  }

  if (typeof body.interest === "string") {
    if (!isValidInterest(body.interest)) {
      return NextResponse.json({ error: "Invalid interest." }, { status: 400 });
    }
    updates.interest = body.interest;
  }

  if (typeof body.instagramHandle === "string" || body.instagramHandle === null) {
    updates.instagram_handle =
      typeof body.instagramHandle === "string"
        ? normalizeInstagramHandle(body.instagramHandle)
        : null;
  }

  if (typeof body.note === "string" || body.note === null) {
    updates.note = typeof body.note === "string" ? body.note.trim() || null : null;
  }

  if (Object.keys(updates).length > 0) {
    const { error: updateErr } = await admin
      .from("people")
      .update(updates)
      .eq("id", id);

    if (updateErr) {
      return NextResponse.json(
        { error: "Failed to save changes." },
        { status: 500 }
      );
    }

    await recordAdminAuditLog({
      adminId: session.userId,
      action:
        auditActions.length > 0
          ? auditActions.join(",")
          : "update_person_details",
      targetType: "people",
      targetId: id,
      details: { updatedFields: Object.keys(updates) },
    });
  }

  const detail = await fetchAdminPersonDetail(id);
  return NextResponse.json({ ok: true, ...detail });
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
      { error: "Only a super admin can delete records." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) {
    return NextResponse.json({ error: "Invalid person id." }, { status: 400 });
  }

  const admin = createAdminSupabaseClient();
  const { data: existing } = await admin
    .from("people")
    .select("id, full_name, registration_ref, photo_url")
    .eq("id", id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Person not found." }, { status: 404 });
  }

  const { error: delErr } = await admin.from("people").delete().eq("id", id);
  if (delErr) {
    return NextResponse.json(
      {
        error:
          "Cannot delete a person who is linked as a contestant or nominee. Remove linked roles first.",
      },
      { status: 409 }
    );
  }

  if (
    existing.photo_url &&
    !existing.photo_url.startsWith("http://") &&
    !existing.photo_url.startsWith("https://")
  ) {
    await admin.storage
      .from("registration-photos")
      .remove([existing.photo_url]);
  }

  await recordAdminAuditLog({
    adminId: session.userId,
    action: "delete_person",
    targetType: "people",
    targetId: id,
    details: {
      fullName: existing.full_name,
      registrationRef: existing.registration_ref,
    },
  });

  return NextResponse.json({ ok: true });
}
