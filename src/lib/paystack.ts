import "server-only";

import { createHmac, timingSafeEqual } from "crypto";
import type { Json } from "@/types/database";
import { revalidatePublicSiteCache } from "@/lib/admin/contestants";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { syncTargetCachedVotes } from "@/lib/vote-totals";

const DEFAULT_PAYSTACK_BASE = "https://api.paystack.co";

function getPaystackBaseUrl(): string {
  const override = process.env.PAYSTACK_API_BASE?.trim();
  return override ? override.replace(/\/+$/, "") : DEFAULT_PAYSTACK_BASE;
}

export function getPaystackSecretKey(): string | null {
  const key = process.env.PAYSTACK_SECRET_KEY?.trim();
  return key || null;
}

export function verifyPaystackWebhookSignature(
  rawBody: string,
  signatureHeader: string | null
): boolean {
  const secret = getPaystackSecretKey();
  if (!secret || !signatureHeader) return false;

  const expectedHex = createHmac("sha512", secret)
    .update(rawBody)
    .digest("hex");

  const expectedBuf = Buffer.from(expectedHex, "utf8");
  const receivedBuf = Buffer.from(signatureHeader.trim().toLowerCase(), "utf8");
  if (expectedBuf.length !== receivedBuf.length) return false;
  return timingSafeEqual(expectedBuf, receivedBuf);
}

export async function initializePaystackTransaction(params: {
  email: string;
  amountKobo: number;
  reference: string;
  callbackUrl: string;
  metadata: Record<string, unknown>;
}): Promise<
  | { ok: true; authorizationUrl: string; accessCode: string }
  | { ok: false; error: string }
> {
  const secret = getPaystackSecretKey();
  if (!secret) {
    return {
      ok: false,
      error: "Paystack secret key is not configured on the server.",
    };
  }

  try {
    const response = await fetch(
      `${getPaystackBaseUrl()}/transaction/initialize`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${secret}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: params.email,
          amount: params.amountKobo,
          reference: params.reference,
          currency: "NGN",
          callback_url: params.callbackUrl,
          metadata: params.metadata,
        }),
        cache: "no-store",
      }
    );

    const payload = (await response.json().catch(() => null)) as {
      status?: boolean;
      message?: string;
      data?: { authorization_url?: string; access_code?: string };
    } | null;

    if (
      !response.ok ||
      !payload?.status ||
      !payload.data?.authorization_url
    ) {
      return {
        ok: false,
        error:
          payload?.message ||
          "Unable to initialize Paystack checkout right now.",
      };
    }

    return {
      ok: true,
      authorizationUrl: payload.data.authorization_url,
      accessCode: payload.data.access_code ?? "",
    };
  } catch {
    return {
      ok: false,
      error: "Network error contacting Paystack. Please try again.",
    };
  }
}

export interface PaystackVerifyData {
  status: string;
  reference: string;
  amount: number;
  currency: string;
  channel: string | null;
  paidAt: string | null;
  gatewayResponse: string | null;
}

export async function verifyPaystackTransactionByReference(
  reference: string
): Promise<
  | { ok: true; data: PaystackVerifyData }
  | { ok: false; notFound?: boolean; error: string }
> {
  const secret = getPaystackSecretKey();
  if (!secret) {
    return { ok: false, error: "Paystack secret key is not configured." };
  }

  try {
    const response = await fetch(
      `${getPaystackBaseUrl()}/transaction/verify/${encodeURIComponent(reference)}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${secret}`,
        },
        cache: "no-store",
      }
    );

    const payload = (await response.json().catch(() => null)) as {
      status?: boolean;
      message?: string;
      data?: {
        status?: string;
        reference?: string;
        amount?: number;
        currency?: string;
        channel?: string | null;
        paid_at?: string | null;
        gateway_response?: string | null;
      };
    } | null;

    if (response.status === 404) {
      return { ok: false, notFound: true, error: "Transaction not found." };
    }

    if (!response.ok || !payload?.status || !payload.data) {
      return {
        ok: false,
        error: payload?.message || "Unable to verify transaction with Paystack.",
      };
    }

    return {
      ok: true,
      data: {
        status: String(payload.data.status ?? "pending").toLowerCase(),
        reference: String(payload.data.reference ?? reference),
        amount: Number(payload.data.amount ?? 0),
        currency: String(payload.data.currency ?? "NGN").toUpperCase(),
        channel: payload.data.channel ?? null,
        paidAt: payload.data.paid_at ?? null,
        gatewayResponse: payload.data.gateway_response ?? null,
      },
    };
  } catch {
    return { ok: false, error: "Network error verifying transaction." };
  }
}

/**
 * Applies a verified Paystack charge idempotently using the Postgres RPC
 * when installed, falling back safely to an atomic conditional row lock.
 */
export async function applyVerifiedVoteTransaction({
  reference,
  paystackStatus,
  channel,
  paidAt,
  webhookReceivedAt,
  paidAmountKobo,
  gatewayMetadata,
}: {
  reference: string;
  paystackStatus: string;
  channel: string | null;
  paidAt: string | null;
  webhookReceivedAt: string | null;
  paidAmountKobo: number;
  gatewayMetadata?: Record<string, unknown>;
}): Promise<
  | { ok: true; alreadyApplied: boolean }
  | { ok: false; error: string }
> {
  const admin = createAdminSupabaseClient();

  const { data: rpcResult, error: rpcErr } = await admin.rpc(
    "apply_verified_vote_transaction",
    {
      p_reference: reference,
      p_paystack_status: paystackStatus,
      p_channel: channel ?? "",
      p_paid_at: paidAt ?? new Date().toISOString(),
      p_webhook_received_at: webhookReceivedAt,
      p_paid_amount_kobo: paidAmountKobo,
      p_gateway_metadata: (gatewayMetadata ?? {}) as Json,
    }
  );

  if (!rpcErr && rpcResult && typeof rpcResult === "object") {
    const resObj = rpcResult as {
      ok?: boolean;
      alreadyApplied?: boolean;
      reason?: string;
    };
    if (!resObj.ok) {
      return { ok: false, error: resObj.reason ?? "Vote application failed." };
    }
    if (!resObj.alreadyApplied) {
      revalidatePublicSiteCache();
    }
    return { ok: true, alreadyApplied: Boolean(resObj.alreadyApplied) };
  }

  // Fallback atomic conditional update if RPC migration has not yet been applied
  if (rpcErr && rpcErr.code !== "PGRST202") {
    console.error("apply_verified_vote_transaction RPC error:", rpcErr);
  }

  const { data: existing } = await admin
    .from("vote_transactions")
    .select("*")
    .eq("reference", reference)
    .maybeSingle();

  if (!existing) {
    return { ok: false, error: "Transaction record not found." };
  }
  if (existing.votes_applied_at || existing.status === "success") {
    return { ok: true, alreadyApplied: true };
  }
  if (existing.status === "refunded") {
    return { ok: false, error: "Transaction was refunded." };
  }
  if (paidAmountKobo < existing.amount_kobo) {
    return { ok: false, error: "Paid amount mismatch." };
  }

  const nowIso = new Date().toISOString();
  const baseMeta =
    existing.metadata &&
    typeof existing.metadata === "object" &&
    !Array.isArray(existing.metadata)
      ? (existing.metadata as Record<string, unknown>)
      : {};

  const { data: claimedRows, error: claimErr } = await admin
    .from("vote_transactions")
    .update({
      status: "success",
      paystack_reference: existing.paystack_reference ?? reference,
      paystack_status: paystackStatus || "success",
      channel: channel ?? existing.channel,
      paid_at: existing.paid_at ?? paidAt ?? nowIso,
      webhook_received_at:
        existing.webhook_received_at ?? webhookReceivedAt,
      votes_applied_at: nowIso,
      metadata: { ...baseMeta, ...(gatewayMetadata ?? {}) } as Json,
    })
    .eq("id", existing.id)
    .is("votes_applied_at", null)
    .select("id, quantity, target_type, contestant_id, nominee_id");

  if (claimErr) {
    return { ok: false, error: "Failed to record verified transaction." };
  }
  if (!claimedRows || claimedRows.length === 0) {
    return { ok: true, alreadyApplied: true };
  }

  const claimed = claimedRows[0];
  if (claimed.target_type === "contestant" && claimed.contestant_id) {
    await syncTargetCachedVotes("contestant", claimed.contestant_id);
  } else if (claimed.target_type === "award_nominee" && claimed.nominee_id) {
    await syncTargetCachedVotes("award_nominee", claimed.nominee_id);
  }

  revalidatePublicSiteCache();
  return { ok: true, alreadyApplied: false };
}

export async function markTransactionFailed(
  reference: string,
  paystackStatus: string,
  webhookReceivedAt?: string | null
): Promise<void> {
  const admin = createAdminSupabaseClient();
  const updateFields: {
    status: "failed";
    paystack_status: string;
    webhook_received_at?: string;
  } = {
    status: "failed",
    paystack_status: paystackStatus,
  };
  if (webhookReceivedAt) {
    updateFields.webhook_received_at = webhookReceivedAt;
  }

  await admin
    .from("vote_transactions")
    .update(updateFields)
    .eq("reference", reference)
    .eq("status", "pending")
    .is("votes_applied_at", null);
}

export async function markStalePendingTransactionsAbandoned(): Promise<void> {
  const admin = createAdminSupabaseClient();
  const { error } = await admin.rpc("mark_stale_pending_votes_abandoned");
  if (!error) return;

  const cutoffIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  await admin
    .from("vote_transactions")
    .update({ status: "abandoned" })
    .eq("status", "pending")
    .is("votes_applied_at", null)
    .lt("created_at", cutoffIso);
}
