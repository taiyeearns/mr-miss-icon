"use client";

import Image from "next/image";
import { useCallback } from "react";
import { useLenis } from "@/components/ui/SmoothScroll";
import { SOCIAL_ITEMS, SocialIcon } from "@/components/SocialIcons";

const EXPLORE_LINKS = [
  { label: "Contestants", href: "#contestants" },
  { label: "Vote", href: "#vote" },
  { label: "Awards", href: "#awards" },
  { label: "Tickets", href: "#tickets" },
] as const;

export default function Footer() {
  const lenis = useLenis();

  const handleAnchorClick = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
      if (!href.startsWith("#")) return;
      const target = document.querySelector<HTMLElement>(href);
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

  return (
    <footer className="relative z-[1] bg-black text-white border-t border-line-d pt-20 pb-10">
      <div className="mx-auto max-w-[1280px] px-6">
        <div className="grid gap-12 md:grid-cols-[1.4fr_0.8fr_1fr]">
          {/* Brand column */}
          <div>
            <Image
              src="/images/logo-lockup.webp"
              alt="Mr & Miss ICON logo"
              width={1517}
              height={776}
              className="h-[92px] w-auto object-contain mix-blend-screen"
            />
            <p className="mt-4 text-[0.78rem] font-bold uppercase tracking-[0.26em] text-gold">
              ICON.CO · FIRST EDITION · UNIBEN
            </p>
            <p className="mt-4 max-w-[34ch] text-[1.05rem] leading-[1.6] text-muted-d">
              A pageant &amp; award night by ICON.CO, in collaboration with all
              University of Benin faculties. Winners stand a chance to win
              amazing prizes.
            </p>
          </div>

          {/* Explore column */}
          <div>
            <h3 className="font-sans text-sm font-bold uppercase tracking-[0.22em] text-white mb-5">
              Explore
            </h3>
            <ul className="space-y-3 text-[1.05rem]">
              {EXPLORE_LINKS.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    onClick={(e) => handleAnchorClick(e, link.href)}
                    className="text-muted-d hover:text-gold-hi transition-colors"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact column */}
          <div>
            <h3 className="font-sans text-sm font-bold uppercase tracking-[0.22em] text-white mb-5">
              Contact
            </h3>
            <div className="space-y-2 text-[1.05rem]">
              <p>
                <a
                  href="tel:+2348136820173"
                  className="text-white font-semibold hover:text-gold-hi transition-colors"
                >
                  0813 682 0173 · Registration &amp; Enquiries
                </a>
              </p>
              <p className="text-muted-d">
                Host: ICON.CO
                <br />
                University of Benin, Benin City
              </p>
            </div>

            <div className="mt-6 flex items-center gap-3">
              {SOCIAL_ITEMS.map((social) => (
                <a
                  key={social.platform}
                  href={social.href}
                  onClick={(e) => handleAnchorClick(e, social.href)}
                  aria-label={social.label}
                  className="flex size-10 items-center justify-center rounded-full border border-line-d text-white hover:border-gold hover:text-gold transition-colors"
                >
                  <SocialIcon platform={social.platform} />
                </a>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-14 border-t border-line-d pt-8 text-center text-sm text-muted-d">
          © 2026 ICON.CO · Mr &amp; Miss ICON, Icons @ UNIBEN. All rights
          reserved.
        </div>
      </div>
    </footer>
  );
}
