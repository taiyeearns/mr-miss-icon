"use client";

import { useEffect, useState } from "react";
import {
  GrainGradient,
  grainGradientPresets,
} from "@paper-design/shaders-react";
import { Button } from "@/components/ui/button";

const FLYER_GRAIN_COLORS: [string, string, string, string] = [
  "#c9a24b",
  "#7a5a1e",
  "#e8d194",
  "#1b1c20",
];

/**
 * Fixed full-viewport grain gradient backdrop recoloured to the ICON flyer
 * palette (gold, bronze, champagne on near-black). Sits at z-index -10 under
 * the hero section and pauses motion when prefers-reduced-motion is active.
 */
export function HeroGrainBackdrop({
  variant = "fixed",
}: {
  variant?: "fixed" | "section";
} = {}) {
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  return (
    <GrainGradient
      {...grainGradientPresets[0].params}
      colorBack="#0a0b0d"
      colors={FLYER_GRAIN_COLORS}
      softness={0.72}
      intensity={0.34}
      noise={0.35}
      speed={reducedMotion ? 0 : 0.4}
      aria-hidden="true"
      style={{
        position: variant === "section" ? "absolute" : "fixed",
        inset: 0,
        zIndex: variant === "section" ? 0 : -10,
        backgroundColor: "#0a0b0d",
        pointerEvents: "none",
      }}
    />
  );
}

interface GrainHeroSectionProps {
  title: string;
  subtitle: string;
  ctaLabel: string;
  onCtaClick: () => void;
}

/**
 * Supplied GrainHeroSection adapted to the gold, black, and white theme.
 */
export default function GrainHeroSection({
  title,
  subtitle,
  ctaLabel,
  onCtaClick,
}: GrainHeroSectionProps) {
  return (
    <section className="relative min-h-screen flex items-center justify-center overflow-hidden">
      <HeroGrainBackdrop />

      <div className="text-center px-6 sm:px-8 max-w-4xl mx-auto">
        <h1 className="font-display text-4xl sm:text-6xl text-white mb-6">
          {title}
        </h1>

        <p className="max-w-2xl text-lg sm:text-xl text-muted-d mx-auto mb-8">
          {subtitle}
        </p>

        <Button onClick={onCtaClick} size="lg" className="text-lg px-8 py-3">
          {ctaLabel}
        </Button>
      </div>
    </section>
  );
}
