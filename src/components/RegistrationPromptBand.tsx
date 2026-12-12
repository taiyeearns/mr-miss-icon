"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { HeroGrainBackdrop } from "@/components/GrainHeroSection";
import { ShinyButton } from "@/components/ui/shiny-button";
import { useIsRegisteredInBrowser } from "@/lib/use-registration-flag";

export default function RegistrationPromptBand() {
  const isRegistered = useIsRegisteredInBrowser();
  const router = useRouter();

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
      aria-label="Registration call to action"
      className="relative z-[1] w-full overflow-hidden border-y border-gold/25 bg-black py-14 md:py-20 text-white"
    >
      <HeroGrainBackdrop variant="section" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[1] bg-black/35"
      />

      <div className="relative z-[2] mx-auto flex max-w-[1280px] flex-col items-start justify-between gap-6 px-6 md:flex-row md:items-center">
        {isRegistered ? (
          <div>
            <p className="text-[0.8rem] font-bold uppercase tracking-[0.28em] text-gold">
              Icons @ UNIBEN · Confirmed
            </p>
            <h2 className="font-display mt-2 text-[clamp(2rem,4vw,3rem)] leading-[1.1] text-gold-hi">
              You are registered.
            </h2>
            <p className="mt-2 text-[1.1rem] text-muted-d">
              Watch out for the next announcement.
            </p>
          </div>
        ) : (
          <>
            <div className="max-w-[700px]">
              <h2 className="font-display text-[clamp(2rem,4.2vw,3.1rem)] leading-[1.1] text-gold-hi">
                Want to be on this stage
              </h2>
              <p className="mt-2.5 text-[1.125rem] leading-[1.55] text-white/90">
                Entries are open for aspiring contestants and Icon Award
                nominees.
              </p>
            </div>

            <div className="shrink-0">
              <ShinyButton
                href="/register"
                onClick={handleRegisterClick}
                className="min-h-[56px] px-8 py-3.5 text-[1.15rem]"
              >
                Register now
              </ShinyButton>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
