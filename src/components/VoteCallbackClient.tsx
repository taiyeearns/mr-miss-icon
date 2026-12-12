"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { FillButton } from "@/components/ui/fill-button";
import { ShinyButton } from "@/components/ui/shiny-button";
import { formatNaira, formatNumber } from "@/lib/format";

interface CallbackReceipt {
  reference: string;
  targetType: "contestant" | "award_nominee";
  targetId: string;
  targetName: string;
  targetSublabel: string | null;
  quantity: number;
  amountKobo: number;
}

type VerifyViewState =
  | { kind: "verifying" }
  | { kind: "success"; receipt: CallbackReceipt }
  | { kind: "failed"; receipt: CallbackReceipt }
  | { kind: "pending"; receipt: CallbackReceipt; cancelled: boolean }
  | { kind: "error"; message: string };

export default function VoteCallbackClient() {
  const searchParams = useSearchParams();
  const reference = (
    searchParams.get("reference") ??
    searchParams.get("trxref") ??
    ""
  )
    .trim()
    .toUpperCase();
  const cancelled = searchParams.get("cancelled") === "1";

  const [state, setState] = useState<VerifyViewState>(() =>
    reference
      ? { kind: "verifying" }
      : { kind: "error", message: "Missing vote transaction reference." }
  );

  const fetchVerification = useCallback(async () => {
    if (!reference) return null;
    const res = await fetch(
      `/api/voting/verify?reference=${encodeURIComponent(reference)}${
        cancelled ? "&cancelled=1" : ""
      }`,
      { cache: "no-store" }
    );
    const payload = (await res.json().catch(() => null)) as {
      ok?: boolean;
      status?: string;
      error?: string;
      receipt?: CallbackReceipt;
    } | null;

    if (!res.ok || !payload?.ok || !payload.receipt) {
      return {
        kind: "error" as const,
        message:
          payload?.error ?? "Unable to verify this vote transaction right now.",
      };
    }

    if (payload.status === "success") {
      return { kind: "success" as const, receipt: payload.receipt };
    }
    if (payload.status === "failed") {
      return { kind: "failed" as const, receipt: payload.receipt };
    }
    return {
      kind: "pending" as const,
      receipt: payload.receipt,
      cancelled: payload.status === "cancelled" || cancelled,
    };
  }, [reference, cancelled]);

  const checkStatus = useCallback(async () => {
    if (!reference) return;
    setState({ kind: "verifying" });
    try {
      const next = await fetchVerification();
      if (next) setState(next);
    } catch {
      setState({
        kind: "error",
        message: "Network error while checking payment status. Try again.",
      });
    }
  }, [reference, fetchVerification]);

  useEffect(() => {
    if (!reference) return;
    let active = true;
    fetchVerification()
      .then((next) => {
        if (active && next) setState(next);
      })
      .catch(() => {
        if (active) {
          setState({
            kind: "error",
            message: "Network error while checking payment status. Try again.",
          });
        }
      });
    return () => {
      active = false;
    };
  }, [reference, fetchVerification]);

  const buildRetryHref = (receipt: CallbackReceipt) => {
    const params = new URLSearchParams({
      targetType: receipt.targetType,
      targetId: receipt.targetId,
      qty: String(receipt.quantity),
    });
    return `/?${params.toString()}#vote`;
  };

  return (
    <main className="min-h-screen bg-black pt-32 pb-24 text-white">
      <div className="mx-auto max-w-[680px] px-6">
        <div className="rounded-[28px] bg-white p-[clamp(28px,5vw,56px)] text-center text-ink shadow-2xl">
          {state.kind === "verifying" && (
            <div className="py-6">
              <p className="text-[0.82rem] font-bold uppercase tracking-[0.28em] text-gold-deep">
                Paystack Verification
              </p>
              <h1 className="font-display mt-3 text-[clamp(2rem,4vw,3rem)] leading-[1.1] text-ink">
                Verifying payment...
              </h1>
              <p className="mt-3 text-base text-muted">
                Confirming reference{" "}
                <strong className="text-ink">{reference}</strong> directly with
                Paystack. Please wait a moment.
              </p>
            </div>
          )}

          {state.kind === "success" && (
            <div className="py-2">
              <div className="mx-auto mb-5 grid size-[72px] place-items-center rounded-full border-2 border-gold text-gold-deep">
                <svg
                  width="34"
                  height="34"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M20 6L9 17l-5-5" />
                </svg>
              </div>
              <p className="text-[0.8rem] font-bold uppercase tracking-[0.26em] text-gold-deep">
                Confirmed Payment
              </p>
              <h1 className="font-display mt-2 text-[clamp(2.2rem,4.4vw,3.1rem)] leading-[1.08] text-ink">
                Votes cast
              </h1>
              <p className="mt-4 text-[1.15rem] leading-[1.6] text-muted">
                <strong className="font-sans font-bold text-ink">
                  {formatNumber(state.receipt.quantity)}{" "}
                  {state.receipt.quantity === 1 ? "vote" : "votes"}
                </strong>{" "}
                for{" "}
                <strong className="font-bold text-ink">
                  {state.receipt.targetName}
                </strong>
                {state.receipt.targetSublabel
                  ? ` (${state.receipt.targetSublabel})`
                  : ""}
                . Total paid:{" "}
                <strong className="font-sans font-extrabold text-ink tabular-nums">
                  {formatNaira(Math.round(state.receipt.amountKobo / 100))}
                </strong>
                .
              </p>

              <div className="mt-6 mb-7 inline-block rounded-xl border-[1.5px] border-dashed border-gold px-5 py-2.5 font-sans text-[1.05rem] font-bold tracking-[0.14em] text-ink">
                REF: {state.receipt.reference}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3">
                <ShinyButton
                  href="/#vote"
                  className="min-h-[54px] px-8 py-3 text-[1.05rem]"
                >
                  Vote again
                </ShinyButton>
                <FillButton
                  href="/#contestants"
                  direction="up"
                  className="min-h-[54px] border-black bg-black px-8 py-3 text-[1.05rem] font-bold text-white hover:border-gold"
                  fillClassName="bg-gold text-white font-bold"
                >
                  Back to contestants
                </FillButton>
              </div>
            </div>
          )}

          {state.kind === "failed" && (
            <div className="py-2">
              <p className="text-[0.8rem] font-bold uppercase tracking-[0.26em] text-rose-700">
                Payment Incomplete
              </p>
              <h1 className="font-display mt-2 text-[clamp(2rem,4vw,2.8rem)] leading-[1.1] text-ink">
                Payment was not completed
              </h1>
              <p className="mx-auto mt-3 max-w-[42ch] text-[1.08rem] leading-[1.6] text-muted">
                Payment was not completed. No votes were cast and you have not
                been charged for votes. Try again.
              </p>

              <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                <ShinyButton
                  href={buildRetryHref(state.receipt)}
                  className="min-h-[54px] px-8 py-3 text-[1.05rem]"
                >
                  Try again
                </ShinyButton>
                <Link
                  href="/#contestants"
                  className="rounded-full border border-line px-6 py-3 text-sm font-semibold text-ink hover:border-black"
                >
                  Back to contestants
                </Link>
              </div>
            </div>
          )}

          {state.kind === "pending" && (
            <div className="py-2">
              <p className="text-[0.8rem] font-bold uppercase tracking-[0.26em] text-gold-deep">
                {state.cancelled ? "Checkout Cancelled" : "Awaiting Confirmation"}
              </p>
              <h1 className="font-display mt-2 text-[clamp(2rem,4vw,2.8rem)] leading-[1.1] text-ink">
                {state.cancelled
                  ? "Checkout was closed"
                  : "Payment still pending"}
              </h1>
              <p className="mx-auto mt-3 max-w-[44ch] text-[1.06rem] leading-[1.6] text-muted">
                {state.cancelled
                  ? "No votes were cast and you have not been charged for votes. You can return to the vote panel whenever you are ready."
                  : "Your bank or Paystack transfer is still being confirmed. No votes are applied until Paystack confirms success."}
              </p>
              <div className="mt-5 mb-6 inline-block rounded-xl border-[1.5px] border-dashed border-gold px-5 py-2 font-sans text-sm font-bold tracking-[0.12em] text-ink">
                REF: {state.receipt.reference}
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={checkStatus}
                  className="cursor-pointer rounded-full border border-black bg-black px-7 py-3 text-sm font-bold text-white hover:bg-gold hover:text-black transition-colors"
                >
                  Check status again
                </button>
                <ShinyButton
                  href={buildRetryHref(state.receipt)}
                  className="min-h-[50px] px-7 py-3 text-sm"
                >
                  Try again
                </ShinyButton>
              </div>
            </div>
          )}

          {state.kind === "error" && (
            <div className="py-2">
              <p className="text-[0.8rem] font-bold uppercase tracking-[0.26em] text-rose-700">
                Verification Issue
              </p>
              <h1 className="font-display mt-2 text-3xl text-ink">
                Could not verify reference
              </h1>
              <p className="mt-3 text-base text-muted">{state.message}</p>
              <div className="mt-6 flex justify-center gap-3">
                <Link
                  href="/#vote"
                  className="rounded-full bg-gold px-7 py-3 text-sm font-bold text-black hover:bg-gold-hi"
                >
                  Back to voting
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
