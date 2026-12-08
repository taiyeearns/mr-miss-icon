const ngFormatter = new Intl.NumberFormat("en-NG");

/** Formats an integer or number using en-NG thousands separators. */
export function formatNumber(value: number): string {
  return ngFormatter.format(value);
}

/** Formats a vote count with proper pluralisation (for example "18,420 votes"). */
export function formatVotes(votes: number): string {
  return `${formatNumber(votes)} ${votes === 1 ? "vote" : "votes"}`;
}

/** Formats a Naira amount with the U+20A6 sign before the number (use Overused Grotesk). */
export function formatNaira(amount: number): string {
  return `\u20A6${formatNumber(amount)}`;
}

const REFERENCE_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

/** Generates a demo vote reference code in the ICON26-XXXXXX format. */
export function generateVoteReference(): string {
  let suffix = "";
  for (let i = 0; i < 6; i += 1) {
    const idx = Math.floor(Math.random() * REFERENCE_CHARS.length);
    suffix += REFERENCE_CHARS[idx];
  }
  return `ICON26-${suffix}`;
}
