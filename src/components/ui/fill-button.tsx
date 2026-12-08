"use client";

import { useEffect, useRef, type AnchorHTMLAttributes, type ButtonHTMLAttributes, type ReactNode } from "react";
import gsap from "gsap";
import { useReducedMotion } from "@/components/ui/fill-button-utils/use-reduced-motion";

export type FillDirection = "up" | "down" | "left" | "right";

const HIDDEN: Record<FillDirection, string> = {
  up: "inset(100% 0% 0% 0%)",
  down: "inset(0% 0% 100% 0%)",
  left: "inset(0% 0% 0% 100%)",
  right: "inset(0% 100% 0% 0%)",
};
const SHOWN = "inset(0% 0% 0% 0%)";

interface FillButtonBaseProps {
  children: ReactNode;
  direction?: FillDirection;
  duration?: number;
  ease?: string;
  className?: string;
  fillClassName?: string;
}

export type FillButtonProps = FillButtonBaseProps &
  (
    | ({ href?: undefined } & ButtonHTMLAttributes<HTMLButtonElement>)
    | ({ href: string } & AnchorHTMLAttributes<HTMLAnchorElement>)
  );

export function FillButton({
  children,
  direction = "up",
  duration = 0.45,
  ease = "power3.out",
  className = "",
  fillClassName = "bg-white text-black",
  ...props
}: FillButtonProps) {
  const fillRef = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const fill = fillRef.current;
    return () => {
      gsap.killTweensOf(fill);
    };
  }, []);

  const sweep = (clipPath: string) => {
    if (!fillRef.current) return;
    gsap.to(fillRef.current, {
      clipPath,
      duration: reduced ? 0 : duration,
      ease,
      overwrite: true,
    });
  };

  const sharedClassName = `relative inline-flex cursor-pointer items-center justify-center overflow-hidden rounded-full border font-semibold text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold disabled:pointer-events-none disabled:opacity-50 ${className}`;

  const inner = (
    <>
      <span className="relative z-[1]">{children}</span>
      <span
        ref={fillRef}
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-[2] flex items-center justify-center rounded-full ${fillClassName}`}
        style={{ clipPath: HIDDEN[direction] }}
      >
        {children}
      </span>
    </>
  );

  if ("href" in props && props.href !== undefined) {
    const {
      href,
      onMouseEnter,
      onMouseLeave,
      onFocus,
      onBlur,
      ...anchorProps
    } = props;

    return (
      <a
        {...anchorProps}
        href={href}
        className={sharedClassName}
        onMouseEnter={(e) => {
          sweep(SHOWN);
          onMouseEnter?.(e);
        }}
        onMouseLeave={(e) => {
          sweep(HIDDEN[direction]);
          onMouseLeave?.(e);
        }}
        onFocus={(e) => {
          sweep(SHOWN);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          sweep(HIDDEN[direction]);
          onBlur?.(e);
        }}
      >
        {inner}
      </a>
    );
  }

  const {
    type = "button",
    onMouseEnter,
    onMouseLeave,
    onFocus,
    onBlur,
    ...buttonProps
  } = props as ButtonHTMLAttributes<HTMLButtonElement>;

  return (
    <button
      {...buttonProps}
      type={type}
      className={sharedClassName}
      onMouseEnter={(e) => {
        sweep(SHOWN);
        onMouseEnter?.(e);
      }}
      onMouseLeave={(e) => {
        sweep(HIDDEN[direction]);
        onMouseLeave?.(e);
      }}
      onFocus={(e) => {
        sweep(SHOWN);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        sweep(HIDDEN[direction]);
        onBlur?.(e);
      }}
    >
      {inner}
    </button>
  );
}

export default FillButton;
