"use client";

import { useEffect, useState } from "react";
import { formatAdminDate } from "@/lib/admin/people-shared";
import {
  formatKoboNaira,
  TX_STATUS_BADGE_CLASSES,
  TX_STATUS_LABELS,
  type AdminTransactionRecord,
} from "@/lib/admin/voting-transactions-shared";
import { formatNumber } from "@/lib/format";

export default function TransactionDetailDrawer({
  transactionId,
  initialTransaction,
  onClose,
}: {
  transactionId: string | null;
  initialTransaction: AdminTransactionRecord | null;
  onClose: () => void;
}) {
  const [tx, setTx] = useState<AdminTransactionRecord | null>(
    initialTransaction
  );
  const [loading, setLoading] = useState(Boolean(transactionId));

  useEffect(() => {
    if (!transactionId) return;
    let active = true;
    fetch(`/api/admin/transactions/${transactionId}`)
      .then((res) => res.json())
      .then((payload) => {
        if (active && payload?.ok && payload.transaction) {
          setTx(payload.transaction);
        }
      })
      .catch(() => {
        // Ignore transient detail fetch failures
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [transactionId]);

  useEffect(() => {
    if (!transactionId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [transactionId, onClose]);

  if (!transactionId || !tx) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`Transaction ${tx.reference}`}
    >
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />

      <div className="relative z-10 flex h-full w-full max-w-[580px] flex-col bg-white text-ink shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg border border-gold/45 bg-gold/10 px-2.5 py-0.5 text-xs font-bold tracking-[0.08em] text-ink">
                {tx.reference}
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${TX_STATUS_BADGE_CLASSES[tx.status]}`}
              >
                {TX_STATUS_LABELS[tx.status]}
              </span>
            </div>
            <h2 className="mt-2 text-2xl font-bold text-ink">
              {formatKoboNaira(tx.amountKobo)} ({formatNumber(tx.quantity)}{" "}
              {tx.quantity === 1 ? "vote" : "votes"})
            </h2>
            <p className="text-sm text-muted">
              {tx.targetType === "contestant" ? "Contestant" : "Award nominee"}:{" "}
              <strong className="text-ink">{tx.targetLabel}</strong>
              {tx.targetSublabel ? ` (${tx.targetSublabel})` : ""}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close transaction drawer"
            className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-line text-muted hover:border-black hover:text-ink"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-6 text-sm">
          {/* Voter Summary */}
          <div className="rounded-2xl border border-line bg-soft p-4 space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted">
              Voter Details
            </p>
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted">Voter Name</dt>
                <dd className="font-semibold text-ink">{tx.voterName}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Voter Phone</dt>
                <dd className="font-semibold text-ink tabular-nums">
                  {tx.voterPhone}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-muted">Voter Email</dt>
                <dd className="font-semibold text-ink break-all">
                  {tx.voterEmail}
                </dd>
              </div>
            </dl>
          </div>

          {/* Payment & Verification Timeline */}
          <div className="rounded-2xl border border-line p-4 space-y-3">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted">
              Verification History
            </p>
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
              <div>
                <dt className="text-muted">Created</dt>
                <dd className="font-semibold text-ink">
                  {formatAdminDate(tx.createdAt)}
                </dd>
              </div>
              <div>
                <dt className="text-muted">Webhook Received</dt>
                <dd className="font-semibold text-ink">
                  {tx.webhookReceivedAt
                    ? formatAdminDate(tx.webhookReceivedAt)
                    : "Not received"}
                </dd>
              </div>
              <div>
                <dt className="text-muted">Verified / Paid At</dt>
                <dd className="font-semibold text-ink">
                  {tx.paidAt ? formatAdminDate(tx.paidAt) : "Not paid"}
                </dd>
              </div>
              <div>
                <dt className="text-muted">Votes Applied</dt>
                <dd className="font-semibold text-ink">
                  {tx.votesAppliedAt
                    ? formatAdminDate(tx.votesAppliedAt)
                    : "Not applied"}
                </dd>
              </div>
              <div>
                <dt className="text-muted">Paystack Reference</dt>
                <dd className="font-semibold text-ink">
                  {tx.paystackReference || "-"}
                </dd>
              </div>
              <div>
                <dt className="text-muted">Payment Channel</dt>
                <dd className="font-semibold text-ink">{tx.channel || "-"}</dd>
              </div>
              <div>
                <dt className="text-muted">Unit Price</dt>
                <dd className="font-semibold text-ink tabular-nums">
                  {formatKoboNaira(tx.unitPriceKobo)}
                </dd>
              </div>
              <div>
                <dt className="text-muted">Paystack Gateway Status</dt>
                <dd className="font-semibold text-ink">
                  {tx.paystackStatus || "-"}
                </dd>
              </div>
            </dl>
          </div>

          {/* Paystack Metadata Payload */}
          <div className="rounded-2xl border border-line p-4 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted">
                Paystack Payload Summary
              </p>
              {loading && (
                <span className="text-xs text-muted">Refreshing...</span>
              )}
            </div>
            <pre className="max-h-[220px] overflow-auto rounded-xl bg-soft p-3 text-[0.72rem] text-ink">
              {tx.metadata
                ? JSON.stringify(tx.metadata, null, 2)
                : "No Paystack payload recorded for this attempt."}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
