import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  cleanRegistrationPhone,
  detectImageTypeFromBytes,
  DUPLICATE_REGISTRATION_MESSAGE,
  generateRegistrationReference,
  isValidInterest,
  isValidRegistrationEmail,
  MAX_REGISTRATION_PHOTO_BYTES,
  normalizeInstagramHandle,
  normalizeSource,
  REGISTRATION_LEVEL_OPTIONS,
} from "@/lib/registration";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

const ALLOWED_LEVELS = new Set<string>(REGISTRATION_LEVEL_OPTIONS);
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  return realIp || "unknown";
}

function readText(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  if (!checkRateLimit(`reg:${ip}`, 10, 10 * 60 * 1000)) {
    return NextResponse.json(
      {
        error:
          "Too many registration attempts from this network. Please wait a few minutes and try again.",
      },
      { status: 429 }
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

  // Honeypot check: bots filling the hidden website field are rejected silently
  const honeypot = readText(formData, "website");
  if (honeypot) {
    return NextResponse.json(
      { error: "Unable to process submission." },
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
  const rawInterest = readText(formData, "interest");
  const faculty = readText(formData, "faculty");
  const department = readText(formData, "department");
  const level = readText(formData, "level");
  const instagramHandle = normalizeInstagramHandle(
    readText(formData, "instagramHandle")
  );
  const note = readText(formData, "note") || null;
  const awardCategoryInterestRaw = readText(
    formData,
    "awardCategoryInterestId"
  );
  const consentGiven = readText(formData, "consentGiven") === "true";
  const source = normalizeSource(readText(formData, "source"));

  if (!fullName || fullName.length < 2) {
    return NextResponse.json(
      { error: "Please enter your full name.", field: "fullName" },
      { status: 400 }
    );
  }

  if (!isValidRegistrationEmail(email)) {
    return NextResponse.json(
      { error: "Please enter a valid email address.", field: "email" },
      { status: 400 }
    );
  }

  const phoneClean = cleanRegistrationPhone(phone);
  if (phoneClean.length < 10) {
    return NextResponse.json(
      {
        error: "Please enter a valid phone number (at least 10 digits).",
        field: "phone",
      },
      { status: 400 }
    );
  }

  const whatsappClean = cleanRegistrationPhone(whatsappNumber);
  if (whatsappClean.length < 10) {
    return NextResponse.json(
      {
        error: "Please enter a valid WhatsApp number (at least 10 digits).",
        field: "whatsappNumber",
      },
      { status: 400 }
    );
  }

  if (!isValidInterest(rawInterest)) {
    return NextResponse.json(
      { error: "Please select your registration interest.", field: "interest" },
      { status: 400 }
    );
  }

  if (!faculty) {
    return NextResponse.json(
      { error: "Please select or enter your faculty.", field: "faculty" },
      { status: 400 }
    );
  }

  if (!department) {
    return NextResponse.json(
      { error: "Please enter your department.", field: "department" },
      { status: 400 }
    );
  }

  if (!ALLOWED_LEVELS.has(level)) {
    return NextResponse.json(
      { error: "Please select your level.", field: "level" },
      { status: 400 }
    );
  }

  if (!consentGiven) {
    return NextResponse.json(
      {
        error:
          "Please tick the consent box so ICON.CO can contact you about Mr & Miss ICON 2026.",
        field: "consentGiven",
      },
      { status: 400 }
    );
  }

  let awardCategoryInterestId: string | null = null;
  if (rawInterest === "award_nominee" && awardCategoryInterestRaw) {
    if (!UUID_PATTERN.test(awardCategoryInterestRaw)) {
      return NextResponse.json(
        {
          error: "Selected award category is invalid.",
          field: "awardCategoryInterestId",
        },
        { status: 400 }
      );
    }
    awardCategoryInterestId = awardCategoryInterestRaw;
  }

  // Validate optional photo before talking to storage
  const rawPhoto = formData.get("photo");
  let preparedPhoto: {
    buffer: Uint8Array;
    ext: "jpg" | "png" | "webp";
    mime: string;
  } | null = null;

  if (rawPhoto instanceof File && rawPhoto.size > 0) {
    if (rawPhoto.size > MAX_REGISTRATION_PHOTO_BYTES) {
      return NextResponse.json(
        {
          error: "Photo must be 5 MB or smaller.",
          field: "photo",
        },
        { status: 400 }
      );
    }

    const bytes = new Uint8Array(await rawPhoto.arrayBuffer());
    const detected = detectImageTypeFromBytes(bytes);
    if (!detected) {
      return NextResponse.json(
        {
          error: "Please upload a JPG, PNG, or WebP photo.",
          field: "photo",
        },
        { status: 400 }
      );
    }

    preparedPhoto = {
      buffer: bytes,
      ext: detected.ext,
      mime: detected.mime,
    };
  }

  const admin = createAdminSupabaseClient();

  // Check whether registration is open
  const { data: settings, error: settingsErr } = await admin
    .from("site_settings")
    .select("registration_open")
    .eq("id", 1)
    .maybeSingle();

  if (settingsErr) {
    console.error("Registration settings lookup failed:", settingsErr);
    return NextResponse.json(
      { error: "Unable to verify registration availability right now." },
      { status: 500 }
    );
  }

  if (settings && settings.registration_open === false) {
    return NextResponse.json(
      {
        error:
          "Registration is currently closed. For enquiries, call or WhatsApp 0813 682 0173.",
      },
      { status: 403 }
    );
  }

  // Verify referenced award category exists if provided
  if (awardCategoryInterestId) {
    const { data: category } = await admin
      .from("award_categories")
      .select("id")
      .eq("id", awardCategoryInterestId)
      .eq("is_archived", false)
      .maybeSingle();

    if (!category) {
      awardCategoryInterestId = null;
    }
  }

  // Duplicate check on email or cleaned phone number
  const { data: existingRows, error: dupCheckErr } = await admin
    .from("people")
    .select("id, duplicate_attempt_count")
    .or(`email.eq.${email},phone_clean.eq.${phoneClean}`)
    .limit(1);

  if (dupCheckErr) {
    console.error("Duplicate lookup error:", dupCheckErr);
    return NextResponse.json(
      { error: "Unable to complete registration right now. Try again." },
      { status: 500 }
    );
  }

  const existing = existingRows?.[0];
  if (existing) {
    await admin
      .from("people")
      .update({
        duplicate_attempt_count: existing.duplicate_attempt_count + 1,
        last_duplicate_attempt_at: new Date().toISOString(),
      })
      .eq("id", existing.id);

    return NextResponse.json(
      {
        duplicate: true,
        error: DUPLICATE_REGISTRATION_MESSAGE,
      },
      { status: 409 }
    );
  }

  // Upload optional photo into private registration-photos bucket
  let uploadedPhotoPath: string | null = null;
  if (preparedPhoto) {
    const objectPath = `registrations/${randomUUID()}.${preparedPhoto.ext}`;
    const { error: uploadErr } = await admin.storage
      .from("registration-photos")
      .upload(objectPath, preparedPhoto.buffer, {
        contentType: preparedPhoto.mime,
        upsert: false,
      });

    if (uploadErr) {
      console.error("Registration photo upload error:", uploadErr);
      return NextResponse.json(
        { error: "Unable to upload photo right now. Try again." },
        { status: 500 }
      );
    }

    uploadedPhotoPath = objectPath;
  }

  const nowIso = new Date().toISOString();
  let insertedRef: string | null = null;
  let lastInsertError: { code?: string; message?: string } | null = null;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const candidateRef = generateRegistrationReference();
    const { data: created, error: insertErr } = await admin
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
        photo_url: uploadedPhotoPath,
        interest: rawInterest,
        award_category_interest_id: awardCategoryInterestId,
        note,
        source,
        registration_ref: candidateRef,
        consent_given: true,
        consent_at: nowIso,
        status: "new",
      })
      .select("registration_ref")
      .single();

    if (!insertErr && created) {
      insertedRef = created.registration_ref;
      break;
    }

    lastInsertError = insertErr;

    // Retry only if the random reference collided
    if (
      insertErr?.code === "23505" &&
      insertErr.message?.includes("registration_ref")
    ) {
      continue;
    }
    break;
  }

  if (!insertedRef) {
    if (uploadedPhotoPath) {
      await admin.storage
        .from("registration-photos")
        .remove([uploadedPhotoPath])
        .catch(() => {});
    }

    if (lastInsertError?.code === "23505") {
      return NextResponse.json(
        {
          duplicate: true,
          error: DUPLICATE_REGISTRATION_MESSAGE,
        },
        { status: 409 }
      );
    }

    console.error("Registration insert error:", lastInsertError);
    return NextResponse.json(
      { error: "Unable to save registration right now. Try again." },
      { status: 500 }
    );
  }

  const firstName = fullName.split(/\s+/)[0] || fullName;

  return NextResponse.json(
    {
      ok: true,
      registrationRef: insertedRef,
      firstName,
    },
    { status: 201 }
  );
}
