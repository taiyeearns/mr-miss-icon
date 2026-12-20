"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import gsap from "gsap";
import { SOCIAL_ITEMS, SocialIcon } from "@/components/SocialIcons";
import { ShinyButton } from "@/components/ui/shiny-button";
import { useLenis } from "@/components/ui/SmoothScroll";
import { MENU_STATE_EVENT } from "@/lib/use-registration-flag";

export const NAV_LINKS = [
  { label: "Home", href: "#top" },
  { label: "Contestants", href: "#contestants" },
  { label: "Vote", href: "#vote" },
  // Temporarily hidden while Awards and Tickets sections are commented out:
  // { label: "Awards", href: "#awards" },
  // { label: "Tickets", href: "#tickets" },
] as const;

export const MOBILE_NAV_LINKS = [
  { label: "Register", href: "/register" },
  ...NAV_LINKS,
] as const;

/* Clip paths adapted from supplied Luxora Navbar */
const CLIPS = {
  bottom: {
    closedInitial: "polygon(0% 100%, 100% 100%, 100% 100%, 0% 100%)",
    open: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)",
    closedFinal: "polygon(0% 0%, 100% 0%, 100% 0%, 0% 0%)",
  },
};

/* Character-split hover link from supplied Navbar */
function NavLinkHover({
  label,
  href,
  tabIndex,
  isActive,
  onClick,
}: {
  label: string;
  href: string;
  tabIndex: number;
  isActive: boolean;
  onClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
}) {
  return (
    <a
      href={href}
      tabIndex={tabIndex}
      aria-current={isActive ? "location" : undefined}
      onClick={onClick}
      className={`group/link-hover inline-block font-display transition-colors no-underline py-1 ${
        isActive
          ? "text-gold-hi"
          : "text-white hover:text-gold-hi focus-visible:text-gold-hi"
      }`}
    >
      <span className="sr-only">{label}</span>
      <span
        aria-hidden="true"
        className="relative inline-block overflow-hidden align-middle leading-[1.12]"
      >
        {[...label].map((char, index) => (
          <span
            key={index}
            className="relative inline-block whitespace-pre transition-transform duration-500 ease-[cubic-bezier(0.625,0.05,0,1)] motion-reduce:transition-none motion-reduce:group-hover/link-hover:translate-y-0 group-hover/link-hover:-translate-y-[1.2em] group-focus-visible/link-hover:-translate-y-[1.2em]"
            style={{
              textShadow: "0 1.2em currentColor",
              transitionDelay: `${index * 0.015}s`,
            }}
          >
            {char === " " ? "\u00A0" : char}
          </span>
        ))}
      </span>
    </a>
  );
}

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),[tabindex]:not([tabindex="-1"])';

interface NavbarHeaderSlotProps {
  isOpen: boolean;
  onToggleMenu: () => void;
  toggleButtonRef: React.RefObject<HTMLButtonElement | null>;
  onAnchorClick: (e: React.MouseEvent<HTMLAnchorElement>, href: string) => void;
}

interface NavbarProps {
  renderHeader: (props: NavbarHeaderSlotProps) => ReactNode;
}

function isReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true
  );
}

export default function Navbar({ renderHeader }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [activeHref, setActiveHref] = useState<string>("#top");
  const overlayRef = useRef<HTMLElement | null>(null);
  const linksWrapperRef = useRef<HTMLDivElement | null>(null);
  const timelineRef = useRef<gsap.core.Timeline | gsap.core.Tween | null>(
    null
  );
  const isAnimatingRef = useRef(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const toggleButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const linksRef = useRef<(HTMLDivElement | null)[]>([]);
  const mobileCtaRef = useRef<HTMLDivElement | null>(null);
  const socialsRef = useRef<(HTMLAnchorElement | null)[]>([]);
  const taglineRef = useRef<HTMLParagraphElement | null>(null);
  const locationRef = useRef<HTMLSpanElement | null>(null);
  const scrollTimerRef = useRef<number | null>(null);

  const lenis = useLenis();
  const { closedInitial, open: openClipPath, closedFinal } = CLIPS.bottom;

  const scrollToTarget = useCallback(
    (href: string) => {
      if (!href.startsWith("#")) {
        router.push(href);
        return;
      }

      const target = document.querySelector<HTMLElement>(href);
      if (!target) {
        router.push(`/${href}`);
        return;
      }

      if (lenis) {
        lenis.scrollTo(target, { offset: -80, duration: 1.2 });
      } else {
        target.scrollIntoView({
          behavior: isReducedMotion() ? "auto" : "smooth",
          block: "start",
        });
      }
    },
    [lenis, router]
  );

  const onCloseMenu = useCallback(() => {
    setIsOpen(false);
    timelineRef.current?.kill();

    const restoreFocus = () => {
      if (
        previousFocusRef.current &&
        document.contains(previousFocusRef.current)
      ) {
        previousFocusRef.current.focus();
      }
    };

    if (isReducedMotion()) {
      gsap.set(linksWrapperRef.current, { scale: 1, opacity: 1 });
      timelineRef.current = gsap.to(overlayRef.current, {
        autoAlpha: 0,
        duration: 0.2,
        ease: "power2.out",
        onStart: () => {
          isAnimatingRef.current = true;
        },
        onComplete: () => {
          isAnimatingRef.current = false;
          gsap.set(overlayRef.current, { clipPath: closedFinal });
          restoreFocus();
        },
      });
      return;
    }

    const timeline = gsap.timeline({
      onStart: () => {
        isAnimatingRef.current = true;
      },
      onComplete: () => {
        isAnimatingRef.current = false;
        restoreFocus();
      },
    });

    timelineRef.current = timeline;
    timeline
      .to(linksWrapperRef.current, {
        scale: 0.9,
        opacity: 0.5,
        duration: 0.7,
        ease: "power2.in",
      })
      .to(
        overlayRef.current,
        { clipPath: closedFinal, duration: 1.2, ease: "power4.inOut" },
        "<"
      );
  }, [closedFinal]);

  const computeActiveSection = useCallback((): string => {
    if (pathname === "/register") return "/register";
    if (typeof window === "undefined") return "#top";

    const doc = document.documentElement;
    if (window.scrollY + window.innerHeight >= doc.scrollHeight - 8) {
      for (let i = NAV_LINKS.length - 1; i >= 0; i--) {
        const el = document.querySelector<HTMLElement>(NAV_LINKS[i].href);
        if (el) return NAV_LINKS[i].href;
      }
    }

    const triggerOffset = 180;
    const orderedSections = [
      "#top",
      "#contestants",
      "#vote",
      // "#awards",
      // "#tickets",
    ];
    let current = "#top";

    for (const href of orderedSections) {
      const section = document.querySelector<HTMLElement>(href);
      if (!section) continue;
      if (section.getBoundingClientRect().top <= triggerOffset) {
        current = href;
      }
    }

    return current;
  }, [pathname]);

  const onOpenMenu = useCallback(() => {
    setActiveHref(computeActiveSection());
    previousFocusRef.current = document.activeElement as HTMLElement;
    setIsOpen(true);
    timelineRef.current?.kill();

    const linkNodes = linksRef.current.filter(Boolean);
    const socialNodes = socialsRef.current.filter(Boolean);

    gsap.set(linkNodes, { y: 30, opacity: 0 });
    gsap.set(mobileCtaRef.current, { y: 18, opacity: 0 });
    gsap.set(socialNodes, { y: 14, opacity: 0 });
    gsap.set(taglineRef.current, { y: -12, opacity: 0 });
    gsap.set(locationRef.current, { y: 10, opacity: 0 });
    gsap.set(overlayRef.current, { clipPath: closedInitial, autoAlpha: 1 });
    gsap.set(linksWrapperRef.current, { opacity: 1, scale: 1 });

    if (isReducedMotion()) {
      gsap.set(overlayRef.current, { clipPath: openClipPath, autoAlpha: 0 });
      gsap.set(linkNodes, { y: 0, opacity: 1 });
      gsap.set(mobileCtaRef.current, { y: 0, opacity: 1 });
      gsap.set(socialNodes, { y: 0, opacity: 1 });
      gsap.set(taglineRef.current, { y: 0, opacity: 1 });
      gsap.set(locationRef.current, { y: 0, opacity: 1 });

      timelineRef.current = gsap.to(overlayRef.current, {
        autoAlpha: 1,
        duration: 0.2,
        ease: "power2.out",
        onStart: () => {
          isAnimatingRef.current = true;
        },
        onComplete: () => {
          isAnimatingRef.current = false;
          toggleButtonRef.current?.focus();
        },
      });
      return;
    }

    const timeline = gsap.timeline({
      onStart: () => {
        isAnimatingRef.current = true;
      },
      onComplete: () => {
        isAnimatingRef.current = false;
        toggleButtonRef.current?.focus();
      },
    });

    timelineRef.current = timeline;

    timeline.to(overlayRef.current, {
      clipPath: openClipPath,
      duration: 1.2,
      delay: 0.2,
      ease: "power4.inOut",
    });

    timeline.fromTo(
      linkNodes,
      { y: 30, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.8, ease: "power2.out", stagger: 0.06 },
      "-=0.4"
    );
    timeline.fromTo(
      taglineRef.current,
      { y: -12, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.6, ease: "power2.out" },
      "-=0.6"
    );
    timeline.fromTo(
      mobileCtaRef.current,
      { y: 18, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.5, ease: "power2.out" },
      "-=0.45"
    );
    timeline.fromTo(
      socialNodes,
      { y: 14, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.5, ease: "power2.out", stagger: 0.06 },
      "-=0.4"
    );
    timeline.fromTo(
      locationRef.current,
      { y: 10, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.5, ease: "power2.out" },
      "-=0.3"
    );
  }, [closedInitial, openClipPath, computeActiveSection]);

  const onToggleMenu = useCallback(() => {
    if (isAnimatingRef.current) return;
    if (isOpen) {
      onCloseMenu();
    } else {
      onOpenMenu();
    }
  }, [isOpen, onCloseMenu, onOpenMenu]);

  const onNavLinkClick = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
      e.preventDefault();
      if (href.startsWith("#") || href === "/register") {
        setActiveHref(href);
      }
      onCloseMenu();
      if (scrollTimerRef.current !== null) {
        window.clearTimeout(scrollTimerRef.current);
      }
      const delay = isReducedMotion() ? 220 : 800;
      scrollTimerRef.current = window.setTimeout(() => {
        scrollTimerRef.current = null;
        scrollToTarget(href);
      }, delay);
    },
    [onCloseMenu, scrollToTarget]
  );

  const handleDesktopAnchorClick = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
      if (
        !href.startsWith("#") &&
        (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0)
      ) {
        return;
      }

      if (isOpen) {
        onNavLinkClick(e, href);
        return;
      }

      e.preventDefault();
      scrollToTarget(href);
    },
    [isOpen, onNavLinkClick, scrollToTarget]
  );

  /* Lock body scroll, notify sticky prompt bar, and stop Lenis while open */
  useEffect(() => {
    document.body.style.overflow = isOpen ? "hidden" : "";
    document.body.dataset.mobileMenuOpen = isOpen ? "true" : "false";
    window.dispatchEvent(
      new CustomEvent(MENU_STATE_EVENT, { detail: { isOpen } })
    );

    if (lenis) {
      if (isOpen) {
        lenis.stop();
      } else {
        lenis.start();
      }
    }
    return () => {
      document.body.style.overflow = "";
      document.body.dataset.mobileMenuOpen = "false";
      lenis?.start();
    };
  }, [isOpen, lenis]);

  /* Close automatically if resized above mobile breakpoint */
  useEffect(() => {
    if (!isOpen) return;
    const mq = window.matchMedia("(min-width: 901px)");
    const handleChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        onCloseMenu();
      }
    };
    mq.addEventListener("change", handleChange);
    return () => mq.removeEventListener("change", handleChange);
  }, [isOpen, onCloseMenu]);

  /* Focus trap + Escape key while open */
  useEffect(() => {
    if (!isOpen) return;

    const container = rootRef.current;
    if (!container) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCloseMenu();
        return;
      }

      if (e.key !== "Tab") return;

      const focusable = Array.from(
        container.querySelectorAll(FOCUSABLE)
      ).filter((el) => {
        const htmlEl = el as HTMLElement;
        return (
          htmlEl.offsetParent !== null ||
          htmlEl.getClientRects().length > 0
        );
      }) as HTMLElement[];

      if (!focusable.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (e.shiftKey) {
        if (document.activeElement === first) {
          e.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onCloseMenu]);

  /* Keep activeHref synced on scroll while mobile menu is closed */
  useEffect(() => {
    if (isOpen) return;
    const update = () => setActiveHref(computeActiveSection());
    const rafId = window.requestAnimationFrame(update);
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update, { passive: true });
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [isOpen, computeActiveSection]);

  /* Cleanup pending scroll timer and GSAP timeline on unmount */
  useEffect(() => {
    return () => {
      if (scrollTimerRef.current !== null) {
        window.clearTimeout(scrollTimerRef.current);
      }
      timelineRef.current?.kill();
    };
  }, []);

  return (
    <div ref={rootRef}>
      {renderHeader({
        isOpen,
        onToggleMenu,
        toggleButtonRef,
        onAnchorClick: handleDesktopAnchorClick,
      })}

      <nav
        id="mobileMenu"
        ref={overlayRef}
        style={{ clipPath: closedInitial, backgroundColor: "var(--black)" }}
        className={`fixed inset-0 z-[60] flex min-[901px]:hidden flex-col items-center justify-center overflow-y-auto ${
          isOpen ? "pointer-events-auto" : "pointer-events-none"
        }`}
        aria-hidden={!isOpen}
        aria-label="Mobile"
      >
        <div
          ref={linksWrapperRef}
          className="flex min-h-dvh w-full flex-col justify-between gap-5 px-6 pb-8 pt-24 text-white overflow-y-auto"
        >
          <p
            ref={taglineRef}
            className="text-base font-semibold tracking-[0.04em] text-muted-d"
            style={{ opacity: 0 }}
          >
            First Edition · University of Benin
          </p>

          <div className="flex flex-col gap-0.5">
            {MOBILE_NAV_LINKS.map((link, index) => (
              <div
                key={link.href}
                ref={(el) => {
                  linksRef.current[index] = el;
                }}
                className="text-[clamp(2.3rem,10vw,3.5rem)] leading-[1.15]"
                style={{ opacity: 0, transform: "translateY(30px)" }}
              >
                <NavLinkHover
                  label={link.label}
                  href={link.href}
                  tabIndex={isOpen ? 0 : -1}
                  isActive={activeHref === link.href}
                  onClick={(e) => onNavLinkClick(e, link.href)}
                />
              </div>
            ))}
          </div>

          <div className="space-y-4 pt-2">
            <div
              ref={mobileCtaRef}
              style={{ opacity: 0, transform: "translateY(18px)" }}
            >
              <ShinyButton
                href="/register"
                tabIndex={isOpen ? 0 : -1}
                onClick={(e) => onNavLinkClick(e, "/register")}
                className="w-full min-h-[54px] px-7 py-3 text-[1.15rem]"
              >
                Register
              </ShinyButton>
            </div>

            <div className="flex items-end justify-between gap-4 pt-1">
              <div className="flex items-center gap-3">
                {SOCIAL_ITEMS.map((social, index) => (
                  <a
                    key={social.platform}
                    href={social.href}
                    aria-label={social.label}
                    ref={(el) => {
                      socialsRef.current[index] = el;
                    }}
                    onClick={(e) => onNavLinkClick(e, social.href)}
                    className="flex size-10 items-center justify-center rounded-full border border-line-d text-white hover:border-gold hover:text-gold transition-colors"
                    style={{ opacity: 0, transform: "translateY(14px)" }}
                    tabIndex={isOpen ? 0 : -1}
                  >
                    <SocialIcon platform={social.platform} />
                  </a>
                ))}
              </div>
              <span
                ref={locationRef}
                className="text-sm text-muted-d text-right"
                style={{ opacity: 0 }}
              >
                Benin City, Nigeria
              </span>
            </div>
          </div>
        </div>
      </nav>
    </div>
  );
}
