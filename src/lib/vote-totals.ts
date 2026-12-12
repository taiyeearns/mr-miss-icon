import "server-only";

import type { VoteTargetType } from "@/types/database";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

export interface TargetVoteBreakdown {
  txVotes: number;
  adjustmentVotes: number;
  authoritativeVotes: number;
}

export async function getAuthoritativeTargetVoteBreakdown(
  targetType: VoteTargetType,
  targetId: string
): Promise<TargetVoteBreakdown> {
  const admin = createAdminSupabaseClient();
  const col = targetType === "contestant" ? "contestant_id" : "nominee_id";

  const [txRes, adjRes] = await Promise.all([
    admin
      .from("vote_transactions")
      .select("quantity")
      .eq("target_type", targetType)
      .eq(col, targetId)
      .eq("status", "success"),
    admin
      .from("vote_adjustments")
      .select("quantity_delta")
      .eq("target_type", targetType)
      .eq(col, targetId),
  ]);

  let txVotes = 0;
  for (const row of txRes.data ?? []) {
    txVotes += row.quantity;
  }

  let adjustmentVotes = 0;
  for (const row of adjRes.data ?? []) {
    adjustmentVotes += row.quantity_delta;
  }

  return {
    txVotes,
    adjustmentVotes,
    authoritativeVotes: Math.max(0, txVotes + adjustmentVotes),
  };
}

export async function syncTargetCachedVotes(
  targetType: VoteTargetType,
  targetId: string
): Promise<TargetVoteBreakdown> {
  const admin = createAdminSupabaseClient();
  const breakdown = await getAuthoritativeTargetVoteBreakdown(
    targetType,
    targetId
  );

  const table =
    targetType === "contestant" ? "contestants" : "award_nominees";
  const { error } = await admin
    .from(table)
    .update({ cached_votes: breakdown.authoritativeVotes })
    .eq("id", targetId);

  if (error) {
    console.error(`Failed syncing cached_votes for ${table}/${targetId}:`, error);
  }

  return breakdown;
}

export async function reconcileAllCachedVotes(): Promise<{
  checkedContestants: number;
  updatedContestants: number;
  checkedNominees: number;
  updatedNominees: number;
}> {
  const admin = createAdminSupabaseClient();

  const [contestantsRes, nomineesRes, txRes, adjRes] = await Promise.all([
    admin.from("contestants").select("id, cached_votes"),
    admin.from("award_nominees").select("id, cached_votes"),
    admin
      .from("vote_transactions")
      .select("target_type, contestant_id, nominee_id, quantity")
      .eq("status", "success"),
    admin
      .from("vote_adjustments")
      .select("target_type, contestant_id, nominee_id, quantity_delta"),
  ]);

  const contestantTotals = new Map<string, number>();
  const nomineeTotals = new Map<string, number>();

  for (const tx of txRes.data ?? []) {
    if (tx.target_type === "contestant" && tx.contestant_id) {
      contestantTotals.set(
        tx.contestant_id,
        (contestantTotals.get(tx.contestant_id) ?? 0) + tx.quantity
      );
    } else if (tx.target_type === "award_nominee" && tx.nominee_id) {
      nomineeTotals.set(
        tx.nominee_id,
        (nomineeTotals.get(tx.nominee_id) ?? 0) + tx.quantity
      );
    }
  }

  for (const adj of adjRes.data ?? []) {
    if (adj.target_type === "contestant" && adj.contestant_id) {
      contestantTotals.set(
        adj.contestant_id,
        (contestantTotals.get(adj.contestant_id) ?? 0) + adj.quantity_delta
      );
    } else if (adj.target_type === "award_nominee" && adj.nominee_id) {
      nomineeTotals.set(
        adj.nominee_id,
        (nomineeTotals.get(adj.nominee_id) ?? 0) + adj.quantity_delta
      );
    }
  }

  let updatedContestants = 0;
  for (const c of contestantsRes.data ?? []) {
    const expected = Math.max(0, contestantTotals.get(c.id) ?? 0);
    if (c.cached_votes !== expected) {
      const { error } = await admin
        .from("contestants")
        .update({ cached_votes: expected })
        .eq("id", c.id);
      if (!error) updatedContestants += 1;
    }
  }

  let updatedNominees = 0;
  for (const n of nomineesRes.data ?? []) {
    const expected = Math.max(0, nomineeTotals.get(n.id) ?? 0);
    if (n.cached_votes !== expected) {
      const { error } = await admin
        .from("award_nominees")
        .update({ cached_votes: expected })
        .eq("id", n.id);
      if (!error) updatedNominees += 1;
    }
  }

  return {
    checkedContestants: (contestantsRes.data ?? []).length,
    updatedContestants,
    checkedNominees: (nomineesRes.data ?? []).length,
    updatedNominees,
  };
}
