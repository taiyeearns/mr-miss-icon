"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { signOutAdminAction } from "@/app/admin/actions";
import { ADMIN_NAV_ITEMS, type AdminNavItem } from "@/components/admin/admin-nav";
import {
  ADMIN_ROLE_LABELS,
  type AdminSession,
} from "@/lib/admin-permissions";

function NavIcon({ itemKey }: { itemKey: AdminNavItem["key"] }) {
  const shared = {
    width: 18,
    height: 18,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };

  switch (itemKey) {
    case "overview":
      return (
        <svg {...shared}>
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      );
    case "registrations":
      return (
        <svg {...shared}>
          <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
          <rect x="9" y="3" width="6" height="4" rx="1" />
          <path d="M9 12h6" />
          <path d="M9 16h4" />
        </svg>
      );
    case "people":
      return (
        <svg {...shared}>
          <circle cx="9" cy="8" r="3.5" />
          <path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" />
          <circle cx="17" cy="9" r="2.5" />
          <path d="M16.5 14.2c2.5.4 4.5 2.5 4.5 5.3" />
        </svg>
      );
    case "contestants":
      return (
        <svg {...shared}>
          <path d="m4 17 2-9 6 4 6-4 2 9H4Z" />
          <path d="M4 20h16" />
        </svg>
      );
    case "categories":
      return (
        <svg {...shared}>
          <path d="M4 6h16" />
          <path d="M4 12h16" />
          <path d="M4 18h10" />
        </svg>
      );
    case "nominees":
      return (
        <svg {...shared}>
          <path d="m12 3 2.8 5.6 6.2.9-4.5 4.4 1.1 6.1L12 17.1 6.4 20l1.1-6.1L3 9.5l6.2-.9L12 3Z" />
        </svg>
      );
    case "voting":
      return (
        <svg {...shared}>
          <path d="M5 13l4 4L19 7" />
          <rect x="3" y="3" width="18" height="18" rx="3" />
        </svg>
      );
    case "transactions":
      return (
        <svg {...shared}>
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="M3 10h18" />
          <path d="M7 15h4" />
        </svg>
      );
    case "settings":
      return (
        <svg {...shared}>
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3h.1A1.6 1.6 0 0 0 10 3.1V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8v.1a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1Z" />
        </svg>
      );
  }
}

export default function AdminShell({
  session,
  children,
}: {
  session: AdminSession;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 960px)");
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        setMobileMenuOpen(false);
      }
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const isActive = (href: string) => {
    if (href === "/admin") return pathname === "/admin";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const activeItem =
    ADMIN_NAV_ITEMS.find((item) => isActive(item.href)) ?? ADMIN_NAV_ITEMS[0];

  const navContent = (
    <div className="flex h-full flex-col">
      <div className="border-b border-line-d px-5 py-5">
        <Link href="/admin" className="flex items-center gap-3">
          <Image
            src="/images/logo-lockup.webp"
            alt="Mr & Miss ICON logo"
            width={1517}
            height={776}
            className="h-10 w-auto object-contain mix-blend-screen"
          />
        </Link>
        <p className="mt-2.5 text-[0.7rem] font-bold uppercase tracking-[0.26em] text-gold">
          ICON.CO · Admin
        </p>
      </div>

      <nav aria-label="Admin navigation" className="flex-1 space-y-1 px-3 py-4 overflow-y-auto">
        {ADMIN_NAV_ITEMS.map((item) => {
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileMenuOpen(false)}
              className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[0.95rem] font-semibold transition-colors ${
                active
                  ? "bg-gold text-black"
                  : "text-white/75 hover:bg-white/5 hover:text-white"
              }`}
            >
              <NavIcon itemKey={item.key} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-line-d px-4 py-4">
        <div className="mb-3">
          <p className="truncate text-sm font-semibold text-white">
            {session.displayName}
          </p>
          <p className="truncate text-xs text-muted-d">{session.email}</p>
          <span className="mt-2 inline-flex items-center rounded-full border border-gold/40 bg-gold/10 px-2.5 py-0.5 text-[0.7rem] font-bold uppercase tracking-[0.16em] text-gold-hi">
            {ADMIN_ROLE_LABELS[session.role]}
          </span>
        </div>

        <form action={signOutAdminAction}>
          <button
            type="submit"
            className="w-full cursor-pointer rounded-full border border-line-d px-4 py-2 text-sm font-semibold text-white transition-colors hover:border-gold hover:text-gold-hi"
          >
            Sign out
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-soft text-ink flex flex-col min-[960px]:flex-row">
      {/* Desktop sidebar */}
      <aside className="hidden min-[960px]:flex min-[960px]:w-[260px] min-[960px]:shrink-0 min-[960px]:flex-col bg-black text-white">
        <div className="sticky top-0 h-screen">{navContent}</div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-line-d bg-black px-4 text-white min-[960px]:hidden">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? "Close admin menu" : "Open admin menu"}
            aria-expanded={mobileMenuOpen}
            className="flex size-10 cursor-pointer items-center justify-center rounded-lg border border-line-d text-white"
          >
            {mobileMenuOpen ? (
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            ) : (
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            )}
          </button>
          <div>
            <p className="text-[0.65rem] font-bold uppercase tracking-[0.22em] text-gold">
              Admin
            </p>
            <p className="text-sm font-bold text-white leading-tight">
              {activeItem.label}
            </p>
          </div>
        </div>

        <form action={signOutAdminAction}>
          <button
            type="submit"
            className="cursor-pointer rounded-full border border-line-d px-3.5 py-1.5 text-xs font-semibold text-white hover:border-gold hover:text-gold-hi"
          >
            Sign out
          </button>
        </form>
      </header>

      {/* Mobile drawer overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex min-[960px]:hidden">
          <div className="w-[270px] max-w-[82vw] bg-black text-white shadow-2xl">
            {navContent}
          </div>
          <button
            type="button"
            aria-label="Close navigation drawer"
            onClick={() => setMobileMenuOpen(false)}
            className="flex-1 bg-black/60"
          />
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="hidden min-[960px]:flex items-center justify-between border-b border-line bg-white px-8 py-4">
          <div className="flex items-center gap-3 text-sm text-muted">
            <span className="font-semibold text-ink">{activeItem.label}</span>
            <span>·</span>
            <span>Mr &amp; Miss ICON 2026</span>
          </div>

          <div className="flex items-center gap-4">
            <span className="inline-flex items-center rounded-full border border-line bg-soft px-3 py-1 text-xs font-bold uppercase tracking-[0.14em] text-ink">
              {ADMIN_ROLE_LABELS[session.role]}
            </span>
            <Link
              href="/"
              className="text-sm font-semibold text-muted hover:text-ink transition-colors"
            >
              Public Site
            </Link>
            <form action={signOutAdminAction}>
              <button
                type="submit"
                className="cursor-pointer rounded-full border border-line px-4 py-1.5 text-sm font-semibold text-ink hover:border-black transition-colors"
              >
                Sign out
              </button>
            </form>
          </div>
        </div>

        <main className="flex-1 p-5 sm:p-8">{children}</main>
      </div>
    </div>
  );
}
