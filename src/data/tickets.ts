export interface TicketTier {
  id: string;
  name: string;
  price: number;
  per: string;
  perks: string[];
  featured?: boolean;
}

/**
 * Placeholder ticket tiers and prices for layout only.
 * Confirm final pricing and perks with ICON.CO before enabling checkout.
 */
export const TICKETS: TicketTier[] = [
  {
    id: "regular",
    name: "Regular",
    price: 15000,
    per: "per person",
    perks: ["General seating", "Red carpet access", "After-party entry"],
  },
  {
    id: "vip",
    name: "VIP",
    price: 50000,
    per: "per person",
    perks: [
      "Front-section seating",
      "Drinks & canapés",
      "Meet the finalists",
    ],
    featured: true,
  },
  {
    id: "vvip-table",
    name: "VVIP Table",
    price: 500000,
    per: "table of 8",
    perks: [
      "Runway-side table",
      "Dinner & drinks",
      "Photo with the new Icons",
    ],
  },
];
