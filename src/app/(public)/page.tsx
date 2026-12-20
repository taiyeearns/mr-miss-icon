// Temporarily hidden sections (uncomment imports and JSX blocks below to re-enable):
// import Awards from "@/components/Awards";
import Contestants from "@/components/Contestants";
import Hero from "@/components/Hero";
import RegistrationPromptBand from "@/components/RegistrationPromptBand";
// import Tickets from "@/components/Tickets";
import VotePanel from "@/components/VotePanel";
import { VotingProvider } from "@/components/VotingContext";
import {
  // getPublicAwardsData,
  getPublicContestantsData,
  getPublicRegistrationMeta,
  getPublicStatsData,
} from "@/lib/data/public-site";

export default async function Home() {
  const [
    {
      votingOpenContestants,
      votingOpenAwards,
      showVoteCounts,
      showLeaders,
      pricePerVoteNaira,
      votingComingSoonMessage,
    },
    // awardsData,
    contestantsData,
    statsData,
  ] = await Promise.all([
    getPublicRegistrationMeta(),
    // getPublicAwardsData(),
    getPublicContestantsData(),
    getPublicStatsData(),
  ]);

  /*
  const initialAwardNominees = awardsData.nomineesPublished
    ? awardsData.categories
        .filter((cat) => cat.isPublished)
        .flatMap((cat) =>
          cat.nominees.map((nominee) => ({
            id: nominee.id,
            name: nominee.name,
            categoryTitle: cat.title,
            shortLine: nominee.shortLine,
          }))
        )
    : [];
  */

  return (
    <main className="min-h-screen text-ink">
      <Hero stats={statsData} />

      <VotingProvider
        votingOpen={votingOpenContestants}
        votingOpenAwards={votingOpenAwards}
        showVoteCounts={showVoteCounts}
        showLeaders={showLeaders}
        pricePerVoteNaira={pricePerVoteNaira}
        votingComingSoonMessage={votingComingSoonMessage}
        initialContestants={contestantsData}
        initialAwardNominees={[]}
      >
        <Contestants />
        <RegistrationPromptBand />
        <VotePanel />
        {/* Temporarily hidden: The Icon Awards section (12 categories updated in src/lib/award-constants.ts)
        <Awards
          categories={awardsData.categories}
          nomineesPublished={awardsData.nomineesPublished}
          nomineesComingSoonMessage={awardsData.nomineesComingSoonMessage}
          votingOpenAwards={votingOpenAwards}
          showVoteCounts={awardsData.showVoteCounts}
          showLeaders={awardsData.showLeaders}
        />
        */}
      </VotingProvider>

      {/* Temporarily hidden: Tickets section
      <Tickets />
      */}
    </main>
  );
}
