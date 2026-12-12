"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { FillButton } from "@/components/ui/fill-button";
import { ShinyButton } from "@/components/ui/shiny-button";
import type { PublicContestantData } from "@/lib/data/public-site";
import { formatNumber } from "@/lib/format";

type CategoryFilter = "all" | "mr_icon" | "miss_icon";

const PLACEHOLDER_PREVIEW = [
  { id: "preview-1", img: "/images/p1.webp" },
  { id: "preview-2", img: "/images/p2.webp" },
  { id: "preview-3", img: "/images/p3.webp" },
];

export default function ContestantsDirectoryClient({
  contestants,
  votingOpen,
  showVoteCounts,
  showLeaders,
}: {
  contestants: PublicContestantData[];
  votingOpen: boolean;
  showVoteCounts: boolean;
  showLeaders: boolean;
}) {
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const [search, setSearch] = useState("");
  const [sortMode, setSortMode] = useState<"leaderboard" | "order">(
    "leaderboard"
  );

  const isLive = votingOpen && contestants.length > 0;

  const filteredContestants = useMemo(() => {
    if (!isLive) return [];
    const q = search.trim().toLowerCase();
    const list = contestants.filter((c) => {
      if (categoryFilter !== "all" && c.category !== categoryFilter) {
        return false;
      }
      if (q) {
        const hay = `${c.name} ${c.title}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (showVoteCounts && sortMode === "leaderboard") {
      list.sort(
        (a, b) =>
          (b.votes ?? 0) - (a.votes ?? 0) || a.displayOrder - b.displayOrder
      );
    } else {
      list.sort((a, b) => a.displayOrder - b.displayOrder);
    }
    return list;
  }, [categoryFilter, contestants, isLive, search, showVoteCounts, sortMode]);

  if (!isLive) {
    return (
      <div className="relative">
        <p className="sr-only">
          Voting is not open yet and registration is open. Contestants will be
          revealed soon.
        </p>

        <div
          inert
          aria-hidden="true"
          className="pointer-events-none grid grid-cols-1 min-[600px]:grid-cols-2 min-[920px]:grid-cols-3 gap-[22px] select-none"
        >
          {PLACEHOLDER_PREVIEW.map((slot) => (
            <article
              key={slot.id}
              className="flex h-full flex-col rounded-[22px] border border-line bg-white p-3 pb-5"
            >
              <div className="relative aspect-[3/4] w-full overflow-hidden rounded-[14px] bg-soft">
                <Image
                  src={slot.img}
                  alt=""
                  fill
                  sizes="(max-width: 599px) 100vw, (max-width: 919px) 50vw, 33vw"
                  className="object-cover object-top blur-[10px] scale-[1.06]"
                />
              </div>
              <div className="flex flex-1 flex-col px-2.5 pt-[18px] text-left">
                <div className="blur-[8px] opacity-65">
                  <span className="text-[0.78rem] font-bold uppercase tracking-[0.26em] text-gold-deep">
                    Class of 2026
                  </span>
                  <h2 className="font-display mt-2 mb-2.5 text-[1.55rem] leading-[1.12] text-ink">
                    Contestant Coming Soon
                  </h2>
                </div>
                <div className="mt-auto min-h-[54px] w-full rounded-full border border-black bg-black blur-[4px] opacity-65" />
              </div>
            </article>
          ))}
        </div>

        <div className="pointer-events-none absolute inset-0 z-10 flex justify-center px-4 pt-12 pb-12 md:pt-24">
          <div className="sticky top-28 h-fit pointer-events-auto w-full max-w-[680px] rounded-[28px] border border-gold/50 bg-black px-6 py-6 sm:px-9 sm:py-8 text-center text-white shadow-[0_24px_70px_rgba(10,11,13,0.48)]">
            <p className="text-[0.8rem] font-bold uppercase tracking-[0.28em] text-gold">
              Class of 2026
            </p>
            <p className="font-display mt-2.5 text-[clamp(1.45rem,3vw,2.05rem)] leading-[1.2] text-white">
              Contestants will be revealed soon. Think you belong on the Class
              of 2026 stage? Register to compete.
            </p>
            <div className="mt-5 flex justify-center">
              <ShinyButton
                href="/register"
                className="min-h-[50px] px-7 py-2.5 text-[1.05rem]"
              >
                Register now
              </ShinyButton>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-[22px] border border-line bg-soft/65 p-4">
        <div
          role="group"
          aria-label="Filter contestants by category"
          className="flex flex-wrap items-center gap-2"
        >
          {(
            [
              { key: "all", label: `All (${contestants.length})` },
              {
                key: "mr_icon",
                label: `Mr ICON (${
                  contestants.filter((c) => c.category === "mr_icon").length
                })`,
              },
              {
                key: "miss_icon",
                label: `Miss ICON (${
                  contestants.filter((c) => c.category === "miss_icon").length
                })`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setCategoryFilter(tab.key)}
              className={`cursor-pointer rounded-full border px-4 py-2 text-xs font-bold uppercase tracking-[0.14em] transition-colors ${
                categoryFilter === tab.key
                  ? "border-black bg-black text-white"
                  : "border-line bg-white text-ink hover:border-black"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            aria-label="Search contestants"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or title..."
            className="w-full sm:w-[240px] rounded-full border border-line bg-white px-4 py-2 text-sm text-ink placeholder:text-muted/65 focus:border-black focus:outline-none"
          />

          {showVoteCounts && (
            <div
              role="group"
              aria-label="Sort contestants"
              className="inline-flex rounded-full border border-line bg-white p-1"
            >
              <button
                type="button"
                onClick={() => setSortMode("leaderboard")}
                className={`cursor-pointer rounded-full px-3.5 py-1 text-xs font-bold uppercase tracking-[0.12em] transition-colors ${
                  sortMode === "leaderboard"
                    ? "bg-black text-white"
                    : "text-muted hover:text-ink"
                }`}
              >
                Top Voted
              </button>
              <button
                type="button"
                onClick={() => setSortMode("order")}
                className={`cursor-pointer rounded-full px-3.5 py-1 text-xs font-bold uppercase tracking-[0.12em] transition-colors ${
                  sortMode === "order"
                    ? "bg-black text-white"
                    : "text-muted hover:text-ink"
                }`}
              >
                Lineup
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Contestants Grid */}
      {filteredContestants.length === 0 ? (
        <div className="rounded-[22px] border border-line bg-soft p-12 text-center">
          <p className="font-display text-2xl text-ink">
            No matching contestants found
          </p>
          <p className="mt-2 text-sm text-muted">
            Clear your search or category filter to view everyone in the Class
            of 2026.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[920px]:grid-cols-3 min-[1220px]:grid-cols-4 gap-[22px]">
          {filteredContestants.map((contestant) => (
            <article
              key={contestant.id}
              className={`flex h-full flex-col rounded-[22px] border bg-white p-3 pb-5 transition-[border-color,transform] duration-250 ease-out hover:-translate-y-1 motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${
                showLeaders && contestant.isLeader
                  ? "border-gold/75"
                  : "border-line hover:border-[#cfccc2]"
              }`}
            >
              <div className="relative aspect-[3/4] w-full overflow-hidden rounded-[14px] bg-soft">
                <Image
                  src={contestant.img}
                  alt={contestant.alt}
                  fill
                  sizes="(max-width: 599px) 100vw, (max-width: 919px) 50vw, (max-width: 1219px) 33vw, 25vw"
                  className="object-cover object-top"
                />
                {showLeaders && contestant.isLeader && (
                  <span className="absolute top-3 left-3 rounded-full border border-gold/80 bg-black/90 px-3 py-1 text-[0.7rem] font-bold uppercase tracking-[0.18em] text-gold-hi shadow-sm">
                    Leading
                  </span>
                )}
              </div>

              <div className="flex flex-1 flex-col px-2.5 pt-[18px] text-left">
                <span className="text-[0.78rem] font-bold uppercase tracking-[0.26em] text-gold-deep">
                  {contestant.title}
                </span>
                <h2 className="font-display mt-2 mb-2.5 text-[1.55rem] leading-[1.12] text-ink">
                  {contestant.name}
                </h2>

                {showVoteCounts && typeof contestant.votes === "number" && (
                  <p className="mb-5 text-[1rem] text-muted tabular-nums">
                    <strong className="font-bold text-ink">
                      {formatNumber(contestant.votes)}
                    </strong>{" "}
                    {contestant.votes === 1 ? "vote" : "votes"}
                  </p>
                )}

                <FillButton
                  href={`/?targetType=contestant&targetId=${encodeURIComponent(
                    contestant.id
                  )}#vote`}
                  direction="up"
                  aria-label={`Vote for ${contestant.name}`}
                  className="mt-auto min-h-[54px] w-full border-black bg-black px-6 py-3 text-[1.125rem] font-bold text-white hover:border-gold active:scale-[0.98]"
                  fillClassName="bg-gold text-white font-bold"
                >
                  Vote
                </FillButton>
              </div>
            </article>
          ))}
        </div>
      )}

      <div className="pt-4 text-center">
        <Link
          href="/#vote"
          className="inline-flex items-center gap-2 text-sm font-bold text-gold-deep underline decoration-gold/60 underline-offset-4 hover:text-ink"
        >
          Go to vote checkout &rarr;
        </Link>
      </div>
    </div>
  );
}
