export type SocialPlatform = "instagram" | "x" | "whatsapp";

export const SOCIAL_ITEMS: {
  platform: SocialPlatform;
  label: string;
  href: string;
}[] = [
  { platform: "instagram", label: "Instagram", href: "#top" },
  { platform: "x", label: "X", href: "#top" },
  { platform: "whatsapp", label: "WhatsApp", href: "#top" },
];

export function SocialIcon({
  platform,
  className = "",
}: {
  platform: SocialPlatform;
  className?: string;
}) {
  if (platform === "instagram") {
    return (
      <svg
        width="19"
        height="19"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        aria-hidden="true"
        className={className}
      >
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle
          cx="17.2"
          cy="6.8"
          r="1"
          fill="currentColor"
          stroke="none"
        />
      </svg>
    );
  }

  if (platform === "x") {
    return (
      <svg
        width="17"
        height="17"
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
        className={className}
      >
        <path d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3l-4.9-6.4L6.4 22H3.2l7.3-8.3L1.6 2H8l4.4 5.9L18.9 2Zm-1.1 18.1h1.7L7.1 3.8H5.3l12.5 16.3Z" />
      </svg>
    );
  }

  return (
    <svg
      width="19"
      height="19"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3Z" />
      <path
        d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 .5c-.8-.4-1.4-1-1.8-1.8l.5-1-1-2L9 9.5Z"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  );
}
