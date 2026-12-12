export const VOTE_BUNDLES = [1, 2, 5, 10, 25, 50] as const;
export const DEFAULT_VOTE_QUANTITY = 10;
export const MAX_VOTE_QUANTITY = 10000;

const VOTE_REF_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

export function generateVoteOrderReference(): string {
  let suffix = "";
  for (let i = 0; i < 8; i += 1) {
    suffix += VOTE_REF_CHARS[Math.floor(Math.random() * VOTE_REF_CHARS.length)];
  }
  return `ICON26-VOTE-${suffix}`;
}
