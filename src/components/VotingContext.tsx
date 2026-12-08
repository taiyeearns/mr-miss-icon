"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import { CONTESTANTS, type Contestant } from "@/data/contestants";
import { useLenis } from "@/components/ui/SmoothScroll";

interface VotingContextValue {
  contestants: Contestant[];
  selectedContestantId: number;
  selectionTrigger: number;
  setSelectedContestantId: (id: number) => void;
  selectContestantAndScroll: (id: number) => void;
  addVotesToContestant: (id: number, quantity: number) => void;
}

const VotingContext = createContext<VotingContextValue | null>(null);

export function VotingProvider({ children }: { children: ReactNode }) {
  const [contestants, setContestants] = useState<Contestant[]>(CONTESTANTS);
  const [selectedContestantId, setSelectedContestantId] = useState<number>(
    CONTESTANTS[0].id
  );
  const [selectionTrigger, setSelectionTrigger] = useState<number>(0);
  const lenis = useLenis();

  const selectContestantAndScroll = useCallback(
    (id: number) => {
      setSelectedContestantId(id);
      setSelectionTrigger((n) => n + 1);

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
    },
    [lenis]
  );

  const addVotesToContestant = useCallback((id: number, quantity: number) => {
    setContestants((prev) =>
      prev.map((c) => (c.id === id ? { ...c, votes: c.votes + quantity } : c))
    );
  }, []);

  return (
    <VotingContext.Provider
      value={{
        contestants,
        selectedContestantId,
        selectionTrigger,
        setSelectedContestantId,
        selectContestantAndScroll,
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
