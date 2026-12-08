export interface Contestant {
  id: number;
  name: string;
  /** Crown or representation title, supporting both Mr and Miss entries. */
  title: string;
  votes: number;
  img: string;
  alt: string;
}

export const VOTE_PRICE_NGN = 100;
export const VOTE_BUNDLES = [1, 5, 10, 25, 50, 100] as const;
export const DEFAULT_VOTE_QUANTITY = 10;
export const MAX_VOTE_QUANTITY = 10000;

/**
 * Placeholder contestants for layout only.
 * Replace with real Mr and Miss ICON 2026 contestants once confirmed by ICON.CO.
 */
export const CONTESTANTS: Contestant[] = [
  {
    id: 1,
    name: "Adaeze Okonkwo",
    title: "Miss Lagos",
    votes: 18420,
    img: "/images/p1.webp",
    alt: "Studio portrait of Adaeze Okonkwo in a gold sequin gown",
  },
  {
    id: 2,
    name: "Zainab Bello",
    title: "Miss Kano",
    votes: 16935,
    img: "/images/p2.webp",
    alt: "Studio portrait of Zainab Bello in an emerald gown",
  },
  {
    id: 3,
    name: "Chiamaka Eze",
    title: "Miss Enugu",
    votes: 15880,
    img: "/images/p3.webp",
    alt: "Studio portrait of Chiamaka Eze in a royal blue gown",
  },
  {
    id: 4,
    name: "Yetunde Alabi",
    title: "Miss Oyo",
    votes: 14210,
    img: "/images/p4.webp",
    alt: "Studio portrait of Yetunde Alabi in a burgundy velvet gown",
  },
  {
    id: 5,
    name: "Ngozi Okafor",
    title: "Miss Anambra",
    votes: 13960,
    img: "/images/p5.webp",
    alt: "Studio portrait of Ngozi Okafor in a silver gown",
  },
  {
    id: 6,
    name: "Funke Adeyemi",
    title: "Miss Ondo",
    votes: 12745,
    img: "/images/p6.webp",
    alt: "Studio portrait of Funke Adeyemi in a blush pink gown",
  },
  {
    id: 7,
    name: "Blessing Effiong",
    title: "Miss Akwa Ibom",
    votes: 11530,
    img: "/images/p7.webp",
    alt: "Studio portrait of Blessing Effiong in a black and gold gown",
  },
  {
    id: 8,
    name: "Halima Sule",
    title: "Miss Kaduna",
    votes: 10890,
    img: "/images/p8.webp",
    alt: "Studio portrait of Halima Sule in a purple gown",
  },
];
