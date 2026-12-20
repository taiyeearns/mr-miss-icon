"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { SOCIAL_ITEMS, SocialIcon } from "@/components/SocialIcons";
import HalftoneWordmarkFooter from "@/components/ui/halftone-wordmark-footer";
import { useLenis } from "@/components/ui/SmoothScroll";

const EXPLORE_LINKS = [
  { label: "Register", href: "/register" },
  { label: "Contestants", href: "#contestants" },
  { label: "Vote", href: "#vote" },
  // Temporarily hidden while Awards and Tickets sections are commented out:
  // { label: "Awards", href: "#awards" },
  // { label: "Tickets", href: "#tickets" },
] as const;

const LINK_UNDERLINE_CLASS =
  "relative inline-block after:absolute after:left-0 after:bottom-0 after:h-px after:w-full after:origin-left after:scale-x-0 after:bg-current after:transition-transform after:duration-300 hover:after:scale-x-100 motion-reduce:after:transition-none";

export default function Footer() {
  const lenis = useLenis();
  const router = useRouter();

  const handleAnchorClick = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
      if (!href.startsWith("#")) {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
          return;
        }
        e.preventDefault();
        router.push(href);
        return;
      }
      const target = document.querySelector<HTMLElement>(href);
      if (!target) {
        e.preventDefault();
        router.push(`/${href}`);
        return;
      }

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
    [lenis, router]
  );

  const handleBackToTop = useCallback(() => {
    if (lenis) {
      lenis.scrollTo(0, { duration: 1.2 });
    } else {
      const reduced = window.matchMedia?.(
        "(prefers-reduced-motion: reduce)"
      )?.matches;
      window.scrollTo({
        top: 0,
        behavior: reduced ? "auto" : "smooth",
      });
    }
  }, [lenis]);

  return (
    <HalftoneWordmarkFooter
      wordmark="ICON 2026"
      dotGap={6}
      radius={88}
      crop={0.2}
      grain={0.45}
      fontWeight={900}
      className="border-t border-line-d pt-20 pb-[clamp(115px,18vw,300px)]"
    >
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
                    className={`text-muted-d hover:text-gold-hi transition-colors ${LINK_UNDERLINE_CLASS}`}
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
                  className={`text-white font-semibold hover:text-gold-hi transition-colors ${LINK_UNDERLINE_CLASS}`}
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
                  className="flex size-10 items-center justify-center rounded-full border border-line-d bg-black/40 text-white hover:border-gold hover:text-gold transition-colors"
                >
                  <SocialIcon platform={social.platform} />
                </a>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-14 flex flex-col items-center justify-between gap-4 border-t border-line-d pt-8 text-sm text-muted-d sm:flex-row">
          <p className="text-center sm:text-left">
            © 2026 ICON.CO · Mr &amp; Miss ICON, Icons @ UNIBEN. All rights
            reserved.
          </p>
          <button
            type="button"
            onClick={handleBackToTop}
            className={`cursor-pointer font-sans text-sm font-bold uppercase tracking-[0.18em] text-gold hover:text-gold-hi transition-colors ${LINK_UNDERLINE_CLASS}`}
          >
            Back to top ↑
          </button>
        </div>
      </div>
    </HalftoneWordmarkFooter>
  );
}
