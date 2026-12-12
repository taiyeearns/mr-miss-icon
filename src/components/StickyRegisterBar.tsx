"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  MENU_STATE_EVENT,
  useIsRegisteredInBrowser,
} from "@/lib/use-registration-flag";

const DISMISS_STORAGE_KEY = "icon26_sticky_dismissed_until";
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export default function StickyRegisterBar({
  registrationOpen,
  stickyBarText,
}: {
  registrationOpen: boolean;
  stickyBarText: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const isRegistered = useIsRegisteredInBrowser();

  const [isDismissed, setIsDismissed] = useState(true);
  const [pastHero, setPastHero] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  /* Load dismissal expiry safely after mount */
  useEffect(() => {
    const syncDismiss = () => {
      try {
        const raw = window.localStorage.getItem(DISMISS_STORAGE_KEY);
        const until = raw ? Number(raw) : 0;
        setIsDismissed(
          Boolean(until && Number.isFinite(until) && Date.now() < until)
        );
      } catch {
        setIsDismissed(false);
      }
    };
    const rafId = window.requestAnimationFrame(syncDismiss);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  /* Track mobile drawer open state */
  useEffect(() => {
    const syncMenu = () => {
      setMenuOpen(document.body.dataset.mobileMenuOpen === "true");
    };
    const handleEvent = (e: Event) => {
      const custom = e as CustomEvent<{ isOpen?: boolean }>;
      if (typeof custom.detail?.isOpen === "boolean") {
        setMenuOpen(custom.detail.isOpen);
      } else {
        syncMenu();
      }
    };
    const rafId = window.requestAnimationFrame(syncMenu);
    window.addEventListener(MENU_STATE_EVENT, handleEvent);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener(MENU_STATE_EVENT, handleEvent);
    };
  }, []);

  /* Show banner only after scrolling past hero */
  useEffect(() => {
    const checkPastHero = () => {
      const hero = document.querySelector<HTMLElement>("#top");
      if (!hero) {
        setPastHero(window.scrollY > 240);
        return;
      }
      setPastHero(hero.getBoundingClientRect().bottom < 80);
    };

    const rafId = window.requestAnimationFrame(checkPastHero);
    window.addEventListener("scroll", checkPastHero, { passive: true });
    window.addEventListener("resize", checkPastHero, { passive: true });

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", checkPastHero);
      window.removeEventListener("resize", checkPastHero);
    };
  }, [pathname]);

  const handleDismiss = () => {
    setIsDismissed(true);
    try {
      window.localStorage.setItem(
        DISMISS_STORAGE_KEY,
        String(Date.now() + SEVEN_DAYS_MS)
      );
    } catch {
      // Ignore storage write issues
    }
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

  const shouldShow =
    registrationOpen &&
    pathname !== "/register" &&
    !isRegistered &&
    !isDismissed &&
    pastHero &&
    !menuOpen;

  if (!shouldShow) {
    return null;
  }

  return (
    <div
      role="region"
      aria-label="Registration bar"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-gold/40 bg-black px-4 py-3 text-white shadow-[0_-12px_32px_rgba(0,0,0,0.45)] min-[901px]:hidden"
    >
      <div className="mx-auto flex max-w-[600px] items-center justify-between gap-3">
        <p className="min-w-0 truncate text-sm font-semibold text-white">
          {stickyBarText}
        </p>

        <div className="flex shrink-0 items-center gap-2">
          <a
            href="/register"
            onClick={handleRegisterClick}
            className="btn-gold inline-flex min-h-[38px] items-center justify-center rounded-full px-4 py-1.5 text-sm font-bold text-black whitespace-nowrap"
          >
            Register
          </a>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss registration bar"
            className="flex size-9 cursor-pointer items-center justify-center rounded-full border border-line-d text-muted-d hover:border-white hover:text-white transition-colors motion-reduce:transition-none"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
