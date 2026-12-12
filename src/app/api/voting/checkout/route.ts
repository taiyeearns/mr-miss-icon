import { NextResponse } from "next/server";
import type { Json, VoteTargetType } from "@/types/database";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  initializePaystackTransaction,
} from "@/lib/paystack";
import {
  cleanRegistrationPhone,
  isValidRegistrationEmail,
} from "@/lib/registration";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { generateVoteOrderReference, MAX_VOTE_QUANTITY } from "@/lib/voting";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

function getRequestOrigin(request: Request): string {
  const url = new URL(request.url);
  const proto = request.headers.get("x-forwarded-proto") ?? url.protocol.replace(":", "");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? url.host;
  return `${proto}://${host}`;
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  if (!checkRateLimit(`vote-checkout:${ip}`, 20, 10 * 60 * 1000)) {
    return NextResponse.json(
      { error: "Too many payment attempts. Wait a minute and try again." },
      { status: 429 }
    );
  }

  const body = (await request.json().catch(() => null)) as {
    targetType?: unknown;
    targetId?: unknown;
    quantity?: unknown;
    voterName?: unknown;
    voterEmail?: unknown;
    voterPhone?: unknown;
  } | null;

  if (!body) {
    return NextResponse.json({ error: "Invalid order request." }, { status: 400 });
  }

  const targetType: VoteTargetType | null =
    body.targetType === "contestant" || body.targetType === "award_nominee"
      ? body.targetType
      : null;
  const targetId = typeof body.targetId === "string" ? body.targetId.trim() : "";
  const quantity = Math.floor(Number(body.quantity));
  const voterName = typeof body.voterName === "string" ? body.voterName.trim() : "";
  const voterEmail =
    typeof body.voterEmail === "string" ? body.voterEmail.trim().toLowerCase() : "";
  const voterPhone = typeof body.voterPhone === "string" ? body.voterPhone.trim() : "";

  if (!targetType || !UUID_PATTERN.test(targetId)) {
    return NextResponse.json(
      { error: "Select a valid published contestant or award nominee." },
      { status: 400 }
    );
  }

  if (
    !Number.isFinite(quantity) ||
    quantity < 1 ||
    quantity > MAX_VOTE_QUANTITY
  ) {
    return NextResponse.json(
      { error: `Vote quantity must be between 1 and ${MAX_VOTE_QUANTITY}.` },
      { status: 400 }
    );
  }

  if (voterName.length < 2) {
    return NextResponse.json(
      { error: "Enter your full name to cast votes." },
      { status: 400 }
    );
  }

  if (!isValidRegistrationEmail(voterEmail)) {
    return NextResponse.json(
      { error: "Enter a valid email address for your Paystack receipt." },
      { status: 400 }
    );
  }

  const cleanPhone = cleanRegistrationPhone(voterPhone);
  if (cleanPhone.length < 10) {
    return NextResponse.json(
      { error: "Enter a valid phone number (at least 10 digits)." },
      { status: 400 }
    );
  }

  if (!checkRateLimit(`vote-checkout-phone:${cleanPhone}`, 10, 10 * 60 * 1000)) {
    return NextResponse.json(
      {
        error:
          "Too many payment attempts for this phone number. Wait a few minutes and try again.",
      },
      { status: 429 }
    );
  }

  const admin = createAdminSupabaseClient();

  // Re-read authoritative settings on server
  const { data: settings, error: settingsErr } = await admin
    .from("site_settings")
    .select(
      "voting_open_contestants, voting_open_awards, nominees_published, price_per_vote_naira, voting_opens_at, voting_closes_at"
    )
    .eq("id", 1)
    .single();

  if (settingsErr || !settings) {
    return NextResponse.json(
      { error: "Unable to verify voting availability right now." },
      { status: 500 }
    );
  }

  if (targetType === "contestant" && !settings.voting_open_contestants) {
    return NextResponse.json(
      { error: "Contestant voting is currently closed." },
      { status: 403 }
    );
  }

  if (
    targetType === "award_nominee" &&
    (!settings.voting_open_awards || !settings.nominees_published)
  ) {
    return NextResponse.json(
      { error: "Award nominee voting is currently closed." },
      { status: 403 }
    );
  }

  const now = new Date();
  if (settings.voting_opens_at && now < new Date(settings.voting_opens_at)) {
    return NextResponse.json(
      { error: "Voting window has not opened yet." },
      { status: 403 }
    );
  }
  if (settings.voting_closes_at && now > new Date(settings.voting_closes_at)) {
    return NextResponse.json(
      { error: "Voting window has closed." },
      { status: 403 }
    );
  }

  // Verify target is published and active
  let targetName = "";
  let targetSublabel = "";

  if (targetType === "contestant") {
    const { data: contestant } = await admin
      .from("contestants")
      .select("id, person_id, title, is_published, is_active")
      .eq("id", targetId)
      .maybeSingle();

    if (!contestant || !contestant.is_published || !contestant.is_active) {
      return NextResponse.json(
        { error: "This contestant is not available for voting." },
        { status: 400 }
      );
    }

    const { data: person } = await admin
      .from("people")
      .select("full_name")
      .eq("id", contestant.person_id)
      .maybeSingle();

    targetName = person?.full_name ?? contestant.title;
    targetSublabel = contestant.title;
  } else {
    const { data: nominee } = await admin
      .from("award_nominees")
      .select("id, category_id, display_name, is_published")
      .eq("id", targetId)
      .maybeSingle();

    if (!nominee || !nominee.is_published) {
      return NextResponse.json(
        { error: "This nominee is not available for voting." },
        { status: 400 }
      );
    }

    const { data: category } = await admin
      .from("award_categories")
      .select("id, name, is_published, is_archived")
      .eq("id", nominee.category_id)
      .maybeSingle();

    if (!category || !category.is_published || category.is_archived) {
      return NextResponse.json(
        { error: "This award category is not open for voting." },
        { status: 400 }
      );
    }

    targetName = nominee.display_name;
    targetSublabel = category.name;
  }

  // Re-calculate price and amount strictly on the server
  const unitPriceKobo = settings.price_per_vote_naira * 100;
  const amountKobo = quantity * unitPriceKobo;
  const flaggedForReview = amountKobo >= 100000 * 100;

  // Create pending transaction record
  let createdTxId: string | null = null;
  let reference = "";

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const candidateRef = generateVoteOrderReference();
    const { data: created, error: insertErr } = await admin
      .from("vote_transactions")
      .insert({
        reference: candidateRef,
        paystack_reference: candidateRef,
        voter_name: voterName,
        voter_email: voterEmail,
        voter_phone: voterPhone,
        target_type: targetType,
        contestant_id: targetType === "contestant" ? targetId : null,
        nominee_id: targetType === "award_nominee" ? targetId : null,
        quantity,
        unit_price_kobo: unitPriceKobo,
        amount_kobo: amountKobo,
        status: "pending",
        metadata: {
          targetType,
          targetId,
          targetName,
          targetSublabel,
          quantity,
          flaggedForReview,
        } as Json,
      })
      .select("id, reference")
      .single();

    if (!insertErr && created) {
      createdTxId = created.id;
      reference = created.reference;
      break;
    }

    if (insertErr?.code === "23505") {
      continue;
    }

    console.error("Failed inserting vote_transactions:", insertErr);
    return NextResponse.json(
      { error: "Unable to create vote order. Please try again." },
      { status: 500 }
    );
  }

  if (!createdTxId || !reference) {
    return NextResponse.json(
      { error: "Unable to generate a unique vote reference." },
      { status: 500 }
    );
  }

  const origin = getRequestOrigin(request);
  const callbackUrl = `${origin}/vote/callback?reference=${encodeURIComponent(reference)}`;
  const cancelUrl = `${origin}/vote/callback?reference=${encodeURIComponent(reference)}&cancelled=1`;

  const initRes = await initializePaystackTransaction({
    email: voterEmail,
    amountKobo,
    reference,
    callbackUrl,
    metadata: {
      transaction_id: createdTxId,
      target_type: targetType,
      target_id: targetId,
      target_name: targetName,
      quantity,
      cancel_action: cancelUrl,
    },
  });

  if (!initRes.ok) {
    await admin
      .from("vote_transactions")
      .update({
        status: "failed",
        paystack_status: "initialize_failed",
      })
      .eq("id", createdTxId)
      .is("votes_applied_at", null);

    return NextResponse.json({ error: initRes.error }, { status: 502 });
  }

  return NextResponse.json({
    ok: true,
    reference,
    authorizationUrl: initRes.authorizationUrl,
    accessCode: initRes.accessCode,
  });
}
