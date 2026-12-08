"use client";

import { useRef, useState } from "react";
import Reveal from "@/components/Reveal";
import { useToast } from "@/components/ToastContext";
import { FillButton } from "@/components/ui/fill-button";
import { ShinyButton } from "@/components/ui/shiny-button";
import { useVoting } from "@/components/VotingContext";
import {
  DEFAULT_VOTE_QUANTITY,
  MAX_VOTE_QUANTITY,
  VOTE_BUNDLES,
  VOTE_PRICE_NGN,
} from "@/data/contestants";
import {
  formatNaira,
  formatNumber,
  generateVoteReference,
} from "@/lib/format";

export interface VoteSubmissionPayload {
  contestantId: number;
  contestantName: string;
  quantity: number;
  totalAmountNgn: number;
  voterName: string;
  voterPhone: string;
}

interface VoteReceipt {
  firstName: string;
  contestantName: string;
  quantity: number;
  totalAmountNgn: number;
  reference: string;
  triggerAtSubmit: number;
}

/**
 * Placeholder demo payment/submission handler.
 * Swap with Paystack or Flutterwave checkout + server-side vote recording later.
 */
async function submitVotePayment(
  payload: VoteSubmissionPayload
): Promise<{ reference: string }> {
  void payload;
  return { reference: generateVoteReference() };
}

export default function VotePanel() {
  const {
    contestants,
    selectedContestantId,
    selectionTrigger,
    setSelectedContestantId,
    addVotesToContestant,
  } = useVoting();
  const { showToast } = useToast();

  const [quantity, setQuantity] = useState<number>(DEFAULT_VOTE_QUANTITY);
  const [customValue, setCustomValue] = useState<string>("");
  const [voterName, setVoterName] = useState<string>("");
  const [voterPhone, setVoterPhone] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [receipt, setReceipt] = useState<VoteReceipt | null>(null);

  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const phoneInputRef = useRef<HTMLInputElement | null>(null);

  const selectedContestant =
    contestants.find((c) => c.id === selectedContestantId) ?? contestants[0];
  const totalAmount = quantity * VOTE_PRICE_NGN;
  const showSuccess =
    receipt !== null && receipt.triggerAtSubmit === selectionTrigger;

  const handleSelectBundle = (bundleQty: number) => {
    setQuantity(bundleQty);
    setCustomValue("");
  };

  const handleCustomChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setCustomValue(raw);
    if (raw === "") return;

    const parsed = Math.floor(Number(raw));
    if (!Number.isFinite(parsed)) return;
    const clamped = Math.max(1, Math.min(MAX_VOTE_QUANTITY, parsed));
    setQuantity(clamped);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedName = voterName.trim();
    if (!trimmedName) {
      showToast(
        <>
          Please enter{" "}
          <strong className="font-bold text-gold-hi">your name</strong> to cast
          your votes.
        </>
      );
      nameInputRef.current?.focus();
      return;
    }

    const digitsOnly = voterPhone.replace(/\D/g, "");
    if (digitsOnly.length < 7) {
      showToast(
        <>
          Please enter a valid{" "}
          <strong className="font-bold text-gold-hi">phone number</strong>.
        </>
      );
      phoneInputRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      const payload: VoteSubmissionPayload = {
        contestantId: selectedContestant.id,
        contestantName: selectedContestant.name,
        quantity,
        totalAmountNgn: totalAmount,
        voterName: trimmedName,
        voterPhone: voterPhone.trim(),
      };

      const { reference } = await submitVotePayment(payload);
      addVotesToContestant(selectedContestant.id, quantity);

      setReceipt({
        firstName: trimmedName.split(/\s+/)[0] || trimmedName,
        contestantName: selectedContestant.name,
        quantity,
        totalAmountNgn: totalAmount,
        reference,
        triggerAtSubmit: selectionTrigger,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVoteAgain = () => {
    setReceipt(null);
  };

  const isCustomActive = customValue !== "";

  return (
    <section
      id="vote"
      className="relative z-[1] bg-ash text-ink py-[72px] md:py-[110px] scroll-mt-20"
    >
      <div className="mx-auto max-w-[1280px] px-6">
        <Reveal>
          <div className="grid grid-cols-1 gap-[clamp(30px,5vw,64px)] rounded-[28px] bg-white p-[clamp(28px,4.5vw,56px)] shadow-[0_24px_70px_rgba(10,11,13,0.09)] min-[901px]:grid-cols-[0.85fr_1.15fr]">
            <div>
              <p className="font-sans text-[0.82rem] font-bold uppercase tracking-[0.3em] text-gold-deep">
                {formatNaira(VOTE_PRICE_NGN)} Per Vote
              </p>
              <h2 className="font-display mt-3.5 text-[clamp(2.5rem,4.6vw,3.8rem)] leading-[1.08] text-ink">
                Cast your vote
              </h2>
              <p className="mt-[18px] text-[1.2rem] sm:text-[1.3rem] leading-[1.5] text-muted">
                Every vote is{" "}
                <strong className="font-sans font-extrabold text-ink">
                  {formatNaira(VOTE_PRICE_NGN)}
                </strong>
                . Pick your contestant, choose how many votes, and your total
                updates instantly.
              </p>
            </div>

            <div>
              {!showSuccess ? (
                <form id="vote-form" noValidate onSubmit={handleSubmit}>
                  <div className="mb-[22px]">
                    <label
                      htmlFor="v-contestant"
                      className="mb-2.5 block text-[0.8rem] font-bold uppercase tracking-[0.22em] text-muted"
                    >
                      Contestant
                    </label>
                    <select
                      id="v-contestant"
                      required
                      value={selectedContestant.id}
                      onChange={(e) =>
                        setSelectedContestantId(Number(e.target.value))
                      }
                      className="w-full cursor-pointer rounded-2xl border-[1.5px] border-line bg-white px-4 py-3.5 font-sans text-[1.08rem] font-medium text-ink transition-colors focus:border-black focus:outline-none"
                    >
                      {contestants.map((contestant) => (
                        <option key={contestant.id} value={contestant.id}>
                          {contestant.name} · {contestant.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="mb-[22px]">
                    <span className="mb-2.5 block text-[0.8rem] font-bold uppercase tracking-[0.22em] text-muted">
                      Number of Votes
                    </span>
                    <div
                      id="v-bundles"
                      className="grid grid-cols-3 gap-2 sm:gap-2.5"
                    >
                      {VOTE_BUNDLES.map((bundle) => {
                        const isSelected = !isCustomActive
                          ? quantity === bundle
                          : Number(customValue) === bundle;

                        return (
                          <button
                            key={bundle}
                            type="button"
                            onClick={() => handleSelectBundle(bundle)}
                            aria-pressed={isSelected}
                            className={`min-h-[68px] cursor-pointer rounded-2xl border-[1.5px] px-2 py-3 font-sans text-[1.3rem] font-extrabold leading-tight transition-colors ${
                              isSelected
                                ? "border-black bg-black text-white"
                                : "border-line bg-white text-ink hover:border-[#c9c6bb]"
                            }`}
                          >
                            {formatNumber(bundle)}
                            <small
                              className={`mt-0.5 block font-sans text-[0.85rem] font-semibold ${
                                isSelected ? "text-gold-hi" : "text-muted"
                              }`}
                            >
                              {formatNaira(bundle * VOTE_PRICE_NGN)}
                            </small>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="mb-[22px]">
                    <label
                      htmlFor="v-custom"
                      className="mb-2.5 block text-[0.8rem] font-bold uppercase tracking-[0.22em] text-muted"
                    >
                      Or enter your own number
                    </label>
                    <input
                      id="v-custom"
                      type="number"
                      min={1}
                      max={MAX_VOTE_QUANTITY}
                      value={customValue}
                      onChange={handleCustomChange}
                      placeholder="e.g. 37"
                      className="w-full rounded-2xl border-[1.5px] border-line bg-white px-4 py-3.5 font-sans text-[1.08rem] text-ink placeholder:text-muted/60 transition-colors focus:border-black focus:outline-none"
                    />
                  </div>

                  <div className="mb-[22px]">
                    <label
                      htmlFor="v-name"
                      className="mb-2.5 block text-[0.8rem] font-bold uppercase tracking-[0.22em] text-muted"
                    >
                      Your Name
                    </label>
                    <input
                      ref={nameInputRef}
                      id="v-name"
                      type="text"
                      required
                      value={voterName}
                      onChange={(e) => setVoterName(e.target.value)}
                      placeholder="Your full name"
                      autoComplete="name"
                      className="w-full rounded-2xl border-[1.5px] border-line bg-white px-4 py-3.5 font-sans text-[1.08rem] text-ink placeholder:text-muted/60 transition-colors focus:border-black focus:outline-none"
                    />
                  </div>

                  <div className="mb-[22px]">
                    <label
                      htmlFor="v-phone"
                      className="mb-2.5 block text-[0.8rem] font-bold uppercase tracking-[0.22em] text-muted"
                    >
                      Phone Number
                    </label>
                    <input
                      ref={phoneInputRef}
                      id="v-phone"
                      type="tel"
                      required
                      value={voterPhone}
                      onChange={(e) => setVoterPhone(e.target.value)}
                      placeholder="e.g. 0803 000 0000"
                      autoComplete="tel"
                      className="w-full rounded-2xl border-[1.5px] border-line bg-white px-4 py-3.5 font-sans text-[1.08rem] text-ink placeholder:text-muted/60 transition-colors focus:border-black focus:outline-none"
                    />
                  </div>

                  <div className="mt-1.5 flex flex-col gap-2 border-t-[1.5px] border-dashed border-line pt-5">
                    <div className="flex items-baseline justify-between gap-4 text-[1.08rem] text-muted">
                      <span>Contestant</span>
                      <span className="text-right font-semibold text-ink">
                        {selectedContestant.name} · {selectedContestant.title}
                      </span>
                    </div>
                    <div className="flex items-baseline justify-between gap-4 text-[1.08rem] text-muted">
                      <span>Votes</span>
                      <span className="text-right font-sans font-semibold text-ink tabular-nums">
                        {formatNumber(quantity)} × {formatNaira(VOTE_PRICE_NGN)}
                      </span>
                    </div>
                    <div className="flex items-baseline justify-between gap-4 text-[1.2rem] font-bold text-ink">
                      <span>Total</span>
                      <strong className="font-sans text-[2rem] font-black tracking-[-0.02em] text-ink tabular-nums">
                        {formatNaira(totalAmount)}
                      </strong>
                    </div>
                  </div>

                  <ShinyButton
                    type="submit"
                    disabled={isSubmitting}
                    className="mt-[22px] w-full min-h-[60px] px-5 sm:px-8 py-4 text-[1.05rem] sm:text-[1.25rem]"
                  >
                    Cast {formatNumber(quantity)}{" "}
                    {quantity === 1 ? "Vote" : "Votes"} ·{" "}
                    {formatNaira(totalAmount)}
                  </ShinyButton>
                </form>
              ) : (
                <div id="vote-success" className="pt-3.5 pb-1 text-center">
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
                  <h3 className="font-display text-[2.2rem] leading-[1.1] text-ink">
                    Votes Cast
                  </h3>
                  <p className="mt-3 text-[1.15rem] text-muted">
                    Thank you,{" "}
                    <strong className="font-bold text-ink">
                      {receipt.firstName}
                    </strong>
                    :{" "}
                    <strong className="font-sans font-bold text-ink">
                      {formatNumber(receipt.quantity)}{" "}
                      {receipt.quantity === 1 ? "vote" : "votes"}
                    </strong>{" "}
                    for{" "}
                    <strong className="font-bold text-ink">
                      {receipt.contestantName}
                    </strong>{" "}
                    (
                    <span className="font-sans font-semibold text-ink">
                      {formatNaira(receipt.totalAmountNgn)}
                    </span>
                    ).
                  </p>
                  <div className="mt-5 mb-6 inline-block rounded-xl border-[1.5px] border-dashed border-gold px-5 py-2.5 font-sans text-[1.05rem] font-bold tracking-[0.14em] text-ink">
                    REF: {receipt.reference}
                  </div>
                  <div className="flex flex-wrap justify-center gap-2.5">
                    <FillButton
                      type="button"
                      direction="up"
                      onClick={handleVoteAgain}
                      className="min-h-[54px] border-black bg-black px-8 py-3 text-[1.125rem] font-bold text-white hover:border-gold"
                      fillClassName="bg-gold text-white font-bold"
                    >
                      Vote Again
                    </FillButton>
                  </div>
                </div>
              )}
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
