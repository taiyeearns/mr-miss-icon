import { NextResponse, connection } from "next/server";
import {
  getPublicAwardsData,
  getPublicContestantsData,
  getPublicRegistrationMeta,
} from "@/lib/data/public-site";

export async function GET() {
  await connection();

  const [meta, contestants, awards] = await Promise.all([
    getPublicRegistrationMeta(),
    getPublicContestantsData(),
    getPublicAwardsData(),
  ]);

  const showCounts = meta.showVoteCounts;
  const showLeaders = meta.showLeaders;

  const serializedContestants = meta.votingOpenContestants
    ? contestants.map((c) => ({
        id: c.id,
        name: c.name,
        title: c.title,
        category: c.category,
        img: c.img,
        ...(showCounts && typeof c.votes === "number" ? { votes: c.votes } : {}),
        ...(showLeaders ? { isLeader: c.isLeader } : {}),
      }))
    : [];

  const serializedCategories = awards.categories
    .filter((cat) => cat.isPublished)
    .map((cat) => ({
      id: cat.id,
      title: cat.title,
      nominees: cat.nominees.map((n) => ({
        id: n.id,
        name: n.name,
        shortLine: n.shortLine,
        img: n.img,
        ...(meta.votingOpenAwards && showCounts && typeof n.votes === "number"
          ? { votes: n.votes }
          : {}),
        ...(meta.votingOpenAwards && showLeaders ? { isLeader: n.isLeader } : {}),
      })),
    }));

  return NextResponse.json({
    ok: true,
    votingOpenContestants: meta.votingOpenContestants,
    votingOpenAwards: meta.votingOpenAwards,
    showVoteCounts: showCounts,
    showLeaders,
    contestants: serializedContestants,
    categories: serializedCategories,
  });
}
