import { NextResponse } from "next/server";
import { canEditContent } from "@/lib/admin-permissions";
import {
  recordAdminAuditLog,
  uploadPrivatePersonPhoto,
} from "@/lib/admin/registrations-people";
import {
  cleanRegistrationPhone,
  generateRegistrationReference,
  isValidInterest,
  isValidRegistrationEmail,
  normalizeInstagramHandle,
  REGISTRATION_LEVEL_OPTIONS,
} from "@/lib/registration";
import { getAdminSession } from "@/lib/supabase/admin-auth";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

const ALLOWED_LEVELS = new Set<string>(REGISTRATION_LEVEL_OPTIONS);
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function readText(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  if (!canEditContent(session.role)) {
    return NextResponse.json(
      { error: "Your role does not allow adding people." },
      { status: 403 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Invalid form submission." },
      { status: 400 }
    );
  }

  const fullName = readText(formData, "fullName");
  const email = readText(formData, "email").toLowerCase();
  const phone = readText(formData, "phone");
  const whatsappSameAsPhone =
    readText(formData, "whatsappSameAsPhone") === "true";
  const rawWhatsapp = readText(formData, "whatsappNumber");
  const whatsappNumber = whatsappSameAsPhone ? phone : rawWhatsapp;
  const interest = readText(formData, "interest");
  const awardCategoryInterestRaw = readText(
    formData,
    "awardCategoryInterestId"
  );
  const faculty = readText(formData, "faculty");
  const department = readText(formData, "department");
  const level = readText(formData, "level");
  const instagramHandle = normalizeInstagramHandle(
    readText(formData, "instagramHandle")
  );
  const note = readText(formData, "note") || null;
  const consentConfirmed = readText(formData, "consentConfirmed") === "true";

  if (!fullName || fullName.length < 2) {
    return NextResponse.json(
      { error: "Full name is required." },
      { status: 400 }
    );
  }
  if (!isValidRegistrationEmail(email)) {
    return NextResponse.json(
      { error: "Enter a valid email address." },
      { status: 400 }
    );
  }

  const phoneClean = cleanRegistrationPhone(phone);
  if (phoneClean.length < 10) {
    return NextResponse.json(
      { error: "Phone number must contain at least 10 digits." },
      { status: 400 }
    );
  }

  const whatsappClean = cleanRegistrationPhone(whatsappNumber);
  if (whatsappClean.length < 10) {
    return NextResponse.json(
      { error: "WhatsApp number must contain at least 10 digits." },
      { status: 400 }
    );
  }

  if (!isValidInterest(interest)) {
    return NextResponse.json(
      { error: "Select a valid interest." },
      { status: 400 }
    );
  }
  if (!faculty) {
    return NextResponse.json(
      { error: "Faculty is required." },
      { status: 400 }
    );
  }
  if (!department) {
    return NextResponse.json(
      { error: "Department is required." },
      { status: 400 }
    );
  }
  if (!ALLOWED_LEVELS.has(level)) {
    return NextResponse.json(
      { error: "Select a valid level." },
      { status: 400 }
    );
  }
  if (!consentConfirmed) {
    return NextResponse.json(
      { error: "Confirm ICON.CO has consent from this person before saving." },
      { status: 400 }
    );
  }

  const admin = createAdminSupabaseClient();

  const { data: existingRows, error: dupErr } = await admin
    .from("people")
    .select("id, full_name, registration_ref")
    .or(`email.eq.${email},phone_clean.eq.${phoneClean}`)
    .limit(1);

  if (dupErr) {
    return NextResponse.json(
      { error: "Unable to check duplicate records." },
      { status: 500 }
    );
  }
  if (existingRows && existingRows.length > 0) {
    const existing = existingRows[0];
    return NextResponse.json(
      {
        error: `A record already exists for this email or phone (${existing.full_name}, ${existing.registration_ref}).`,
      },
      { status: 409 }
    );
  }

  let awardCategoryInterestId: string | null = null;
  if (
    interest === "award_nominee" &&
    awardCategoryInterestRaw &&
    UUID_PATTERN.test(awardCategoryInterestRaw)
  ) {
    awardCategoryInterestId = awardCategoryInterestRaw;
  }

  let photoPath: string | null = null;
  const photoEntry = formData.get("photo");
  if (photoEntry instanceof File && photoEntry.size > 0) {
    const uploadResult = await uploadPrivatePersonPhoto(photoEntry, "people");
    if (!uploadResult.ok) {
      return NextResponse.json(
        { error: uploadResult.error },
        { status: uploadResult.status }
      );
    }
    photoPath = uploadResult.objectPath;
  }

  const nowIso = new Date().toISOString();
  const adminNotePrefix = `Created manually by ${session.displayName}.`;
  const combinedAdminNotes = note
    ? `${adminNotePrefix}\n${note}`
    : adminNotePrefix;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const registrationRef = generateRegistrationReference();
    const { data: inserted, error: insertErr } = await admin
      .from("people")
      .insert({
        full_name: fullName,
        email,
        phone,
        phone_clean: phoneClean,
        whatsapp_number: whatsappNumber,
        whatsapp_clean: whatsappClean,
        whatsapp_same_as_phone: whatsappSameAsPhone,
        faculty,
        department,
        level,
        instagram_handle: instagramHandle,
        photo_url: photoPath,
        interest,
        award_category_interest_id: awardCategoryInterestId,
        note,
        source: "admin_created",
        registration_ref: registrationRef,
        consent_given: true,
        consent_at: nowIso,
        status: "approved",
        admin_notes: combinedAdminNotes,
      })
      .select("id, registration_ref")
      .single();

    if (!insertErr && inserted) {
      await recordAdminAuditLog({
        adminId: session.userId,
        action: "create_person",
        targetType: "people",
        targetId: inserted.id,
        details: {
          registrationRef: inserted.registration_ref,
          interest,
          hasPhoto: Boolean(photoPath),
        },
      });

      return NextResponse.json(
        {
          ok: true,
          id: inserted.id,
          registrationRef: inserted.registration_ref,
        },
        { status: 201 }
      );
    }

    if (insertErr?.code === "23505") {
      continue;
    }

    return NextResponse.json(
      { error: "Unable to create person record." },
      { status: 500 }
    );
  }

  return NextResponse.json(
    { error: "Unable to create unique reference. Try again." },
    { status: 500 }
  );
}
