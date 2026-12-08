"use client";

import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";

interface ShinyButtonBaseProps {
  children: ReactNode;
  className?: string;
}

export type ShinyButtonProps = ShinyButtonBaseProps &
  (
    | ({ href?: undefined } & ButtonHTMLAttributes<HTMLButtonElement>)
    | ({ href: string } & AnchorHTMLAttributes<HTMLAnchorElement>)
  );

export function ShinyButton({
  children,
  className = "",
  ...props
}: ShinyButtonProps) {
  const classes = `shiny-cta inline-flex items-center justify-center text-center ${className}`;

  if ("href" in props && props.href !== undefined) {
    const { href, ...anchorProps } = props;
    return (
      <a {...anchorProps} href={href} className={classes}>
        <span>{children}</span>
      </a>
    );
  }

  const { type = "button", ...buttonProps } =
    props as ButtonHTMLAttributes<HTMLButtonElement>;

  return (
    <button {...buttonProps} type={type} className={classes}>
      <span>{children}</span>
    </button>
  );
}

export default ShinyButton;
