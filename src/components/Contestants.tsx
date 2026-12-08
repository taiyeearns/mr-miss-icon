"use client";

import Image from "next/image";
import Reveal from "@/components/Reveal";
import { FillButton } from "@/components/ui/fill-button";
import { useVoting } from "@/components/VotingContext";
import { formatNumber } from "@/lib/format";

export default function Contestants() {
  const { contestants, selectContestantAndScroll } = useVoting();

  return (
    <section
      id="contestants"
      className="relative z-[1] bg-white text-ink py-[72px] md:py-[110px] scroll-mt-20"
    >
      <div className="mx-auto max-w-[1280px] px-6">
        <Reveal className="max-w-[820px] mb-[52px]">
          <p className="text-[0.82rem] font-bold uppercase tracking-[0.3em] text-gold-deep">
            Class of 2026
          </p>
          <h2 className="font-display text-[clamp(2.7rem,5.6vw,4.4rem)] leading-[1.1] text-ink mt-3.5">
            Meet the contestants
          </h2>
        </Reveal>

        <div className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[920px]:grid-cols-3 min-[1220px]:grid-cols-4 gap-[22px]">
          {contestants.map((contestant, index) => (
            <Reveal key={contestant.id} delayMs={(index % 4) * 60} className="h-full">
              <article className="flex h-full flex-col rounded-[22px] border border-line bg-white p-3 pb-5 transition-[border-color,transform] duration-250 ease-out hover:border-[#cfccc2] hover:-translate-y-1 motion-reduce:transition-none motion-reduce:hover:translate-y-0">
                <div className="relative aspect-[3/4] w-full overflow-hidden rounded-[14px] bg-soft">
                  <Image
                    src={contestant.img}
                    alt={contestant.alt}
                    fill
                    sizes="(max-width: 599px) 100vw, (max-width: 919px) 50vw, (max-width: 1219px) 33vw, 25vw"
                    className="object-cover object-top"
                  />
                </div>

                <div className="flex flex-1 flex-col px-2.5 pt-[18px] text-left">
                  <span className="text-[0.78rem] font-bold uppercase tracking-[0.26em] text-gold-deep">
                    {contestant.title}
                  </span>
                  <h3 className="font-display mt-2 mb-2.5 text-[1.55rem] leading-[1.12] text-ink">
                    {contestant.name}
                  </h3>
                  <p className="mb-5 text-[1rem] text-muted tabular-nums">
                    <strong className="font-bold text-ink">
                      {formatNumber(contestant.votes)}
                    </strong>{" "}
                    {contestant.votes === 1 ? "vote" : "votes"}
                  </p>

                  <FillButton
                    type="button"
                    direction="up"
                    onClick={() => selectContestantAndScroll(contestant.id)}
                    aria-label={`Vote for ${contestant.name}`}
                    className="mt-auto min-h-[54px] w-full border-black bg-black px-6 py-3 text-[1.125rem] font-bold text-white hover:border-gold active:scale-[0.98]"
                    fillClassName="bg-gold text-white font-bold"
                  >
                    Vote
                  </FillButton>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
