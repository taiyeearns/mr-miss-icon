export interface AwardNominee {
  name: string;
  img: string;
  alt: string;
}

export interface AwardCategory {
  id: string;
  title: string;
  nominees: AwardNominee[];
}

/**
 * Placeholder award categories and nominees for layout only.
 * Replace with confirmed Icon Awards nominees and photography from ICON.CO.
 */
export const AWARDS: AwardCategory[] = [
  {
    id: "couture-designer",
    title: "Couture Designer of the Year",
    nominees: [
      {
        name: "House of Ara",
        img: "/images/p1.webp",
        alt: "Nominee portrait for House of Ara",
      },
      {
        name: "Deola Bespoke",
        img: "/images/p5.webp",
        alt: "Nominee portrait for Deola Bespoke",
      },
      {
        name: "Maison Kamsi",
        img: "/images/p3.webp",
        alt: "Nominee portrait for Maison Kamsi",
      },
    ],
  },
  {
    id: "photographer",
    title: "Photographer of the Year",
    nominees: [
      {
        name: "Lens by Tobi",
        img: "/images/p2.webp",
        alt: "Nominee portrait for Lens by Tobi",
      },
      {
        name: "Studio Meridian",
        img: "/images/p6.webp",
        alt: "Nominee portrait for Studio Meridian",
      },
      {
        name: "Adaeze Frames",
        img: "/images/p4.webp",
        alt: "Nominee portrait for Adaeze Frames",
      },
    ],
  },
  {
    id: "mentor",
    title: "Mentor of the Year",
    nominees: [
      {
        name: "Mrs. Rita Osei",
        img: "/images/p7.webp",
        alt: "Nominee portrait for Mrs. Rita Osei",
      },
      {
        name: "Coach Damilola A.",
        img: "/images/p8.webp",
        alt: "Nominee portrait for Coach Damilola A.",
      },
      {
        name: "Queen Mother Ngozi",
        img: "/images/p1.webp",
        alt: "Nominee portrait for Queen Mother Ngozi",
      },
    ],
  },
  {
    id: "changemaker",
    title: "Changemaker Award",
    nominees: [
      {
        name: "Books for Bariga",
        img: "/images/p3.webp",
        alt: "Nominee portrait for Books for Bariga",
      },
      {
        name: "Pad a Girl Initiative",
        img: "/images/p2.webp",
        alt: "Nominee portrait for Pad a Girl Initiative",
      },
      {
        name: "Clean Coasts Collective",
        img: "/images/p5.webp",
        alt: "Nominee portrait for Clean Coasts Collective",
      },
    ],
  },
  {
    id: "media-personality",
    title: "Media Personality of the Year",
    nominees: [
      {
        name: "Simi Johnson",
        img: "/images/p4.webp",
        alt: "Nominee portrait for Simi Johnson",
      },
      {
        name: "Radio Queen Efe",
        img: "/images/p6.webp",
        alt: "Nominee portrait for Radio Queen Efe",
      },
      {
        name: "The Style Podcast",
        img: "/images/p7.webp",
        alt: "Nominee portrait for The Style Podcast",
      },
    ],
  },
  {
    id: "sponsor",
    title: "Sponsor of the Year",
    nominees: [
      {
        name: "Glow Cosmetics NG",
        img: "/images/p8.webp",
        alt: "Nominee portrait for Glow Cosmetics NG",
      },
      {
        name: "Zuri Airlines",
        img: "/images/p2.webp",
        alt: "Nominee portrait for Zuri Airlines",
      },
      {
        name: "Pearl Bank",
        img: "/images/p1.webp",
        alt: "Nominee portrait for Pearl Bank",
      },
    ],
  },
];
