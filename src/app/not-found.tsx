import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { HeroGrainBackdrop } from "@/components/GrainHeroSection";
import { FillButton } from "@/components/ui/fill-button";
import { ShinyButton } from "@/components/ui/shiny-button";

export const metadata: Metadata = {
  title: "404 · Page Not Found | Mr & Miss ICON 2026",
  description:
    "The page you requested could not be found on Mr & Miss ICON 2026.",
};

export default function NotFound() {
  return (
    <main className="relative flex min-h-screen flex-col justify-between overflow-hidden bg-black px-6 py-10 text-white">
      <HeroGrainBackdrop variant="section" />

      <header className="relative z-10 mx-auto flex w-full max-w-[1280px] items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-3 text-white no-underline transition-opacity hover:opacity-85"
        >
          <span className="relative block size-9 overflow-hidden rounded-full border border-gold/40 bg-panel">
            <Image
              src="/images/icon-mark.webp"
              alt="ICON.CO mark"
              fill
              sizes="36px"
              className="object-cover"
            />
          </span>
          <span className="font-display text-lg tracking-wide text-white">
            Mr &amp; Miss ICON
          </span>
        </Link>

        <Link
          href="/"
          className="inline-flex items-center rounded-full border border-white/25 bg-white/10 px-5 py-2 text-xs font-bold uppercase tracking-[0.18em] text-white transition-colors hover:border-gold hover:text-gold-hi"
        >
          Home
        </Link>
      </header>

      <section className="relative z-10 mx-auto my-12 w-full max-w-[660px]">
        <div className="rounded-[28px] border border-gold/45 bg-black/80 p-8 text-center shadow-[0_28px_80px_rgba(0,0,0,0.68)] backdrop-blur-md sm:p-12">
          <p className="text-[0.82rem] font-bold uppercase tracking-[0.3em] text-gold">
            Error 404 · Offstage
          </p>

          <p
            aria-hidden="true"
            className="mt-4 font-sans text-[clamp(4.4rem,12vw,7.2rem)] font-black leading-none tracking-[-0.04em] text-white tabular-nums"
          >
            404
          </p>

          <h1 className="font-display mt-3 text-[clamp(2rem,4.5vw,3rem)] leading-[1.1] text-white">
            This page is not on the stage
          </h1>

          <p className="mx-auto mt-4 max-w-[44ch] text-[1.06rem] leading-[1.6] text-white/75">
            The link you followed may have moved or no longer exists. Step back
            to the Mr &amp; Miss ICON 2026 homepage at UNIBEN.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
            <ShinyButton
              href="/"
              className="min-h-[54px] px-8 py-3.5 text-[1.05rem]"
            >
              Back to home
            </ShinyButton>

            <FillButton
              href="/register"
              direction="up"
              className="min-h-[54px] border-white/45 bg-transparent px-7 py-3.5 text-[1.02rem] font-semibold text-white hover:border-white"
              fillClassName="bg-white text-black"
            >
              Register now
            </FillButton>
          </div>

          <div className="mt-6">
            <Link
              href="/contestants"
              className="text-sm font-bold text-gold-hi underline decoration-gold/50 underline-offset-4 transition-colors hover:text-white"
            >
              Browse contestants &rarr;
            </Link>
          </div>
        </div>
      </section>

      <footer className="relative z-10 mx-auto w-full max-w-[1280px] text-center text-xs tracking-[0.16em] text-white/50 uppercase">
        ICON.CO · University of Benin · Benin City
      </footer>
    </main>
  );
}
