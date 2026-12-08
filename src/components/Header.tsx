"use client";

import Image from "next/image";
import Navbar, { NAV_LINKS } from "@/components/Navbar";
import { ShinyButton } from "@/components/ui/shiny-button";

export default function Header() {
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
          <div className="mx-auto flex h-full max-w-[1280px] items-center justify-between px-6">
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
              className="hidden min-[901px]:flex items-center gap-7 min-[1100px]:gap-9 text-[1.25rem] font-semibold"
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

            <div className="hidden min-[901px]:flex items-center">
              <ShinyButton
                href="#vote"
                onClick={(e) => onAnchorClick(e, "#vote")}
                className="min-h-[50px] whitespace-nowrap px-8 py-3 text-[1.25rem]"
              >
                Vote Now
              </ShinyButton>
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
