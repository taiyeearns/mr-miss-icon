"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import Reveal from "@/components/Reveal";
import { AWARDS } from "@/data/awards";

export default function Awards() {
  const [openId, setOpenId] = useState<string | null>(null);
  const [hoverCapable, setHoverCapable] = useState(false);
  const sectionRef = useRef<HTMLElement | null>(null);
  const bodyRefs = useRef<Record<string, HTMLDivElement | null>>({});

  /* Detect desktop fine-pointer hover capability when motion is enabled */
  useEffect(() => {
    const hoverMq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const motionMq = window.matchMedia("(prefers-reduced-motion: reduce)");

    const update = () => {
      setHoverCapable(hoverMq.matches && !motionMq.matches);
    };

    const rafId = window.requestAnimationFrame(update);
    hoverMq.addEventListener("change", update);
    motionMq.addEventListener("change", update);

    return () => {
      window.cancelAnimationFrame(rafId);
      hoverMq.removeEventListener("change", update);
      motionMq.removeEventListener("change", update);
    };
  }, []);

  /* Animate max-height smoothly when the active category changes or resizes */
  useEffect(() => {
    const syncHeights = () => {
      for (const category of AWARDS) {
        const body = bodyRefs.current[category.id];
        if (!body) continue;
        body.style.maxHeight =
          openId === category.id ? `${body.scrollHeight}px` : "0px";
      }
    };

    syncHeights();
    window.addEventListener("resize", syncHeights, { passive: true });
    return () => window.removeEventListener("resize", syncHeights);
  }, [openId]);

  /* Collapse any open category once the awards section leaves the viewport */
  useEffect(() => {
    const section = sectionRef.current;
    if (!section || !("IntersectionObserver" in window)) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) {
            setOpenId(null);
          }
        }
      },
      { threshold: 0 }
    );

    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  const handleToggle = (categoryId: string) => {
    setOpenId((prev) => (prev === categoryId ? null : categoryId));
  };

  return (
    <section
      ref={sectionRef}
      id="awards"
      className="relative z-[1] bg-black text-white py-[72px] md:py-[110px] scroll-mt-20"
    >
      <div className="mx-auto max-w-[1280px] px-6">
        <Reveal className="mx-auto max-w-[820px] text-center mb-[52px]">
          <p className="text-[0.82rem] font-bold uppercase tracking-[0.3em] text-gold">
            On the Night
          </p>
          <h2 className="font-display text-[clamp(2.7rem,5.6vw,4.4rem)] leading-[1.1] text-white mt-3.5">
            The Icon Awards
          </h2>
        </Reveal>

        <Reveal>
          <div className="mx-auto max-w-[920px]">
            {AWARDS.map((category) => {
              const isOpen = openId === category.id;
              const bodyId = `aw-body-${category.id}`;

              return (
                <div
                  key={category.id}
                  onMouseEnter={
                    hoverCapable ? () => setOpenId(category.id) : undefined
                  }
                  onMouseLeave={
                    hoverCapable ? () => setOpenId(null) : undefined
                  }
                  className="border-b border-line-d first:border-t first:border-line-d"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={bodyId}
                    onClick={() => handleToggle(category.id)}
                    className="grid w-full cursor-pointer grid-cols-[1fr_auto_auto] items-center gap-x-4 gap-y-2.5 px-1 py-[26px] sm:gap-x-7 sm:py-[30px] text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                  >
                    <h3 className="font-display text-[clamp(1.5rem,3vw,2rem)] leading-[1.15] text-white">
                      {category.title}
                    </h3>
                    <span className="font-sans text-[0.85rem] font-bold uppercase tracking-[0.2em] text-gold whitespace-nowrap">
                      {category.nominees.length} Nominees
                    </span>
                    <span
                      aria-hidden="true"
                      className={`grid place-items-center text-gold transition-transform duration-[450ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                        isOpen ? "rotate-180" : "rotate-0"
                      }`}
                    >
                      <svg
                        width="22"
                        height="22"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M6 9l6 6 6-6" />
                      </svg>
                    </span>
                  </button>

                  <div
                    id={bodyId}
                    ref={(el) => {
                      bodyRefs.current[category.id] = el;
                    }}
                    style={{ maxHeight: "0px" }}
                    className="overflow-hidden transition-[max-height] duration-[550ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
                  >
                    <div className="flex flex-wrap gap-[18px] px-1 pt-1 pb-9">
                      {category.nominees.map((nominee, idx) => (
                        <div key={nominee.name} className="w-[132px]">
                          <div
                            style={{
                              transitionDelay: isOpen
                                ? `${idx * 60}ms`
                                : "0ms",
                            }}
                            className={`relative h-[165px] w-[132px] overflow-hidden rounded-[14px] bg-panel2 transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none motion-reduce:translate-y-0 ${
                              isOpen
                                ? "translate-y-0 opacity-100"
                                : "translate-y-[26px] opacity-0"
                            }`}
                          >
                            <Image
                              src={nominee.img}
                              alt={nominee.alt}
                              fill
                              sizes="132px"
                              className="object-cover object-top"
                            />
                          </div>
                          <div className="mt-3 font-sans text-[1rem] font-semibold leading-[1.3] text-white">
                            {nominee.name}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
