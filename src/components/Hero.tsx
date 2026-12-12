"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef } from "react";
import { HeroGrainBackdrop } from "@/components/GrainHeroSection";
import Stats from "@/components/Stats";
import { FillButton } from "@/components/ui/fill-button";
import { ShinyButton } from "@/components/ui/shiny-button";
import { useLenis } from "@/components/ui/SmoothScroll";
import type { PublicStatsData } from "@/lib/data/public-site";

export default function Hero({ stats }: { stats?: PublicStatsData }) {
  const lenis = useLenis();
  const router = useRouter();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const photoRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let rafId = 0;
    let ticking = false;

    const resetTransforms = () => {
      if (photoRef.current) {
        photoRef.current.style.transform = "translate3d(0, 0, 0) scale(1.18)";
      }
      if (contentRef.current) {
        contentRef.current.style.transform = "translate3d(0, 0, 0)";
      }
    };

    const updateParallax = () => {
      ticking = false;
      rafId = 0;

      if (mediaQuery.matches) {
        resetTransforms();
        return;
      }

      const panel = panelRef.current;
      const photo = photoRef.current;
      const content = contentRef.current;
      if (!panel || !photo || !content) return;

      const rect = panel.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > window.innerHeight) return;

      const progress = Math.max(
        0,
        Math.min(
          1,
          (window.innerHeight - rect.top) / (window.innerHeight + rect.height)
        )
      );
      const offset = progress - 0.5;
      const photoY = (offset * 110).toFixed(1);
      const contentY = (offset * -60).toFixed(1);

      photo.style.transform = `translate3d(0, ${photoY}px, 0) scale(1.18)`;
      content.style.transform = `translate3d(0, ${contentY}px, 0)`;
    };

    const scheduleParallax = () => {
      if (mediaQuery.matches || ticking) return;
      ticking = true;
      rafId = window.requestAnimationFrame(updateParallax);
    };

    const handleMotionChange = () => {
      if (mediaQuery.matches) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        ticking = false;
        resetTransforms();
      } else {
        updateParallax();
      }
    };

    handleMotionChange();
    window.addEventListener("scroll", scheduleParallax, { passive: true });
    window.addEventListener("resize", scheduleParallax, { passive: true });
    mediaQuery.addEventListener("change", handleMotionChange);

    return () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
      window.removeEventListener("scroll", scheduleParallax);
      window.removeEventListener("resize", scheduleParallax);
      mediaQuery.removeEventListener("change", handleMotionChange);
    };
  }, []);

  const handleSectionClick = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>, selector: string) => {
      const target = document.querySelector<HTMLElement>(selector);
      if (!target) return;

      e.preventDefault();
      if (lenis) {
        lenis.scrollTo(target, { offset: -80, duration: 1.2 });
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
      id="top"
      className="relative overflow-hidden pt-[104px] pb-0 text-white"
    >
      <HeroGrainBackdrop />
      <div className="relative z-[1] mx-auto max-w-[1280px] px-6">
        <div
          ref={panelRef}
          className="relative flex min-h-[min(80svh,780px)] flex-col justify-end overflow-hidden rounded-[28px] bg-panel"
        >
          <div className="pointer-events-none absolute inset-0 z-[1] overflow-hidden">
            <div
              ref={photoRef}
              className="absolute inset-0 will-change-transform"
              style={{ transform: "translate3d(0, 0, 0) scale(1.18)" }}
            >
              <Image
                src="/images/hero-auditorium.jpg"
                alt="Wide angled auditorium view over silhouetted audience heads toward the illuminated stage where crowned Mr and Miss ICON winners stand flanked by finalists"
                fill
                priority
                sizes="(max-width: 1280px) 100vw, 1280px"
                className="object-cover object-[50%_38%]"
              />
            </div>
            <div
              aria-hidden="true"
              className="absolute inset-0 z-[2]"
              style={{
                background:
                  "linear-gradient(0deg, rgba(5,5,7,0.94) 0%, rgba(5,5,7,0.68) 28%, rgba(5,5,7,0.22) 56%, rgba(5,5,7,0.36) 100%)",
              }}
            />
          </div>

          <div
            ref={contentRef}
            className="relative z-[3] w-full p-[clamp(28px,5vw,64px)] will-change-transform"
          >
            <h1 className="font-display max-w-[14ch] text-[clamp(3.4rem,9vw,7.4rem)] leading-[1.12] tracking-normal text-white">
              Mr &amp; Miss ICON 2026
            </h1>

            <div className="mt-9 flex flex-wrap items-center gap-3.5">
              <ShinyButton
                href="#vote"
                onClick={(e) => handleSectionClick(e, "#vote")}
                className="min-h-[62px] px-9 py-4 text-[1.25rem]"
              >
                Vote Now
              </ShinyButton>
              <FillButton
                href="/register"
                direction="up"
                onClick={handleRegisterClick}
                className="min-h-[56px] sm:min-h-[62px] max-w-full border-white/45 bg-black/25 px-8 sm:px-9 py-3.5 sm:py-4 text-[1.15rem] sm:text-[1.25rem] text-white backdrop-blur-xs hover:border-white"
                fillClassName="bg-white text-black"
              >
                Register
              </FillButton>
            </div>
          </div>
        </div>

        <Stats stats={stats} />
      </div>
    </section>
  );
}
