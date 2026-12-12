"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import Reveal from "@/components/Reveal";
import { FillButton } from "@/components/ui/fill-button";
import { ShinyButton } from "@/components/ui/shiny-button";
import { useLenis } from "@/components/ui/SmoothScroll";
import { useVoting } from "@/components/VotingContext";
import type { PublicAwardCategory } from "@/lib/data/public-site";
import { formatNumber } from "@/lib/format";

export default function Awards({
  categories,
  nomineesPublished,
  nomineesComingSoonMessage,
  votingOpenAwards = false,
  showVoteCounts = true,
  showLeaders = true,
}: {
  categories: PublicAwardCategory[];
  nomineesPublished: boolean;
  nomineesComingSoonMessage: string;
  votingOpenAwards?: boolean;
  showVoteCounts?: boolean;
  showLeaders?: boolean;
}) {
  const router = useRouter();
  const lenis = useLenis();
  const { selectNomineeAndScroll } = useVoting();
  const [openId, setOpenId] = useState<string | null>(null);
  const [lockedNoticeId, setLockedNoticeId] = useState<string | null>(null);
  const [hoverCapable, setHoverCapable] = useState(false);
  const sectionRef = useRef<HTMLElement | null>(null);
  const bodyRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const isLiveCategory = (category: PublicAwardCategory) =>
    nomineesPublished && category.isPublished && category.nominees.length > 0;

  const hasAnyLiveCategory = categories.some(isLiveCategory);
  const hasPartialLocked =
    hasAnyLiveCategory && categories.some((category) => !isLiveCategory(category));

  /* Detect desktop fine-pointer hover capability when motion is enabled */
  useEffect(() => {
    const hoverMq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const motionMq = window.matchMedia("(prefers-reduced-motion: reduce)");

    const update = () => {
      setHoverCapable(hoverMq.matches && !motionMq.matches);
    };

    const rafId = window.requestAnimationFrame(update);
    hoverMq.addEventListener("change", update);
    motionMq.addEventListener("change", update);

    return () => {
      window.cancelAnimationFrame(rafId);
      hoverMq.removeEventListener("change", update);
      motionMq.removeEventListener("change", update);
    };
  }, []);

  /* Animate max-height smoothly when the active published category changes or resizes */
  useEffect(() => {
    const syncHeights = () => {
      for (const category of categories) {
        const body = bodyRefs.current[category.id];
        if (!body) continue;
        const canExpand =
          nomineesPublished &&
          category.isPublished &&
          category.nominees.length > 0;
        body.style.maxHeight =
          canExpand && openId === category.id ? `${body.scrollHeight}px` : "0px";
      }
    };

    syncHeights();
    window.addEventListener("resize", syncHeights, { passive: true });
    return () => window.removeEventListener("resize", syncHeights);
  }, [categories, nomineesPublished, openId]);

  /* Collapse any open category once the awards section leaves the viewport */
  useEffect(() => {
    const section = sectionRef.current;
    if (!section || !("IntersectionObserver" in window)) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) {
            setOpenId(null);
            setLockedNoticeId(null);
          }
        }
      },
      { threshold: 0 }
    );

    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  const handleToggle = (category: PublicAwardCategory) => {
    if (!isLiveCategory(category)) {
      setOpenId(null);
      setLockedNoticeId((prev) =>
        prev === category.id ? null : category.id
      );
      return;
    }

    setLockedNoticeId(null);
    setOpenId((prev) => (prev === category.id ? null : category.id));
  };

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

  const handleSeeCategoriesClick = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>) => {
      const target = document.querySelector<HTMLElement>("#awards-categories");
      if (!target) return;

      e.preventDefault();
      if (lenis) {
        lenis.scrollTo(target, { offset: -96, duration: 1 });
      } else {
        const reduced = window.matchMedia?.(
          "(prefers-reduced-motion: reduce)"
        )?.matches;
        target.scrollIntoView({
          behavior: reduced ? "auto" : "smooth",
          block: "start",
        });
      }
    },
    [lenis]
  );

  return (
    <section
      ref={sectionRef}
      id="awards"
      className="relative z-[1] bg-black text-white py-[72px] md:py-[110px] scroll-mt-20"
    >
      <div className="mx-auto max-w-[1280px] px-6">
        <Reveal className="mx-auto max-w-[820px] text-center mb-[52px]">
          <p className="text-[0.82rem] font-bold uppercase tracking-[0.3em] text-gold">
            On the Night
          </p>
          <h2 className="font-display text-[clamp(2.7rem,5.6vw,4.4rem)] leading-[1.1] text-white mt-3.5">
            The Icon Awards
          </h2>
        </Reveal>

        {!hasAnyLiveCategory && (
          <>
            <p className="sr-only">
              Award nominees have not been announced yet. Category titles are
              listed below, and registration is open for contestants and award
              nominees.
            </p>

            <Reveal className="mx-auto mb-14 max-w-[640px]">
              <div className="rounded-[28px] border border-gold/55 bg-panel p-7 sm:p-10 text-center text-white shadow-[0_28px_80px_rgba(0,0,0,0.72)]">
                <p className="text-[0.82rem] font-bold uppercase tracking-[0.3em] text-gold">
                  Award night
                </p>
                <h3 className="font-display mt-3 text-[clamp(2rem,4vw,3rem)] leading-[1.1] text-white">
                  Nominees coming soon
                </h3>
                <p className="mt-4 text-[1.05rem] leading-[1.6] text-white/85">
                  {nomineesComingSoonMessage}
                </p>
                <div className="mt-7 flex flex-wrap items-center justify-center gap-3.5">
                  <ShinyButton
                    href="/register"
                    onClick={handleRegisterClick}
                    className="min-h-[54px] px-8 py-3.5 text-[1.1rem]"
                  >
                    Register now
                  </ShinyButton>
                  <FillButton
                    href="#awards-categories"
                    direction="up"
                    onClick={handleSeeCategoriesClick}
                    className="min-h-[54px] border-white/45 bg-transparent px-7 py-3.5 text-[1.05rem] font-semibold text-white hover:border-white"
                    fillClassName="bg-white text-black"
                  >
                    See the categories
                  </FillButton>
                </div>
              </div>
            </Reveal>
          </>
        )}

        <Reveal>
          <div
            id="awards-categories"
            className="mx-auto max-w-[920px] scroll-mt-28"
          >
            {hasPartialLocked && (
              <p className="mb-6 rounded-2xl border border-gold/35 bg-panel px-5 py-3.5 text-center text-[0.95rem] text-muted-d">
                Published categories expand below. Remaining categories will
                unlock as nominees are confirmed.
              </p>
            )}

            {categories.map((category) => {
              const live = isLiveCategory(category);
              const isOpen = live && openId === category.id;
              const isLockedNoticeOpen = !live && lockedNoticeId === category.id;
              const bodyId = `aw-body-${category.id}`;

              return (
                <div
                  key={category.id}
                  onMouseEnter={
                    live && hoverCapable ? () => setOpenId(category.id) : undefined
                  }
                  onMouseLeave={
                    live && hoverCapable ? () => setOpenId(null) : undefined
                  }
                  className="border-b border-line-d first:border-t first:border-line-d"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={live ? bodyId : undefined}
                    onClick={() => handleToggle(category)}
                    className="grid w-full cursor-pointer grid-cols-[1fr_auto_auto] items-center gap-x-4 gap-y-2.5 px-1 py-[26px] sm:gap-x-7 sm:py-[30px] text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                  >
                    <h3 className="font-display text-[clamp(1.5rem,3vw,2rem)] leading-[1.15] text-white">
                      {category.title}
                    </h3>
                    <span
                      className={`font-sans text-[0.85rem] font-bold uppercase tracking-[0.2em] whitespace-nowrap ${
                        live ? "text-gold" : "text-gold/75"
                      }`}
                    >
                      {live
                        ? `${category.nominees.length} ${
                            category.nominees.length === 1
                              ? "Nominee"
                              : "Nominees"
                          }`
                        : "Coming soon"}
                    </span>
                    <span
                      aria-hidden="true"
                      className={`grid place-items-center text-gold transition-transform duration-[450ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                        !live ? "opacity-35" : isOpen ? "rotate-180" : "rotate-0"
                      }`}
                    >
                      <svg
                        width="22"
                        height="22"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M6 9l6 6 6-6" />
                      </svg>
                    </span>
                  </button>

                  {isLockedNoticeOpen && (
                    <div className="mb-5 rounded-2xl border border-gold/30 bg-panel px-4 py-3.5 text-[0.95rem] text-muted-d flex flex-wrap items-center justify-between gap-3">
                      <span>
                        Nominees for{" "}
                        <strong className="font-semibold text-white">
                          {category.title}
                        </strong>{" "}
                        will be revealed soon.
                      </span>
                      <a
                        href="/register"
                        onClick={handleRegisterClick}
                        className="text-sm font-bold text-gold-hi hover:underline"
                      >
                        Register as a nominee
                      </a>
                    </div>
                  )}

                  {live && (
                    <div
                      id={bodyId}
                      ref={(el) => {
                        bodyRefs.current[category.id] = el;
                      }}
                      style={{ maxHeight: "0px" }}
                      className="overflow-hidden transition-[max-height] duration-[550ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
                    >
                      <div className="flex flex-wrap gap-[18px] px-1 pt-1 pb-9">
                        {category.nominees.map((nominee, idx) => (
                          <div key={nominee.id} className="w-[132px]">
                            <div
                              style={{
                                transitionDelay: isOpen
                                  ? `${idx * 60}ms`
                                  : "0ms",
                              }}
                              className={`relative h-[165px] w-[132px] overflow-hidden rounded-[14px] bg-panel2 transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none motion-reduce:translate-y-0 ${
                                votingOpenAwards && showLeaders && nominee.isLeader
                                  ? "ring-2 ring-gold"
                                  : ""
                              } ${
                                isOpen
                                  ? "translate-y-0 opacity-100"
                                  : "translate-y-[26px] opacity-0"
                              }`}
                            >
                              <Image
                                src={nominee.img}
                                alt={`Nominee portrait for ${nominee.name}`}
                                fill
                                sizes="132px"
                                className="object-cover object-top"
                              />
                              {votingOpenAwards && showLeaders && nominee.isLeader && (
                                <span className="absolute top-2 left-2 rounded-full border border-gold/80 bg-black/90 px-2.5 py-0.5 text-[0.65rem] font-bold uppercase tracking-[0.14em] text-gold-hi">
                                  Leading
                                </span>
                              )}
                            </div>
                            <div className="mt-3 font-sans text-[1rem] font-semibold leading-[1.3] text-white">
                              {nominee.name}
                            </div>
                            {nominee.shortLine && (
                              <p className="mt-0.5 text-[0.82rem] text-muted-d">
                                {nominee.shortLine}
                              </p>
                            )}
                            {votingOpenAwards &&
                              showVoteCounts &&
                              typeof nominee.votes === "number" && (
                                <p className="mt-1 text-xs text-gold-hi tabular-nums font-semibold">
                                  {formatNumber(nominee.votes)}{" "}
                                  {nominee.votes === 1 ? "vote" : "votes"}
                                </p>
                              )}
                            {votingOpenAwards && (
                              <button
                                type="button"
                                onClick={() => selectNomineeAndScroll(nominee.id)}
                                className="mt-2.5 w-full cursor-pointer rounded-full border border-gold/60 bg-gold/15 py-1.5 text-xs font-bold text-gold-hi hover:bg-gold hover:text-black transition-colors"
                              >
                                Vote
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
