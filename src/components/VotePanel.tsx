"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import Reveal from "@/components/Reveal";
import { useToast } from "@/components/ToastContext";
import { ShinyButton } from "@/components/ui/shiny-button";
import { useVoting } from "@/components/VotingContext";
import { formatNaira, formatNumber } from "@/lib/format";
import { cleanRegistrationPhone, isValidRegistrationEmail } from "@/lib/registration";
import {
  DEFAULT_VOTE_QUANTITY,
  MAX_VOTE_QUANTITY,
  VOTE_BUNDLES,
} from "@/lib/voting";

export default function VotePanel() {
  const {
    contestants,
    awardNominees,
    selectedTargetType,
    selectedContestantId,
    selectedNomineeId,
    votingOpen,
    votingOpenAwards,
    anyVotingOpen,
    pricePerVoteNaira,
    votingComingSoonMessage,
    setSelectedTargetType,
    setSelectedContestantId,
    setSelectedNomineeId,
  } = useVoting();
  const { showToast } = useToast();
  const router = useRouter();

  const [quantity, setQuantity] = useState<number>(DEFAULT_VOTE_QUANTITY);
  const [customValue, setCustomValue] = useState<string>("");
  const [voterName, setVoterName] = useState<string>("");
  const [voterEmail, setVoterEmail] = useState<string>("");
  const [voterPhone, setVoterPhone] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const phoneInputRef = useRef<HTMLInputElement | null>(null);

  /* Preserve target and quantity if returning via Try again link from callback */
  useEffect(() => {
    if (!anyVotingOpen || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const qType = params.get("targetType");
    const qId = params.get("targetId");
    const qQty = Number(params.get("qty"));

    const rafId = window.requestAnimationFrame(() => {
      if (qType === "contestant" && votingOpen && qId) {
        setSelectedTargetType("contestant");
        setSelectedContestantId(qId);
      } else if (qType === "award_nominee" && votingOpenAwards && qId) {
        setSelectedTargetType("award_nominee");
        setSelectedNomineeId(qId);
      }
      if (
        Number.isFinite(qQty) &&
        Number.isInteger(qQty) &&
        qQty >= 1 &&
        qQty <= MAX_VOTE_QUANTITY
      ) {
        setQuantity(qQty);
        if (!VOTE_BUNDLES.includes(qQty as (typeof VOTE_BUNDLES)[number])) {
          setCustomValue(String(qQty));
        }
      }
    });

    return () => window.cancelAnimationFrame(rafId);
  }, [
    anyVotingOpen,
    votingOpen,
    votingOpenAwards,
    setSelectedTargetType,
    setSelectedContestantId,
    setSelectedNomineeId,
  ]);

  const selectedContestant =
    contestants.find((c) => String(c.id) === String(selectedContestantId)) ??
    contestants[0];

  const selectedNominee =
    awardNominees.find((n) => n.id === selectedNomineeId) ?? awardNominees[0];

  const activeTargetName = !anyVotingOpen
    ? "Finalists will appear here"
    : selectedTargetType === "award_nominee" && selectedNominee
      ? `${selectedNominee.name} · ${selectedNominee.categoryTitle}`
      : `${selectedContestant.name} · ${selectedContestant.title}`;

  const activeTargetId =
    selectedTargetType === "award_nominee" && selectedNominee
      ? selectedNominee.id
      : String(selectedContestant.id);

  const totalAmount = quantity * pricePerVoteNaira;

  const handleRegisterClick = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
        return;
      }
      e.preventDefault();
      router.push("/register");
    },
    [router]
  );

  const handleSelectBundle = (bundleQty: number) => {
    if (!anyVotingOpen) return;
    setQuantity(bundleQty);
    setCustomValue("");
  };

  const handleCustomChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!anyVotingOpen) return;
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
    if (!anyVotingOpen || isSubmitting) return;

    const trimmedName = voterName.trim();
    if (trimmedName.length < 2) {
      showToast(
        <>
          Please enter{" "}
          <strong className="font-bold text-gold-hi">your full name</strong> to
          cast your votes.
        </>
      );
      nameInputRef.current?.focus();
      return;
    }

    const trimmedEmail = voterEmail.trim().toLowerCase();
    if (!isValidRegistrationEmail(trimmedEmail)) {
      showToast(
        <>
          Please enter a valid{" "}
          <strong className="font-bold text-gold-hi">email address</strong> for
          your Paystack receipt.
        </>
      );
      emailInputRef.current?.focus();
      return;
    }

    if (cleanRegistrationPhone(voterPhone).length < 10) {
      showToast(
        <>
          Please enter a valid{" "}
          <strong className="font-bold text-gold-hi">phone number</strong> (at
          least 10 digits).
        </>
      );
      phoneInputRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/voting/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType: selectedTargetType,
          targetId: activeTargetId,
          quantity,
          voterName: trimmedName,
          voterEmail: trimmedEmail,
          voterPhone: voterPhone.trim(),
        }),
      });

      const payload = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        authorizationUrl?: string;
      } | null;

      if (!res.ok || !payload?.ok || !payload.authorizationUrl) {
        showToast(
          payload?.error ??
            "Unable to start Paystack checkout right now. Please try again."
        );
        return;
      }

      window.location.assign(payload.authorizationUrl);
    } catch {
      showToast("Network error while connecting to Paystack. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const isCustomActive = customValue !== "";

  return (
    <section
      id="vote"
      className="relative z-[1] bg-ash text-ink py-[72px] md:py-[110px] scroll-mt-20"
    >
      <div className="mx-auto max-w-[1280px] px-6">
        {!anyVotingOpen && (
          <p className="sr-only">
            Voting is not open yet and registration is open for Mr &amp; Miss
            ICON 2026.
          </p>
        )}

        <div className="relative">
          <div
            inert={!anyVotingOpen}
            aria-hidden={!anyVotingOpen || undefined}
            className={!anyVotingOpen ? "pointer-events-none select-none" : undefined}
          >
            <Reveal>
              <div className="relative overflow-hidden grid grid-cols-1 gap-[clamp(30px,5vw,64px)] rounded-[28px] bg-white p-[clamp(28px,4.5vw,56px)] shadow-[0_24px_70px_rgba(10,11,13,0.09)] min-[901px]:grid-cols-[0.85fr_1.15fr]">
                <div className={!anyVotingOpen ? "blur-[10px]" : undefined}>
                  <p className="font-sans text-[0.82rem] font-bold uppercase tracking-[0.3em] text-gold-deep">
                    {formatNaira(pricePerVoteNaira)} Per Vote
                  </p>
                  <h2 className="font-display mt-3.5 text-[clamp(2.5rem,4.6vw,3.8rem)] leading-[1.08] text-ink">
                    Cast your vote
                  </h2>
                  <p className="mt-[18px] text-[1.2rem] sm:text-[1.3rem] leading-[1.5] text-muted">
                    Every vote is{" "}
                    <strong className="font-sans font-extrabold text-ink">
                      {formatNaira(pricePerVoteNaira)}
                    </strong>
                    . Pick your finalist or nominee, choose how many votes, and
                    complete checkout securely via Paystack.
                  </p>
                </div>

                <div className={!anyVotingOpen ? "blur-[10px]" : undefined}>
                  <form id="vote-form" noValidate onSubmit={handleSubmit}>
                    {votingOpen && votingOpenAwards && (
                      <div className="mb-[22px] grid grid-cols-2 gap-2 rounded-2xl border border-line bg-soft p-1">
                        <button
                          type="button"
                          disabled={!anyVotingOpen}
                          tabIndex={!anyVotingOpen ? -1 : undefined}
                          onClick={() => setSelectedTargetType("contestant")}
                          className={`cursor-pointer rounded-xl py-2.5 text-sm font-bold transition-colors ${
                            selectedTargetType === "contestant"
                              ? "bg-black text-white"
                              : "text-muted hover:text-ink"
                          }`}
                        >
                          Contestants
                        </button>
                        <button
                          type="button"
                          disabled={!anyVotingOpen}
                          tabIndex={!anyVotingOpen ? -1 : undefined}
                          onClick={() => setSelectedTargetType("award_nominee")}
                          className={`cursor-pointer rounded-xl py-2.5 text-sm font-bold transition-colors ${
                            selectedTargetType === "award_nominee"
                              ? "bg-black text-white"
                              : "text-muted hover:text-ink"
                          }`}
                        >
                          Icon Awards
                        </button>
                      </div>
                    )}

                    <div className="mb-[22px]">
                      <label
                        htmlFor="v-contestant"
                        className="mb-2.5 block text-[0.8rem] font-bold uppercase tracking-[0.22em] text-muted"
                      >
                        {selectedTargetType === "award_nominee"
                          ? "Award Nominee"
                          : "Contestant"}
                      </label>
                      {selectedTargetType === "award_nominee" &&
                      votingOpenAwards ? (
                        <select
                          id="v-contestant"
                          required
                          disabled={!anyVotingOpen}
                          tabIndex={!anyVotingOpen ? -1 : undefined}
                          value={selectedNomineeId}
                          onChange={(e) => setSelectedNomineeId(e.target.value)}
                          className="w-full cursor-pointer rounded-2xl border-[1.5px] border-line bg-white px-4 py-3.5 font-sans text-[1.08rem] font-medium text-ink transition-colors focus:border-black focus:outline-none"
                        >
                          {awardNominees.map((nominee) => (
                            <option key={nominee.id} value={nominee.id}>
                              {nominee.name} · {nominee.categoryTitle}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <select
                          id="v-contestant"
                          required
                          disabled={!anyVotingOpen}
                          tabIndex={!anyVotingOpen ? -1 : undefined}
                          value={String(selectedContestant.id)}
                          onChange={(e) =>
                            setSelectedContestantId(e.target.value)
                          }
                          className="w-full cursor-pointer rounded-2xl border-[1.5px] border-line bg-white px-4 py-3.5 font-sans text-[1.08rem] font-medium text-ink transition-colors focus:border-black focus:outline-none"
                        >
                          {contestants.map((contestant) => (
                            <option
                              key={String(contestant.id)}
                              value={String(contestant.id)}
                            >
                              {contestant.name} · {contestant.title}
                            </option>
                          ))}
                        </select>
                      )}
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
                              disabled={!anyVotingOpen}
                              tabIndex={!anyVotingOpen ? -1 : undefined}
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
                                {formatNaira(bundle * pricePerVoteNaira)}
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
                        disabled={!anyVotingOpen}
                        tabIndex={!anyVotingOpen ? -1 : undefined}
                        value={customValue}
                        onChange={handleCustomChange}
                        placeholder="e.g. 37"
                        className="w-full rounded-2xl border-[1.5px] border-line bg-white px-4 py-3.5 font-sans text-[1.08rem] text-ink placeholder:text-muted/60 transition-colors focus:border-black focus:outline-none"
                      />
                    </div>

                    <div className="mb-[22px] grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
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
                          disabled={!anyVotingOpen}
                          tabIndex={!anyVotingOpen ? -1 : undefined}
                          value={voterName}
                          onChange={(e) => setVoterName(e.target.value)}
                          placeholder="Your full name"
                          autoComplete="name"
                          className="w-full rounded-2xl border-[1.5px] border-line bg-white px-4 py-3.5 font-sans text-[1.08rem] text-ink placeholder:text-muted/60 transition-colors focus:border-black focus:outline-none"
                        />
                      </div>

                      <div>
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
                          disabled={!anyVotingOpen}
                          tabIndex={!anyVotingOpen ? -1 : undefined}
                          value={voterPhone}
                          onChange={(e) => setVoterPhone(e.target.value)}
                          placeholder="e.g. 0803 000 0000"
                          autoComplete="tel"
                          className="w-full rounded-2xl border-[1.5px] border-line bg-white px-4 py-3.5 font-sans text-[1.08rem] text-ink placeholder:text-muted/60 transition-colors focus:border-black focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="mb-[22px]">
                      <label
                        htmlFor="v-email"
                        className="mb-2.5 block text-[0.8rem] font-bold uppercase tracking-[0.22em] text-muted"
                      >
                        Email Address (for Paystack receipt)
                      </label>
                      <input
                        ref={emailInputRef}
                        id="v-email"
                        type="email"
                        required
                        disabled={!anyVotingOpen}
                        tabIndex={!anyVotingOpen ? -1 : undefined}
                        value={voterEmail}
                        onChange={(e) => setVoterEmail(e.target.value)}
                        placeholder="you@example.com"
                        autoComplete="email"
                        className="w-full rounded-2xl border-[1.5px] border-line bg-white px-4 py-3.5 font-sans text-[1.08rem] text-ink placeholder:text-muted/60 transition-colors focus:border-black focus:outline-none"
                      />
                    </div>

                    <div className="mt-1.5 flex flex-col gap-2 border-t-[1.5px] border-dashed border-line pt-5">
                      <div className="flex items-baseline justify-between gap-4 text-[1.08rem] text-muted">
                        <span>
                          {selectedTargetType === "award_nominee"
                            ? "Nominee"
                            : "Contestant"}
                        </span>
                        <span className="text-right font-semibold text-ink">
                          {activeTargetName}
                        </span>
                      </div>
                      <div className="flex items-baseline justify-between gap-4 text-[1.08rem] text-muted">
                        <span>Votes</span>
                        <span className="text-right font-sans font-semibold text-ink tabular-nums">
                          {formatNumber(quantity)} ×{" "}
                          {formatNaira(pricePerVoteNaira)}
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
                      disabled={!anyVotingOpen || isSubmitting}
                      tabIndex={!anyVotingOpen ? -1 : undefined}
                      className="mt-[22px] w-full min-h-[60px] px-5 sm:px-8 py-4 text-[1.05rem] sm:text-[1.25rem]"
                    >
                      {isSubmitting
                        ? "Redirecting to Paystack..."
                        : `Pay & Cast ${formatNumber(quantity)} ${
                            quantity === 1 ? "Vote" : "Votes"
                          } · ${formatNaira(totalAmount)}`}
                    </ShinyButton>
                  </form>
                </div>

                {!anyVotingOpen && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-[28px] bg-white/35 backdrop-blur-[10px]"
                  />
                )}
              </div>
            </Reveal>
          </div>

          {!anyVotingOpen && (
            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-4 sm:p-6">
              <div className="pointer-events-auto w-full max-w-[540px] rounded-[28px] border border-gold/50 bg-black p-7 sm:p-10 text-center text-white shadow-[0_28px_80px_rgba(10,11,13,0.48)]">
                <p className="text-[0.82rem] font-bold uppercase tracking-[0.3em] text-gold">
                  Coming soon
                </p>
                <h3 className="font-display mt-3 text-[clamp(2rem,4vw,3rem)] leading-[1.1] text-white">
                  Voting opens soon
                </h3>
                <p className="mt-4 text-[1.08rem] leading-[1.6] text-white/85">
                  {votingComingSoonMessage}
                </p>
                <div className="mt-7 flex justify-center">
                  <ShinyButton
                    href="/register"
                    onClick={handleRegisterClick}
                    className="min-h-[54px] px-8 py-3.5 text-[1.125rem]"
                  >
                    Register now
                  </ShinyButton>
                </div>
                <p className="mt-5 text-[0.95rem] text-muted-d">
                  Registration and enquiries:{" "}
                  <a
                    href="tel:+2348136820173"
                    className="font-semibold text-gold-hi hover:underline"
                  >
                    0813 682 0173
                  </a>
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
