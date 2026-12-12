import "server-only";

import type { ContestantCategory } from "@/types/database";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

export interface AdminOverviewData {
  kpis: {
    totalRegistrations: number;
    registrationsToday: number;
    registrationsThisWeek: number;
    publishedContestants: number;
    publishedMrCount: number;
    publishedMissCount: number;
    totalCategories: number;
    publishedNominees: number;
    votingOpenContestants: boolean;
    votingOpenAwards: boolean;
    pricePerVoteNaira: number;
    verifiedVotesTotal: number;
    verifiedRevenueNaira: number;
  };
  topContestants: {
    id: string;
    fullName: string;
    title: string;
    category: ContestantCategory;
    votes: number;
    adjustmentDelta: number;
    isPublished: boolean;
  }[];
  categoryLeaders: {
    categoryId: string;
    categoryName: string;
    leaderName: string | null;
    leaderVotes: number;
    totalCategoryVotes: number;
  }[];
  alerts: {
    contestantsMissingPhoto: number;
    nomineesMissingPhoto: number;
    emptyCategories: number;
    staleNewRegistrations: number;
  };
}

export async function fetchAdminOverviewData(): Promise<AdminOverviewData> {
  const admin = createAdminSupabaseClient();
  const now = new Date();
  const todayStartIso = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  ).toISOString();
  const weekCutoffIso = new Date(
    now.getTime() - 7 * 24 * 60 * 60 * 1000
  ).toISOString();
  const staleCutoffIso = new Date(
    now.getTime() - 3 * 24 * 60 * 60 * 1000
  ).toISOString();

  const [
    settingsRes,
    peopleRes,
    contestantsRes,
    categoriesRes,
    nomineesRes,
    txRes,
    adjRes,
  ] = await Promise.all([
    admin.from("site_settings").select("*").eq("id", 1).maybeSingle(),
    admin
      .from("people")
      .select("id, full_name, photo_url, status, created_at"),
    admin
      .from("contestants")
      .select("id, person_id, title, category, photo_url, is_published, is_active, cached_votes"),
    admin
      .from("award_categories")
      .select("id, name, is_published, is_archived")
      .eq("is_archived", false)
      .order("display_order", { ascending: true }),
    admin
      .from("award_nominees")
      .select("id, category_id, person_id, display_name, photo_url, is_published, cached_votes"),
    admin
      .from("vote_transactions")
      .select("target_type, contestant_id, nominee_id, quantity, amount_kobo")
      .eq("status", "success"),
    admin
      .from("vote_adjustments")
      .select("target_type, contestant_id, nominee_id, quantity_delta"),
  ]);

  const settings = settingsRes.data;
  const people = peopleRes.data ?? [];
  const contestants = contestantsRes.data ?? [];
  const categories = categoriesRes.data ?? [];
  const nominees = nomineesRes.data ?? [];

  const personMap = new Map<
    string,
    { fullName: string; photoUrl: string | null }
  >();
  let registrationsToday = 0;
  let registrationsThisWeek = 0;
  let staleNewRegistrations = 0;

  for (const p of people) {
    personMap.set(p.id, { fullName: p.full_name, photoUrl: p.photo_url });
    if (p.created_at >= todayStartIso) registrationsToday += 1;
    if (p.created_at >= weekCutoffIso) registrationsThisWeek += 1;
    if (p.status === "new" && p.created_at < staleCutoffIso) {
      staleNewRegistrations += 1;
    }
  }

  let verifiedVotesTotal = 0;
  let verifiedRevenueKobo = 0;
  const txContestantVotes = new Map<string, number>();
  const txNomineeVotes = new Map<string, number>();

  for (const tx of txRes.data ?? []) {
    verifiedVotesTotal += tx.quantity;
    verifiedRevenueKobo += tx.amount_kobo;
    if (tx.target_type === "contestant" && tx.contestant_id) {
      txContestantVotes.set(
        tx.contestant_id,
        (txContestantVotes.get(tx.contestant_id) ?? 0) + tx.quantity
      );
    } else if (tx.target_type === "award_nominee" && tx.nominee_id) {
      txNomineeVotes.set(
        tx.nominee_id,
        (txNomineeVotes.get(tx.nominee_id) ?? 0) + tx.quantity
      );
    }
  }

  const adjContestantDelta = new Map<string, number>();
  const adjNomineeDelta = new Map<string, number>();

  for (const adj of adjRes.data ?? []) {
    if (adj.target_type === "contestant" && adj.contestant_id) {
      adjContestantDelta.set(
        adj.contestant_id,
        (adjContestantDelta.get(adj.contestant_id) ?? 0) + adj.quantity_delta
      );
    } else if (adj.target_type === "award_nominee" && adj.nominee_id) {
      adjNomineeDelta.set(
        adj.nominee_id,
        (adjNomineeDelta.get(adj.nominee_id) ?? 0) + adj.quantity_delta
      );
    }
  }

  let publishedContestants = 0;
  let publishedMrCount = 0;
  let publishedMissCount = 0;
  let contestantsMissingPhoto = 0;

  const rankedContestants = contestants.map((c) => {
    const person = personMap.get(c.person_id);
    const hasPhoto = Boolean(c.photo_url || person?.photoUrl);
    if (!hasPhoto) contestantsMissingPhoto += 1;
    if (c.is_published && c.is_active) {
      publishedContestants += 1;
      if (c.category === "mr_icon") publishedMrCount += 1;
      if (c.category === "miss_icon") publishedMissCount += 1;
    }
    const delta = adjContestantDelta.get(c.id) ?? 0;
    const authoritativeVotes = Math.max(
      0,
      (txContestantVotes.get(c.id) ?? 0) + delta
    );
    return {
      id: c.id,
      fullName: person?.fullName ?? "Unknown",
      title: c.title,
      category: c.category,
      votes: authoritativeVotes,
      adjustmentDelta: delta,
      isPublished: c.is_published && c.is_active,
    };
  });

  rankedContestants.sort((a, b) => b.votes - a.votes);
  const topContestants = rankedContestants.slice(0, 5);

  let publishedNominees = 0;
  let nomineesMissingPhoto = 0;
  const nomineesByCat = new Map<
    string,
    { displayName: string; votes: number }[]
  >();

  for (const n of nominees) {
    const personPhoto = n.person_id
      ? personMap.get(n.person_id)?.photoUrl
      : null;
    if (!n.photo_url && !personPhoto) nomineesMissingPhoto += 1;
    if (n.is_published) publishedNominees += 1;

    const authoritativeVotes = Math.max(
      0,
      (txNomineeVotes.get(n.id) ?? 0) + (adjNomineeDelta.get(n.id) ?? 0)
    );
    const arr = nomineesByCat.get(n.category_id) ?? [];
    arr.push({ displayName: n.display_name, votes: authoritativeVotes });
    nomineesByCat.set(n.category_id, arr);
  }

  let emptyCategories = 0;
  const categoryLeaders = categories.map((cat) => {
    const noms = nomineesByCat.get(cat.id) ?? [];
    if (noms.length === 0) emptyCategories += 1;
    noms.sort((a, b) => b.votes - a.votes);
    const totalCategoryVotes = noms.reduce((sum, n) => sum + n.votes, 0);
    const top = noms[0] ?? null;

    return {
      categoryId: cat.id,
      categoryName: cat.name,
      leaderName: top ? top.displayName : null,
      leaderVotes: top?.votes ?? 0,
      totalCategoryVotes,
    };
  });

  return {
    kpis: {
      totalRegistrations: people.length,
      registrationsToday,
      registrationsThisWeek,
      publishedContestants,
      publishedMrCount,
      publishedMissCount,
      totalCategories: categories.length,
      publishedNominees,
      votingOpenContestants: Boolean(settings?.voting_open_contestants),
      votingOpenAwards: Boolean(settings?.voting_open_awards),
      pricePerVoteNaira: settings?.price_per_vote_naira ?? 1000,
      verifiedVotesTotal,
      verifiedRevenueNaira: Math.round(verifiedRevenueKobo / 100),
    },
    topContestants,
    categoryLeaders,
    alerts: {
      contestantsMissingPhoto,
      nomineesMissingPhoto,
      emptyCategories,
      staleNewRegistrations,
    },
  };
}
