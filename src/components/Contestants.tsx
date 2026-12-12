"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Reveal from "@/components/Reveal";
import { FillButton } from "@/components/ui/fill-button";
import { ShinyButton } from "@/components/ui/shiny-button";
import { useVoting, type PublicContestant } from "@/components/VotingContext";
import { formatNumber } from "@/lib/format";

function shuffleList<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export default function Contestants() {
  const {
    contestants,
    votingOpen,
    showVoteCounts,
    showLeaders,
    selectContestantAndScroll,
  } = useVoting();
  const router = useRouter();

  const [shuffledIds, setShuffledIds] = useState<string[] | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const transitionTimerRef = useRef<number | null>(null);

  const orderedContestants = useMemo(() => {
    if (!votingOpen) {
      return contestants.slice(0, 1);
    }
    if (!shuffledIds) {
      return contestants;
    }
    const byId = new Map<string, PublicContestant>();
    for (const c of contestants) {
      byId.set(String(c.id), c);
    }
    const ordered = shuffledIds
      .map((id) => byId.get(id))
      .filter((item): item is PublicContestant => Boolean(item));
    return ordered.length > 0 ? ordered : contestants;
  }, [contestants, shuffledIds, votingOpen]);

  /* Randomize spotlight order cleanly after client mount */
  useEffect(() => {
    if (!votingOpen || contestants.length <= 1) return;
    const rafId = window.requestAnimationFrame(() => {
      const randomized = shuffleList(contestants).map((c) => String(c.id));
      setShuffledIds(randomized);
      setActiveIndex(0);
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [contestants, votingOpen]);

  const transitionToIndex = useCallback(
    (nextIdx: number) => {
      if (orderedContestants.length <= 1) return;
      const wrapped =
        ((nextIdx % orderedContestants.length) + orderedContestants.length) %
        orderedContestants.length;

      const reduced = window.matchMedia?.(
        "(prefers-reduced-motion: reduce)"
      )?.matches;
      if (reduced) {
        setActiveIndex(wrapped);
        return;
      }

      if (transitionTimerRef.current) {
        window.clearTimeout(transitionTimerRef.current);
      }
      setIsTransitioning(true);
      transitionTimerRef.current = window.setTimeout(() => {
        setActiveIndex(wrapped);
        setIsTransitioning(false);
      }, 280);
    },
    [orderedContestants.length]
  );

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current) {
        window.clearTimeout(transitionTimerRef.current);
      }
    };
  }, []);

  /* Auto-advance with smooth fade + scale transition unless hovered/reduced-motion */
  useEffect(() => {
    if (!votingOpen || orderedContestants.length <= 1 || isPaused) return;
    if (
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true
    ) {
      return;
    }

    const intervalId = window.setInterval(() => {
      transitionToIndex(activeIndex + 1);
    }, 4200);

    return () => window.clearInterval(intervalId);
  }, [
    votingOpen,
    orderedContestants.length,
    isPaused,
    activeIndex,
    transitionToIndex,
  ]);

  const safeIndex =
    orderedContestants.length > 0 ? activeIndex % orderedContestants.length : 0;
  const activeContestant = orderedContestants[safeIndex] ?? contestants[0];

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

  return (
    <section
      id="contestants"
      className="relative z-[1] bg-white text-ink py-[72px] md:py-[110px] scroll-mt-20"
    >
      <div className="mx-auto max-w-[1280px] px-6">
        <Reveal className="mx-auto max-w-[760px] text-center mb-[48px]">
          <p className="text-[0.82rem] font-bold uppercase tracking-[0.3em] text-gold-deep">
            Class of 2026
          </p>
          <h2 className="font-display text-[clamp(2.7rem,5.6vw,4.4rem)] leading-[1.1] text-ink mt-3.5">
            Meet the contestants
          </h2>
        </Reveal>

        {!votingOpen && (
          <p className="sr-only">
            Voting is not open yet and registration is open. Contestants will be
            revealed soon.
          </p>
        )}

        <div className="relative">
          {!votingOpen ? (
            <div className="relative flex min-h-[460px] items-center justify-center">
              {activeContestant && (
                <div
                  inert
                  aria-hidden="true"
                  className="pointer-events-none mx-auto w-full max-w-[400px] select-none"
                >
                  <article className="flex flex-col rounded-[24px] border border-line bg-white p-3.5 pb-6">
                    <div className="relative aspect-[3/4] w-full overflow-hidden rounded-[16px] bg-soft">
                      <Image
                        src={activeContestant.img}
                        alt=""
                        fill
                        sizes="400px"
                        className="object-cover object-top blur-[12px] scale-[1.06]"
                      />
                    </div>
                    <div className="px-2.5 pt-5 text-center blur-[8px] opacity-65">
                      <span className="text-[0.78rem] font-bold uppercase tracking-[0.26em] text-gold-deep">
                        {activeContestant.title}
                      </span>
                      <h3 className="font-display mt-2 text-[1.6rem] leading-[1.12] text-ink">
                        {activeContestant.name}
                      </h3>
                    </div>
                  </article>
                </div>
              )}

              <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center px-4">
                <div className="pointer-events-auto w-full max-w-[640px] rounded-[28px] border border-gold/50 bg-black px-6 py-7 sm:px-9 sm:py-9 text-center text-white shadow-[0_24px_70px_rgba(10,11,13,0.48)]">
                  <p className="text-[0.8rem] font-bold uppercase tracking-[0.28em] text-gold">
                    Class of 2026
                  </p>
                  <p className="font-display mt-2.5 text-[clamp(1.45rem,3vw,2.05rem)] leading-[1.2] text-white">
                    Contestants will be revealed soon. Think you belong on the
                    Class of 2026 stage? Register to compete.
                  </p>
                  <div className="mt-5 flex justify-center">
                    <ShinyButton
                      href="/register"
                      onClick={handleRegisterClick}
                      className="min-h-[50px] px-7 py-2.5 text-[1.05rem]"
                    >
                      Register now
                    </ShinyButton>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="mx-auto flex max-w-[420px] flex-col items-center">
              {/* Single Centered Fade + Scale Carousel Card */}
              {activeContestant && (
                <article
                  onMouseEnter={() => setIsPaused(true)}
                  onMouseLeave={() => setIsPaused(false)}
                  onFocusCapture={() => setIsPaused(true)}
                  onBlurCapture={() => setIsPaused(false)}
                  className={`group w-full rounded-[24px] border bg-white p-3.5 pb-6 transition-[opacity,transform,border-color,box-shadow] duration-300 ease-out hover:-translate-y-1.5 hover:border-gold hover:shadow-[0_24px_60px_rgba(10,11,13,0.12)] motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${
                    isTransitioning
                      ? "opacity-0 scale-[0.95]"
                      : "opacity-100 scale-100"
                  } ${
                    showLeaders && activeContestant.isLeader
                      ? "border-gold/80"
                      : "border-line"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => selectContestantAndScroll(activeContestant.id)}
                    aria-label={`Vote for ${activeContestant.name}`}
                    className="relative block aspect-[3/4] w-full cursor-pointer overflow-hidden rounded-[16px] bg-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                  >
                    <Image
                      src={activeContestant.img}
                      alt={activeContestant.alt}
                      fill
                      sizes="420px"
                      className="object-cover object-top transition-transform duration-500 ease-out group-hover:scale-[1.05] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                    />
                    {showLeaders && activeContestant.isLeader && (
                      <span className="absolute top-3.5 left-3.5 rounded-full border border-gold/80 bg-black/90 px-3 py-1 text-[0.7rem] font-bold uppercase tracking-[0.18em] text-gold-hi shadow-sm">
                        Leading
                      </span>
                    )}
                  </button>

                  <div className="px-2.5 pt-5 text-center">
                    <span className="text-[0.78rem] font-bold uppercase tracking-[0.26em] text-gold-deep">
                      {activeContestant.title}
                    </span>
                    <h3 className="font-display mt-2 text-[1.75rem] leading-[1.12] text-ink">
                      {activeContestant.name}
                    </h3>

                    {showVoteCounts &&
                      typeof activeContestant.votes === "number" && (
                        <p className="mt-2 text-[1rem] text-muted tabular-nums">
                          <strong className="font-bold text-ink">
                            {formatNumber(activeContestant.votes)}
                          </strong>{" "}
                          {activeContestant.votes === 1 ? "vote" : "votes"}
                        </p>
                      )}

                    <div className="mt-5">
                      <FillButton
                        type="button"
                        direction="up"
                        onClick={() =>
                          selectContestantAndScroll(activeContestant.id)
                        }
                        aria-label={`Vote for ${activeContestant.name}`}
                        className="min-h-[52px] w-full border-black bg-black px-6 py-3 text-[1.08rem] font-bold text-white hover:border-gold active:scale-[0.98]"
                        fillClassName="bg-gold text-white font-bold"
                      >
                        Vote
                      </FillButton>
                    </div>
                  </div>
                </article>
              )}

              {/* Simple View All Contestants Button */}
              <div className="mt-8 flex justify-center">
                <ShinyButton
                  href="/contestants"
                  onClick={(e: React.MouseEvent<HTMLAnchorElement>) => {
                    if (
                      e.metaKey ||
                      e.ctrlKey ||
                      e.shiftKey ||
                      e.altKey ||
                      e.button !== 0
                    ) {
                      return;
                    }
                    e.preventDefault();
                    router.push("/contestants");
                  }}
                  className="min-h-[52px] px-8 py-3 text-[1.05rem]"
                >
                  View all contestants
                </ShinyButton>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
