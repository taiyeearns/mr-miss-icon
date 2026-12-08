import type { ComponentProps } from "react";

type ButtonVariant = "default" | "outline" | "ghost";
type ButtonSize = "default" | "sm" | "lg";

export interface ButtonProps extends ComponentProps<"button"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  default: "btn-gold font-bold hover:brightness-105",
  outline:
    "border border-white/40 bg-transparent text-white hover:border-white hover:bg-white/10",
  ghost: "bg-transparent text-current hover:bg-white/10",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  default: "px-9 py-4 min-h-[58px] text-[1.25rem]",
  sm: "px-8 py-3 min-h-[50px] text-[1.25rem]",
  lg: "px-9 py-4 min-h-[62px] text-[1.25rem]",
};

export function Button({
  variant = "default",
  size = "default",
  className = "",
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex cursor-pointer items-center justify-center rounded-full font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold disabled:pointer-events-none disabled:opacity-50 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    />
  );
}
