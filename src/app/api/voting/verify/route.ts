import { NextResponse } from "next/server";
import {
  applyVerifiedVoteTransaction,
  markTransactionFailed,
  verifyPaystackTransactionByReference,
} from "@/lib/paystack";
import { checkRateLimit } from "@/lib/rate-limit";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

const REF_PATTERN = /^ICON26-VOTE-[A-Z0-9]{8}$/;

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

export async function GET(request: Request) {
  const ip = getClientIp(request);
  if (!checkRateLimit(`vote-verify:${ip}`, 60, 5 * 60 * 1000)) {
    return NextResponse.json(
      { error: "Too many verification checks. Wait a moment and retry." },
      { status: 429 }
    );
  }
  const { searchParams } = new URL(request.url);
  const reference = (
    searchParams.get("reference") ??
    searchParams.get("trxref") ??
    ""
  )
    .trim()
    .toUpperCase();
  const cancelled = searchParams.get("cancelled") === "1";

  if (!REF_PATTERN.test(reference)) {
    return NextResponse.json(
      { error: "Invalid vote reference." },
      { status: 400 }
    );
  }

  const admin = createAdminSupabaseClient();
  const { data: tx, error: fetchErr } = await admin
    .from("vote_transactions")
    .select(
      "id, reference, target_type, contestant_id, nominee_id, quantity, amount_kobo, status, paystack_status, channel, paid_at, votes_applied_at, metadata"
    )
    .eq("reference", reference)
    .maybeSingle();

  if (fetchErr || !tx) {
    return NextResponse.json(
      { error: "Vote transaction not found." },
      { status: 404 }
    );
  }

  const metaObj =
    tx.metadata && typeof tx.metadata === "object" && !Array.isArray(tx.metadata)
      ? (tx.metadata as Record<string, unknown>)
      : {};
  const targetName =
    typeof metaObj.targetName === "string"
      ? metaObj.targetName
      : tx.target_type === "contestant"
        ? "Contestant"
        : "Award nominee";
  const targetSublabel =
    typeof metaObj.targetSublabel === "string" ? metaObj.targetSublabel : null;
  const targetId = tx.contestant_id ?? tx.nominee_id ?? "";

  const receipt = {
    reference: tx.reference,
    targetType: tx.target_type,
    targetId,
    targetName,
    targetSublabel,
    quantity: tx.quantity,
    amountKobo: tx.amount_kobo,
  };

  if (tx.status === "success" && tx.votes_applied_at) {
    return NextResponse.json({ ok: true, status: "success", receipt });
  }

  if (tx.status === "failed") {
    return NextResponse.json({ ok: true, status: "failed", receipt });
  }

  if (tx.status === "abandoned" || tx.status === "refunded") {
    return NextResponse.json({ ok: true, status: tx.status, receipt });
  }

  // Transaction is still pending: ask Paystack directly instead of trusting callback params
  const verifyRes = await verifyPaystackTransactionByReference(reference);
  if (!verifyRes.ok) {
    return NextResponse.json({
      ok: true,
      status: cancelled ? "cancelled" : "pending",
      receipt,
    });
  }

  const gw = verifyRes.data;

  if (
    gw.status === "success" &&
    gw.currency === "NGN" &&
    gw.amount >= tx.amount_kobo
  ) {
    const applied = await applyVerifiedVoteTransaction({
      reference,
      paystackStatus: gw.status,
      channel: gw.channel,
      paidAt: gw.paidAt,
      webhookReceivedAt: null,
      paidAmountKobo: gw.amount,
      gatewayMetadata: { gatewayResponse: gw.gatewayResponse },
    });

    if (!applied.ok) {
      return NextResponse.json(
        { error: applied.error },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true, status: "success", receipt });
  }

  if (gw.status === "failed" || gw.status === "reversed") {
    await markTransactionFailed(reference, gw.status);
    return NextResponse.json({ ok: true, status: "failed", receipt });
  }

  // User exited checkout cleanly or gateway reports abandoned while < 24h old
  return NextResponse.json({
    ok: true,
    status:
      cancelled || gw.status === "abandoned" ? "cancelled" : "pending",
    receipt,
  });
}
