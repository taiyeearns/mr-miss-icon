import Awards from "@/components/Awards";
import Contestants from "@/components/Contestants";
import Hero from "@/components/Hero";
import Tickets from "@/components/Tickets";
import VotePanel from "@/components/VotePanel";
import { VotingProvider } from "@/components/VotingContext";

export default function Home() {
  return (
    <main className="min-h-screen text-ink">
      <Hero />

      <VotingProvider>
        <Contestants />
        <VotePanel />
      </VotingProvider>

      <Awards />

      <Tickets />
    </main>
  );
}
