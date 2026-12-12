import type { PublicStatsData } from "@/lib/data/public-site";
import { formatNaira, formatNumber } from "@/lib/format";

export default function Stats({ stats }: { stats?: PublicStatsData }) {
  const finalistsValue =
    stats && stats.publishedContestantsCount > 0
      ? formatNumber(stats.publishedContestantsCount)
      : "TBA";

  const categoriesValue =
    stats && stats.publishedCategoriesCount > 0
      ? formatNumber(stats.publishedCategoriesCount)
      : "TBA";

  const priceValue = formatNaira(stats?.pricePerVoteNaira ?? 1000);
  const finaleValue = stats?.finaleDateText?.trim() || "TBA";
  const finaleLabel = stats?.venueText?.trim()
    ? `Grand finale · ${stats.venueText.trim()}`
    : "Grand finale date · Benin City · Anticipate";

  const items = [
    {
      value: finalistsValue,
      label: "Finalists competing for the crown",
    },
    {
      value: priceValue,
      label: "Per vote, counted instantly",
    },
    {
      value: categoriesValue,
      label: "Icon Award categories",
    },
    {
      value: finaleValue,
      label: finaleLabel,
    },
  ] as const;

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-6 pt-14 pb-16">
      {items.map((stat) => (
        <div key={stat.label} className="px-4 py-5 text-center">
          <div className="font-sans font-black tracking-[-0.02em] text-[clamp(2.4rem,4.6vw,3.9rem)] leading-none text-white">
            {stat.value}
          </div>
          <p className="mt-3 text-[1.02rem] leading-[1.45] text-white">
            {stat.label}
          </p>
        </div>
      ))}
    </div>
  );
}
