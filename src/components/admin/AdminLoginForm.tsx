"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ShinyButton } from "@/components/ui/shiny-button";

function sanitizeNextPath(rawNext: string | undefined): string {
  if (!rawNext) return "/admin";
  if (rawNext.startsWith("/admin") && !rawNext.startsWith("//")) {
    return rawNext;
  }
  return "/admin";
}

export default function AdminLoginForm({ nextPath }: { nextPath?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !password) {
      setErrorMessage("Enter your admin email and password.");
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmedEmail, password }),
      });

      const result = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string }
        | null;

      if (!response.ok || !result?.ok) {
        setErrorMessage(result?.error || "Invalid email or password.");
        return;
      }

      router.replace(sanitizeNextPath(nextPath));
      router.refresh();
    } catch {
      setErrorMessage("Unable to sign in right now. Try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-black px-6 py-12 text-white flex flex-col items-center justify-center">
      <div className="w-full max-w-[460px] rounded-[28px] border border-line-d bg-panel p-8 sm:p-10 shadow-2xl">
        <div className="mb-8 flex flex-col items-center text-center">
          <Image
            src="/images/logo-lockup.webp"
            alt="Mr & Miss ICON logo"
            width={1517}
            height={776}
            priority
            className="h-14 w-auto object-contain mix-blend-screen"
          />
          <p className="mt-4 text-[0.76rem] font-bold uppercase tracking-[0.28em] text-gold">
            ICON.CO · Admin Console
          </p>
          <h1 className="font-display mt-2 text-[2.2rem] leading-[1.1] text-white">
            Admin Sign In
          </h1>
          <p className="mt-2 text-sm text-muted-d">
            Authorised event managers only.
          </p>
        </div>

        <form noValidate onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label
              htmlFor="admin-email"
              className="mb-2 block text-[0.75rem] font-bold uppercase tracking-[0.22em] text-muted-d"
            >
              Email Address
            </label>
            <input
              id="admin-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@icon.co"
              className="w-full rounded-2xl border border-line-d bg-black px-4 py-3.5 font-sans text-base text-white placeholder:text-muted-d/50 focus:border-gold focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="mb-2 block text-[0.75rem] font-bold uppercase tracking-[0.22em] text-muted-d"
            >
              Password
            </label>
            <input
              id="admin-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full rounded-2xl border border-line-d bg-black px-4 py-3.5 font-sans text-base text-white placeholder:text-muted-d/50 focus:border-gold focus:outline-none"
            />
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl border border-gold/50 bg-gold/10 px-4 py-3 text-sm text-gold-hi"
            >
              {errorMessage}
            </div>
          )}

          <ShinyButton
            type="submit"
            disabled={isSubmitting}
            className="w-full min-h-[56px] px-8 py-3.5 text-lg"
          >
            {isSubmitting ? "Signing in..." : "Sign In"}
          </ShinyButton>
        </form>

        <div className="mt-7 border-t border-line-d pt-5 text-center">
          <Link
            href="/"
            className="text-sm text-muted-d hover:text-gold-hi transition-colors"
          >
            Back to public site
          </Link>
        </div>
      </div>
    </div>
  );
}
