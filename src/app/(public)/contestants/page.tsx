import type { Metadata } from "next";
import Link from "next/link";
import ContestantsDirectoryClient from "@/components/ContestantsDirectoryClient";
import {
  getPublicContestantsData,
  getPublicRegistrationMeta,
} from "@/lib/data/public-site";

export const metadata: Metadata = {
  title: "Contestants | Mr & Miss ICON 2026",
  description:
    "Browse the full Mr & Miss ICON 2026 Class of 2026 lineup, filter by Mr or Miss ICON, and cast your votes.",
};

export default async function ContestantsPage() {
  const [{ votingOpenContestants, showVoteCounts, showLeaders }, contestants] =
    await Promise.all([
      getPublicRegistrationMeta(),
      getPublicContestantsData(),
    ]);

  return (
    <main className="min-h-screen bg-white text-ink">
      <section className="bg-black pt-28 pb-14 text-white">
        <div className="mx-auto max-w-[1280px] px-6 flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-[0.82rem] font-bold uppercase tracking-[0.3em] text-gold">
              ICON.CO · Class of 2026
            </p>
            <h1 className="font-display mt-3 text-[clamp(2.6rem,5.4vw,4.2rem)] leading-[1.08] text-white">
              Meet the contestants
            </h1>
            <p className="mt-3 max-w-[54ch] text-[1.06rem] leading-[1.6] text-muted-d">
              Explore every published Mr ICON and Miss ICON finalist on stage
              and cast your votes directly.
            </p>
          </div>

          <Link
            href="/"
            className="inline-flex items-center rounded-full border border-white bg-white px-6 py-2.5 text-sm font-bold text-black hover:border-gold-hi hover:bg-gold-hi transition-colors"
          >
            Back to home
          </Link>
        </div>
      </section>

      <section className="mx-auto max-w-[1280px] px-6 py-12 md:py-16">
        <ContestantsDirectoryClient
          contestants={contestants}
          votingOpen={votingOpenContestants}
          showVoteCounts={showVoteCounts}
          showLeaders={showLeaders}
        />
      </section>
    </main>
  );
}
