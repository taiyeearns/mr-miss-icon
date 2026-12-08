const STATS = [
  {
    value: "8",
    label: "Finalists competing for the crown",
  },
  {
    value: "\u20A6100",
    label: "Per vote, counted instantly",
  },
  {
    value: "6",
    label: "Icon Award categories",
  },
  {
    value: "TBA",
    label: "Grand finale date · Benin City · Anticipate",
  },
] as const;

export default function Stats() {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-6 pt-14 pb-16">
      {STATS.map((stat) => (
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
