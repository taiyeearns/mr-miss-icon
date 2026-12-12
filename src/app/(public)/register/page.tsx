import type { Metadata } from "next";
import Link from "next/link";
import RegistrationForm from "@/components/RegistrationForm";
import { getPublicRegistrationMeta } from "@/lib/data/public-site";

export const metadata: Metadata = {
  title: "Register | Mr & Miss ICON 2026",
  description:
    "Register for Mr & Miss ICON 2026, Icons @ UNIBEN, by ICON.CO in Benin City.",
};

export default async function RegisterPage() {
  const { registrationOpen, categories } = await getPublicRegistrationMeta();

  return (
    <main className="min-h-screen bg-black pt-28 pb-20 text-white">
      <div className="mx-auto max-w-[960px] px-6">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[0.82rem] font-bold uppercase tracking-[0.3em] text-gold">
              ICON.CO · First Edition · UNIBEN
            </p>
            <h1 className="font-display mt-3 text-[clamp(2.6rem,5.4vw,4rem)] leading-[1.08] text-white">
              Register for Mr &amp; Miss ICON 2026
            </h1>
            <p className="mt-3 max-w-[54ch] text-[1.1rem] leading-[1.6] text-muted-d">
              Contestants, award nominees, and attendees register here. Need help?
              Call or WhatsApp{" "}
              <a
                href="tel:+2348136820173"
                className="font-semibold text-white underline hover:text-gold-hi"
              >
                0813 682 0173
              </a>
              .
            </p>
          </div>

          <Link
            href="/"
            className="inline-flex items-center rounded-full border border-white bg-white px-6 py-2.5 text-sm font-bold text-black hover:border-gold-hi hover:bg-gold-hi transition-colors"
          >
            Back to home
          </Link>
        </div>

        <div className="rounded-[28px] bg-white p-[clamp(24px,4.5vw,52px)] text-ink shadow-2xl">
          <RegistrationForm
            source="register_page"
            categories={categories}
            registrationOpen={registrationOpen}
          />
        </div>
      </div>
    </main>
  );
}
