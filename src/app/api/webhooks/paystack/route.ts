import { NextResponse } from "next/server";
import {
  applyVerifiedVoteTransaction,
  markTransactionFailed,
  verifyPaystackTransactionByReference,
  verifyPaystackWebhookSignature,
} from "@/lib/paystack";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

const REF_PATTERN = /^ICON26-VOTE-[A-Z0-9]{8}$/;

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-paystack-signature");

  if (!verifyPaystackWebhookSignature(rawBody, signature)) {
    return NextResponse.json(
      { error: "Invalid webhook signature." },
      { status: 401 }
    );
  }

  let eventPayload: {
    event?: string;
    data?: { reference?: string };
  };
  try {
    eventPayload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const eventName = String(eventPayload.event ?? "");
  const reference = String(eventPayload.data?.reference ?? "")
    .trim()
    .toUpperCase();

  if (!REF_PATTERN.test(reference)) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const nowIso = new Date().toISOString();
  const admin = createAdminSupabaseClient();

  const { data: tx } = await admin
    .from("vote_transactions")
    .select("id, amount_kobo, status, votes_applied_at")
    .eq("reference", reference)
    .maybeSingle();

  if (!tx) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  // Stamp webhook arrival early if not recorded
  await admin
    .from("vote_transactions")
    .update({ webhook_received_at: nowIso })
    .eq("id", tx.id)
    .is("webhook_received_at", null);

  if (tx.status === "success" && tx.votes_applied_at) {
    return NextResponse.json({ ok: true, alreadyApplied: true });
  }

  // Verify directly with Paystack verify endpoint before acting
  const verifyRes = await verifyPaystackTransactionByReference(reference);
  if (!verifyRes.ok) {
    return NextResponse.json(
      { error: "Paystack verification failed." },
      { status: 502 }
    );
  }

  const gw = verifyRes.data;

  if (
    eventName === "charge.success" &&
    gw.status === "success" &&
    gw.currency === "NGN" &&
    gw.amount >= tx.amount_kobo
  ) {
    const applied = await applyVerifiedVoteTransaction({
      reference,
      paystackStatus: gw.status,
      channel: gw.channel,
      paidAt: gw.paidAt,
      webhookReceivedAt: nowIso,
      paidAmountKobo: gw.amount,
      gatewayMetadata: { gatewayResponse: gw.gatewayResponse },
    });

    if (!applied.ok) {
      return NextResponse.json({ error: applied.error }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      alreadyApplied: applied.alreadyApplied,
    });
  }

  if (
    eventName === "charge.failed" ||
    gw.status === "failed" ||
    gw.status === "reversed"
  ) {
    await markTransactionFailed(reference, gw.status, nowIso);
    return NextResponse.json({ ok: true, markedFailed: true });
  }

  return NextResponse.json({ ok: true, status: gw.status });
}
