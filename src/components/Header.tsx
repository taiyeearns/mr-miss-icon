"use client";

import Image from "next/image";
import Navbar, { NAV_LINKS } from "@/components/Navbar";
import { FillButton } from "@/components/ui/fill-button";
import { ShinyButton } from "@/components/ui/shiny-button";

export default function Header({
  votingOpen = false,
}: {
  votingOpen?: boolean;
}) {
  return (
    <Navbar
      renderHeader={({
        isOpen,
        onToggleMenu,
        toggleButtonRef,
        onAnchorClick,
      }) => (
        <header
          id="siteHeader"
          className="fixed top-0 left-0 right-0 z-[70] h-20 bg-black text-white"
        >
          <div className="mx-auto flex h-full max-w-[1280px] items-center justify-between gap-4 px-6">
            <a
              href="#top"
              onClick={(e) => onAnchorClick(e, "#top")}
              aria-label="Mr & Miss ICON, Icons @ UNIBEN, home"
              className="flex items-center shrink-0"
            >
              <Image
                src="/images/logo-lockup.webp"
                alt="Mr & Miss ICON logo"
                width={1517}
                height={776}
                priority
                className="h-12 min-[901px]:h-[60px] w-auto object-contain mix-blend-screen"
              />
            </a>

            <nav
              aria-label="Main"
              className="hidden min-[901px]:flex items-center gap-5 min-[1140px]:gap-7 text-[1.125rem] min-[1140px]:text-[1.25rem] font-semibold"
            >
              {NAV_LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={(e) => onAnchorClick(e, item.href)}
                  className="text-white hover:text-gold-hi transition-colors py-2 whitespace-nowrap"
                >
                  {item.label}
                </a>
              ))}
            </nav>

            <div className="hidden min-[901px]:flex items-center gap-3 shrink-0">
              {!votingOpen ? (
                <>
                  <ShinyButton
                    href="/register"
                    onClick={(e) => onAnchorClick(e, "/register")}
                    className="min-h-[48px] whitespace-nowrap px-6 min-[1140px]:px-7 py-2.5 text-[1.1rem] min-[1140px]:text-[1.2rem]"
                  >
                    Register
                  </ShinyButton>
                  <FillButton
                    href="#vote"
                    direction="up"
                    onClick={(e) => onAnchorClick(e, "#vote")}
                    className="min-h-[48px] whitespace-nowrap border-white/45 bg-transparent px-6 py-2.5 text-[1.05rem] min-[1140px]:text-[1.15rem] text-white hover:border-white"
                    fillClassName="bg-white text-black"
                  >
                    Vote Now
                  </FillButton>
                </>
              ) : (
                <>
                  <FillButton
                    href="/register"
                    direction="up"
                    onClick={(e) => onAnchorClick(e, "/register")}
                    className="min-h-[48px] whitespace-nowrap border-white/45 bg-transparent px-6 py-2.5 text-[1.05rem] min-[1140px]:text-[1.15rem] text-white hover:border-white"
                    fillClassName="bg-white text-black"
                  >
                    Register
                  </FillButton>
                  <ShinyButton
                    href="#vote"
                    onClick={(e) => onAnchorClick(e, "#vote")}
                    className="min-h-[48px] whitespace-nowrap px-6 min-[1140px]:px-7 py-2.5 text-[1.1rem] min-[1140px]:text-[1.2rem]"
                  >
                    Vote Now
                  </ShinyButton>
                </>
              )}
            </div>

            <button
              ref={toggleButtonRef}
              type="button"
              onClick={onToggleMenu}
              aria-label={isOpen ? "Close menu" : "Open menu"}
              aria-expanded={isOpen}
              aria-controls="mobileMenu"
              className="flex min-[901px]:hidden size-10 cursor-pointer flex-col items-center justify-center gap-1.5"
            >
              <span
                className={`block h-0.5 w-6 bg-white transition-all duration-700 ease-in-out delay-300 motion-reduce:transition-none motion-reduce:delay-0 ${
                  isOpen ? "translate-y-[8px] rotate-45" : ""
                }`}
              />
              <span
                className={`block h-0.5 w-6 bg-white transition-all duration-500 delay-300 motion-reduce:transition-none motion-reduce:delay-0 ${
                  isOpen ? "scale-x-0 opacity-0" : ""
                }`}
              />
              <span
                className={`block h-0.5 w-6 bg-white transition-all duration-700 ease-in-out delay-300 motion-reduce:transition-none motion-reduce:delay-0 ${
                  isOpen ? "-translate-y-[8px] -rotate-45" : ""
                }`}
              />
            </button>
          </div>
        </header>
      )}
    />
  );
}
