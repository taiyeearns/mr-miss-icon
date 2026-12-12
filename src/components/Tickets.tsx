"use client";

import Reveal from "@/components/Reveal";
import { useToast } from "@/components/ToastContext";
import { FillButton } from "@/components/ui/fill-button";
import { ShinyButton } from "@/components/ui/shiny-button";
import { TICKETS } from "@/data/tickets";
import { formatNaira } from "@/lib/format";

export default function Tickets() {
  const { showToast } = useToast();

  const handleSelectTier = (tierName: string) => {
    showToast(
      <>
        <strong className="font-bold text-gold-hi">{tierName}</strong>: ticket
        checkout plugs in here on the live site.
      </>
    );
  };

  return (
    <section
      id="tickets"
      className="relative z-[1] bg-white text-ink py-[72px] md:py-[110px] scroll-mt-20"
    >
      <div className="mx-auto max-w-[1280px] px-6">
        <Reveal className="max-w-[820px] mb-[52px]">
          <p className="text-[0.82rem] font-bold uppercase tracking-[0.3em] text-gold-deep">
            Date to be announced · Benin City
          </p>
          <h2 className="font-display text-[clamp(2.7rem,5.6vw,4.4rem)] leading-[1.1] text-ink mt-3.5">
            Tickets
          </h2>
          <p className="mt-4 text-[1rem] leading-[1.6] text-ink/70">
            For VIP table bookings and ticket enquiries, call{" "}
            <a
              href="tel:+2348136820173"
              className="font-semibold text-ink underline decoration-gold/60 underline-offset-4 transition-colors hover:text-gold-deep"
            >
              0813 682 0173
            </a>
            .
          </p>
        </Reveal>

        <div className="grid grid-cols-1 gap-5 min-[901px]:grid-cols-3">
          {TICKETS.map((tier, index) => {
            const isFeatured = Boolean(tier.featured);

            return (
              <Reveal key={tier.id} delayMs={index * 60} className="h-full">
                <article
                  className={`flex h-full flex-col rounded-[24px] border-[1.5px] px-8 py-10 text-left transition-[border-color,transform] duration-250 ease-out hover:-translate-y-1 motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${
                    isFeatured
                      ? "border-black bg-black text-white"
                      : "border-line bg-white text-ink hover:border-[#cfccc2]"
                  }`}
                >
                  <span
                    className={`text-[0.8rem] font-bold uppercase tracking-[0.3em] ${
                      isFeatured ? "text-gold" : "text-gold-deep"
                    }`}
                  >
                    {tier.name}
                  </span>

                  <div className="mt-4 mb-1 font-sans text-[clamp(2.5rem,4vw,3.3rem)] font-black leading-none tracking-[-0.02em] tabular-nums">
                    {formatNaira(tier.price)}
                  </div>

                  <p
                    className={`mb-5 text-[1rem] ${
                      isFeatured ? "text-muted-d" : "text-muted"
                    }`}
                  >
                    {tier.per}
                  </p>

                  <ul
                    className={`mb-8 space-y-1.5 text-[1.08rem] leading-[1.7] ${
                      isFeatured ? "text-white/75" : "text-muted"
                    }`}
                  >
                    {tier.perks.map((perk) => (
                      <li key={perk}>{perk}</li>
                    ))}
                  </ul>

                  <div className="mt-auto">
                    {isFeatured ? (
                      <ShinyButton
                        type="button"
                        onClick={() => handleSelectTier(tier.name)}
                        className="w-full min-h-[58px] px-8 py-3.5 text-[1.15rem]"
                      >
                        Get Tickets
                      </ShinyButton>
                    ) : (
                      <FillButton
                        type="button"
                        direction="up"
                        onClick={() => handleSelectTier(tier.name)}
                        className="w-full min-h-[58px] border-black bg-transparent px-8 py-3.5 text-[1.15rem] font-bold text-ink hover:border-black active:scale-[0.98]"
                        fillClassName="bg-black text-white font-bold"
                      >
                        Get Tickets
                      </FillButton>
                    )}
                  </div>
                </article>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
