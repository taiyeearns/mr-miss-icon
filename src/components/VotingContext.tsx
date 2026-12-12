"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useLenis } from "@/components/ui/SmoothScroll";

export interface PublicContestant {
  id: string | number;
  name: string;
  title: string;
  category?: "mr_icon" | "miss_icon";
  votes: number | null;
  isLeader?: boolean;
  displayOrder?: number;
  img: string;
  alt: string;
}

export interface PublicVoteNomineeOption {
  id: string;
  name: string;
  categoryTitle: string;
  shortLine: string | null;
}

const BLURRED_COMING_SOON_CARDS: PublicContestant[] = [
  {
    id: "preview-1",
    name: "Contestant Coming Soon",
    title: "Class of 2026",
    votes: 0,
    img: "/images/p1.webp",
    alt: "",
  },
  {
    id: "preview-2",
    name: "Contestant Coming Soon",
    title: "Class of 2026",
    votes: 0,
    img: "/images/p2.webp",
    alt: "",
  },
  {
    id: "preview-3",
    name: "Contestant Coming Soon",
    title: "Class of 2026",
    votes: 0,
    img: "/images/p3.webp",
    alt: "",
  },
];

interface VotingContextValue {
  contestants: PublicContestant[];
  awardNominees: PublicVoteNomineeOption[];
  selectedTargetType: "contestant" | "award_nominee";
  selectedContestantId: string | number;
  selectedNomineeId: string;
  selectionTrigger: number;
  votingOpen: boolean;
  votingOpenAwards: boolean;
  anyVotingOpen: boolean;
  showVoteCounts: boolean;
  showLeaders: boolean;
  pricePerVoteNaira: number;
  votingComingSoonMessage: string;
  setSelectedTargetType: (type: "contestant" | "award_nominee") => void;
  setSelectedContestantId: (id: string | number) => void;
  setSelectedNomineeId: (id: string) => void;
  selectContestantAndScroll: (id: string | number) => void;
  selectNomineeAndScroll: (id: string) => void;
  addVotesToContestant: (id: string | number, quantity: number) => void;
}

const DEFAULT_COMING_SOON_MESSAGE =
  "Voting is not live yet and opens once our 2026 finalists are unveiled. Want to compete for the crown or an Icon Award? Registration is open now.";

const VotingContext = createContext<VotingContextValue | null>(null);

export function VotingProvider({
  children,
  votingOpen = false,
  votingOpenAwards = false,
  showVoteCounts = true,
  showLeaders = true,
  pricePerVoteNaira = 1000,
  votingComingSoonMessage = DEFAULT_COMING_SOON_MESSAGE,
  initialContestants = [],
  initialAwardNominees = [],
}: {
  children: ReactNode;
  votingOpen?: boolean;
  votingOpenAwards?: boolean;
  showVoteCounts?: boolean;
  showLeaders?: boolean;
  pricePerVoteNaira?: number;
  votingComingSoonMessage?: string;
  initialContestants?: PublicContestant[];
  initialAwardNominees?: PublicVoteNomineeOption[];
}) {
  const effectiveOpenContestants = votingOpen && initialContestants.length > 0;
  const effectiveOpenAwards =
    votingOpenAwards && initialAwardNominees.length > 0;
  const anyVotingOpen = effectiveOpenContestants || effectiveOpenAwards;

  const [voteDeltas, setVoteDeltas] = useState<Record<string, number>>({});
  const [targetTypeState, setTargetTypeState] = useState<
    "contestant" | "award_nominee"
  >(effectiveOpenContestants ? "contestant" : "award_nominee");
  const [selectedIdState, setSelectedIdState] = useState<string | number>(
    effectiveOpenContestants
      ? initialContestants[0].id
      : BLURRED_COMING_SOON_CARDS[0].id
  );
  const [selectedNomineeState, setSelectedNomineeState] = useState<string>(
    effectiveOpenAwards ? initialAwardNominees[0].id : ""
  );
  const [selectionTrigger, setSelectionTrigger] = useState<number>(0);
  const lenis = useLenis();

  const contestants = useMemo(() => {
    const source = effectiveOpenContestants
      ? initialContestants
      : BLURRED_COMING_SOON_CARDS;
    return source.map((c) => ({
      ...c,
      votes:
        effectiveOpenContestants && showVoteCounts && typeof c.votes === "number"
          ? c.votes + (voteDeltas[String(c.id)] ?? 0)
          : null,
      isLeader: effectiveOpenContestants && showLeaders ? Boolean(c.isLeader) : false,
    }));
  }, [
    effectiveOpenContestants,
    initialContestants,
    showVoteCounts,
    showLeaders,
    voteDeltas,
  ]);

  const selectedTargetType = useMemo(() => {
    if (targetTypeState === "contestant" && effectiveOpenContestants) {
      return "contestant";
    }
    if (targetTypeState === "award_nominee" && effectiveOpenAwards) {
      return "award_nominee";
    }
    return effectiveOpenAwards ? "award_nominee" : "contestant";
  }, [targetTypeState, effectiveOpenContestants, effectiveOpenAwards]);

  const selectedContestantId = useMemo(() => {
    const match = contestants.find(
      (c) => String(c.id) === String(selectedIdState)
    );
    return match ? match.id : contestants[0].id;
  }, [contestants, selectedIdState]);

  const selectedNomineeId = useMemo(() => {
    const match = initialAwardNominees.find(
      (n) => n.id === selectedNomineeState
    );
    return match ? match.id : (initialAwardNominees[0]?.id ?? "");
  }, [initialAwardNominees, selectedNomineeState]);

  const scrollToVoteSection = useCallback(() => {
    const target = document.querySelector<HTMLElement>("#vote");
    if (!target) return;

    if (lenis) {
      lenis.scrollTo(target, { offset: -80, duration: 1.2 });
    } else {
      const reduced = window.matchMedia?.(
        "(prefers-reduced-motion: reduce)"
      )?.matches;
      target.scrollIntoView({
        behavior: reduced ? "auto" : "smooth",
        block: "start",
      });
    }
  }, [lenis]);

  const selectContestantAndScroll = useCallback(
    (id: string | number) => {
      if (!effectiveOpenContestants) return;
      setTargetTypeState("contestant");
      setSelectedIdState(id);
      setSelectionTrigger((n) => n + 1);
      scrollToVoteSection();
    },
    [effectiveOpenContestants, scrollToVoteSection]
  );

  const selectNomineeAndScroll = useCallback(
    (id: string) => {
      if (!effectiveOpenAwards) return;
      setTargetTypeState("award_nominee");
      setSelectedNomineeState(id);
      setSelectionTrigger((n) => n + 1);
      scrollToVoteSection();
    },
    [effectiveOpenAwards, scrollToVoteSection]
  );

  const addVotesToContestant = useCallback(
    (id: string | number, quantity: number) => {
      if (!effectiveOpenContestants) return;
      setVoteDeltas((prev) => ({
        ...prev,
        [String(id)]: (prev[String(id)] ?? 0) + quantity,
      }));
    },
    [effectiveOpenContestants]
  );

  return (
    <VotingContext.Provider
      value={{
        contestants,
        awardNominees: initialAwardNominees,
        selectedTargetType,
        selectedContestantId,
        selectedNomineeId,
        selectionTrigger,
        votingOpen: effectiveOpenContestants,
        votingOpenAwards: effectiveOpenAwards,
        anyVotingOpen,
        showVoteCounts,
        showLeaders,
        pricePerVoteNaira,
        votingComingSoonMessage,
        setSelectedTargetType: setTargetTypeState,
        setSelectedContestantId: setSelectedIdState,
        setSelectedNomineeId: setSelectedNomineeState,
        selectContestantAndScroll,
        selectNomineeAndScroll,
        addVotesToContestant,
      }}
    >
      {children}
    </VotingContext.Provider>
  );
}

export function useVoting(): VotingContextValue {
  const ctx = useContext(VotingContext);
  if (!ctx) {
    throw new Error("useVoting must be used within a VotingProvider");
  }
  return ctx;
}
