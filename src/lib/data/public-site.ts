import { cacheLife, cacheTag } from "next/cache";
import { DEFAULT_AWARD_CATEGORY_TITLES } from "@/lib/award-constants";
import { hasSupabasePublicEnv } from "@/lib/supabase/env";
import { createPublicSupabaseClient } from "@/lib/supabase/public";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

export interface PublicRegistrationMeta {
  registrationOpen: boolean;
  votingOpenContestants: boolean;
  votingOpenAwards: boolean;
  nomineesPublished: boolean;
  pricePerVoteNaira: number;
  showVoteCounts: boolean;
  showLeaders: boolean;
  votingComingSoonMessage: string;
  nomineesComingSoonMessage: string;
  stickyBarText: string;
  categories: { id: string; name: string }[];
}

export interface PublicAwardNominee {
  id: string;
  name: string;
  shortLine: string | null;
  img: string;
  votes: number | null;
  isLeader: boolean;
  displayOrder: number;
}

export interface PublicAwardCategory {
  id: string;
  title: string;
  isPublished: boolean;
  nominees: PublicAwardNominee[];
}

export interface PublicAwardsData {
  nomineesPublished: boolean;
  votingOpenAwards: boolean;
  showVoteCounts: boolean;
  showLeaders: boolean;
  nomineesComingSoonMessage: string;
  categories: PublicAwardCategory[];
}

const DEFAULT_STICKY_TEXT = "Registration is open for Mr & Miss ICON 2026";
const DEFAULT_VOTING_MESSAGE =
  "Voting is not live yet and opens once our 2026 finalists are unveiled. Want to compete for the crown or an Icon Award? Registration is open now.";
const DEFAULT_NOMINEES_MESSAGE =
  "Award nominees will be revealed soon. The full shortlist for award night is on the way. Applying as a nominee or putting a creative forward? Registration is open now.";

export async function getPublicRegistrationMeta(): Promise<PublicRegistrationMeta> {
  "use cache";
  cacheTag("public-site-data");
  cacheLife({ revalidate: 60 });

  if (!hasSupabasePublicEnv()) {
    return {
      registrationOpen: true,
      votingOpenContestants: false,
      votingOpenAwards: false,
      nomineesPublished: false,
      pricePerVoteNaira: 1000,
      showVoteCounts: true,
      showLeaders: true,
      votingComingSoonMessage: DEFAULT_VOTING_MESSAGE,
      nomineesComingSoonMessage: DEFAULT_NOMINEES_MESSAGE,
      stickyBarText: DEFAULT_STICKY_TEXT,
      categories: [],
    };
  }

  try {
    const publicClient = createPublicSupabaseClient();
    const adminClient = process.env.SUPABASE_SERVICE_ROLE_KEY
      ? createAdminSupabaseClient()
      : null;

    let registrationOpen = true;
    let votingOpenContestants = false;
    let votingOpenAwards = false;
    let nomineesPublished = false;
    let pricePerVoteNaira = 1000;
    let showVoteCounts = true;
    let showLeaders = true;
    let votingComingSoonMessage = DEFAULT_VOTING_MESSAGE;
    let nomineesComingSoonMessage = DEFAULT_NOMINEES_MESSAGE;
    let stickyBarText = DEFAULT_STICKY_TEXT;

    const [settingsRes, categoryRes] = await Promise.all([
      publicClient
        ? publicClient
            .from("public_site_settings")
            .select(
              "registration_open, voting_open_contestants, voting_open_awards, nominees_published, price_per_vote_naira, show_vote_counts, show_leaders, voting_coming_soon_message, nominees_coming_soon_message, sticky_bar_text"
            )
            .maybeSingle()
        : Promise.resolve({ data: null }),
      adminClient
        ? adminClient
            .from("award_categories")
            .select("id, name")
            .eq("is_archived", false)
            .order("display_order", { ascending: true })
            .order("created_at", { ascending: true })
        : Promise.resolve({ data: null }),
    ]);

    const settings = settingsRes.data;
    if (settings) {
      registrationOpen = Boolean(settings.registration_open);
      votingOpenContestants = Boolean(settings.voting_open_contestants);
      votingOpenAwards = Boolean(settings.voting_open_awards);
      nomineesPublished = Boolean(settings.nominees_published);
      if (
        typeof settings.price_per_vote_naira === "number" &&
        settings.price_per_vote_naira > 0
      ) {
        pricePerVoteNaira = settings.price_per_vote_naira;
      }
      showVoteCounts = Boolean(settings.show_vote_counts);
      showLeaders = Boolean(settings.show_leaders);
      if (settings.voting_coming_soon_message) {
        votingComingSoonMessage = settings.voting_coming_soon_message;
      }
      if (settings.nominees_coming_soon_message) {
        nomineesComingSoonMessage = settings.nominees_coming_soon_message;
      }
      if (settings.sticky_bar_text) {
        stickyBarText = settings.sticky_bar_text;
      }
    }

    const categories: { id: string; name: string }[] = categoryRes.data ?? [];

    return {
      registrationOpen,
      votingOpenContestants,
      votingOpenAwards,
      nomineesPublished,
      pricePerVoteNaira,
      showVoteCounts,
      showLeaders,
      votingComingSoonMessage,
      nomineesComingSoonMessage,
      stickyBarText,
      categories,
    };
  } catch {
    return {
      registrationOpen: true,
      votingOpenContestants: false,
      votingOpenAwards: false,
      nomineesPublished: false,
      pricePerVoteNaira: 1000,
      showVoteCounts: true,
      showLeaders: true,
      votingComingSoonMessage: DEFAULT_VOTING_MESSAGE,
      nomineesComingSoonMessage: DEFAULT_NOMINEES_MESSAGE,
      stickyBarText: DEFAULT_STICKY_TEXT,
      categories: [],
    };
  }
}

const DEFAULT_AWARD_CATEGORY_SHELLS: PublicAwardCategory[] =
  DEFAULT_AWARD_CATEGORY_TITLES.map((category) => ({
    id: category.id,
    title: category.title,
    isPublished: false,
    nominees: [],
  }));

export async function getPublicAwardsData(): Promise<PublicAwardsData> {
  "use cache";
  cacheTag("public-site-data");
  cacheLife({ revalidate: 60 });

  if (!hasSupabasePublicEnv()) {
    return {
      nomineesPublished: false,
      votingOpenAwards: false,
      showVoteCounts: true,
      showLeaders: true,
      nomineesComingSoonMessage: DEFAULT_NOMINEES_MESSAGE,
      categories: DEFAULT_AWARD_CATEGORY_SHELLS,
    };
  }

  try {
    const publicClient = createPublicSupabaseClient();
    const adminClient = process.env.SUPABASE_SERVICE_ROLE_KEY
      ? createAdminSupabaseClient()
      : null;

    let nomineesPublished = false;
    let votingOpenAwards = false;
    let showVoteCounts = true;
    let showLeaders = true;
    let nomineesComingSoonMessage = DEFAULT_NOMINEES_MESSAGE;

    const [settingsRes, categoryRes] = await Promise.all([
      publicClient
        ? publicClient
            .from("public_site_settings")
            .select(
              "nominees_published, voting_open_awards, show_vote_counts, show_leaders, nominees_coming_soon_message"
            )
            .maybeSingle()
        : Promise.resolve({ data: null }),
      adminClient
        ? adminClient
            .from("award_categories")
            .select("id, name, is_published")
            .eq("is_archived", false)
            .order("display_order", { ascending: true })
            .order("created_at", { ascending: true })
        : Promise.resolve({ data: null }),
    ]);

    const settings = settingsRes.data;
    if (settings) {
      nomineesPublished = Boolean(settings.nominees_published);
      votingOpenAwards = Boolean(settings.voting_open_awards);
      showVoteCounts = Boolean(settings.show_vote_counts);
      showLeaders = Boolean(settings.show_leaders);
      if (settings.nominees_coming_soon_message) {
        nomineesComingSoonMessage = settings.nominees_coming_soon_message;
      }
    }

    const rawCategories: { id: string; name: string; is_published: boolean }[] =
      categoryRes.data ?? [];

    if (rawCategories.length === 0) {
      return {
        nomineesPublished: false,
        votingOpenAwards: false,
        showVoteCounts,
        showLeaders,
        nomineesComingSoonMessage,
        categories: DEFAULT_AWARD_CATEGORY_SHELLS,
      };
    }

    const nomineesByCategory = new Map<string, PublicAwardNominee[]>();

    if (
      nomineesPublished &&
      publicClient &&
      rawCategories.some((cat) => cat.is_published)
    ) {
      const { data: nomineeRows } = await publicClient
        .from("public_award_nominees")
        .select(
          "id, category_id, display_name, short_line, photo_url, display_order, votes"
        )
        .order("display_order", { ascending: true });

      // Compute category leaders without ever exposing counts when show_vote_counts is off
      const internalVotesById = new Map<string, number>();
      if (
        votingOpenAwards &&
        showLeaders &&
        !showVoteCounts &&
        process.env.SUPABASE_SERVICE_ROLE_KEY
      ) {
        const adminClient = createAdminSupabaseClient();
        const { data: internalRows } = await adminClient
          .from("award_nominees")
          .select("id, cached_votes")
          .eq("is_published", true);
        for (const r of internalRows ?? []) {
          internalVotesById.set(r.id, r.cached_votes);
        }
      }

      if (nomineeRows) {
        const rawByCat = new Map<
          string,
          {
            id: string;
            name: string;
            shortLine: string | null;
            img: string;
            displayOrder: number;
            publicVotes: number | null;
            rankingScore: number;
          }[]
        >();

        for (const row of nomineeRows) {
          if (!row.category_id || !row.photo_url) continue;
          const publicVotes =
            votingOpenAwards && showVoteCounts && typeof row.votes === "number"
              ? row.votes
              : null;
          const rankingScore =
            publicVotes !== null
              ? publicVotes
              : (internalVotesById.get(row.id) ?? 0);

          const arr = rawByCat.get(row.category_id) ?? [];
          arr.push({
            id: row.id,
            name: row.display_name,
            shortLine: row.short_line,
            img: row.photo_url,
            displayOrder: row.display_order ?? 0,
            publicVotes,
            rankingScore,
          });
          rawByCat.set(row.category_id, arr);
        }

        for (const [catId, list] of rawByCat.entries()) {
          const maxScore = list.reduce(
            (m, item) => (item.rankingScore > m ? item.rankingScore : m),
            0
          );

          const mapped: PublicAwardNominee[] = list.map((item) => ({
            id: item.id,
            name: item.name,
            shortLine: item.shortLine,
            img: item.img,
            votes: item.publicVotes,
            isLeader: Boolean(
              votingOpenAwards &&
                showLeaders &&
                maxScore > 0 &&
                item.rankingScore === maxScore
            ),
            displayOrder: item.displayOrder,
          }));

          if (votingOpenAwards && showVoteCounts) {
            mapped.sort(
              (a, b) =>
                (b.votes ?? 0) - (a.votes ?? 0) ||
                a.displayOrder - b.displayOrder
            );
          } else {
            mapped.sort((a, b) => a.displayOrder - b.displayOrder);
          }

          nomineesByCategory.set(catId, mapped);
        }
      }
    }

    const categories: PublicAwardCategory[] = rawCategories.map((cat) => {
      const isLive = nomineesPublished && cat.is_published;
      return {
        id: cat.id,
        title: cat.name,
        isPublished: isLive,
        nominees: isLive ? (nomineesByCategory.get(cat.id) ?? []) : [],
      };
    });

    return {
      nomineesPublished,
      votingOpenAwards,
      showVoteCounts,
      showLeaders,
      nomineesComingSoonMessage,
      categories,
    };
  } catch {
    return {
      nomineesPublished: false,
      votingOpenAwards: false,
      showVoteCounts: true,
      showLeaders: true,
      nomineesComingSoonMessage: DEFAULT_NOMINEES_MESSAGE,
      categories: DEFAULT_AWARD_CATEGORY_SHELLS,
    };
  }
}

export interface PublicContestantData {
  id: string;
  name: string;
  title: string;
  category: "mr_icon" | "miss_icon";
  img: string;
  alt: string;
  votes: number | null;
  isLeader: boolean;
  displayOrder: number;
}

export async function getPublicContestantsData(): Promise<
  PublicContestantData[]
> {
  "use cache";
  cacheTag("public-site-data");
  cacheLife({ revalidate: 60 });

  if (!hasSupabasePublicEnv()) {
    return [];
  }

  try {
    const publicClient = createPublicSupabaseClient();
    if (!publicClient) return [];

    const [settingsRes, contestantsRes] = await Promise.all([
      publicClient
        .from("public_site_settings")
        .select("voting_open_contestants, show_vote_counts, show_leaders")
        .maybeSingle(),
      publicClient
        .from("public_contestants")
        .select("id, name, title, category, photo_url, votes, display_order")
        .order("display_order", { ascending: true }),
    ]);

    const votingOpen = Boolean(settingsRes.data?.voting_open_contestants);
    const showVoteCounts = Boolean(settingsRes.data?.show_vote_counts);
    const showLeaders = Boolean(settingsRes.data?.show_leaders);

    if (!votingOpen || contestantsRes.error || !contestantsRes.data) {
      return [];
    }

    const rows = contestantsRes.data.filter((row) => Boolean(row.photo_url));
    if (rows.length === 0) return [];

    const internalVotesById = new Map<string, number>();
    if (
      showLeaders &&
      !showVoteCounts &&
      process.env.SUPABASE_SERVICE_ROLE_KEY
    ) {
      const adminClient = createAdminSupabaseClient();
      const { data: internalRows } = await adminClient
        .from("contestants")
        .select("id, cached_votes")
        .eq("is_published", true)
        .eq("is_active", true);
      for (const r of internalRows ?? []) {
        internalVotesById.set(r.id, r.cached_votes);
      }
    }

    let maxScore = 0;
    const scored = rows.map((row) => {
      const publicVotes =
        showVoteCounts && typeof row.votes === "number" ? row.votes : null;
      const rankingScore =
        publicVotes !== null ? publicVotes : (internalVotesById.get(row.id) ?? 0);
      if (rankingScore > maxScore) maxScore = rankingScore;
      return { row, publicVotes, rankingScore };
    });

    const mapped: PublicContestantData[] = scored.map(
      ({ row, publicVotes, rankingScore }) => ({
        id: row.id,
        name: row.name,
        title: row.title,
        category: row.category,
        img: row.photo_url as string,
        alt: `Portrait of ${row.name}, ${row.title}`,
        votes: publicVotes,
        isLeader: Boolean(
          showLeaders && maxScore > 0 && rankingScore === maxScore
        ),
        displayOrder: row.display_order ?? 0,
      })
    );

    if (showVoteCounts) {
      mapped.sort(
        (a, b) =>
          (b.votes ?? 0) - (a.votes ?? 0) || a.displayOrder - b.displayOrder
      );
    } else {
      mapped.sort((a, b) => a.displayOrder - b.displayOrder);
    }

    return mapped;
  } catch {
    return [];
  }
}

export interface PublicStatsData {
  publishedContestantsCount: number;
  publishedCategoriesCount: number;
  pricePerVoteNaira: number;
  finaleDateText: string | null;
  venueText: string | null;
}

export async function getPublicStatsData(): Promise<PublicStatsData> {
  "use cache";
  cacheTag("public-site-data");
  cacheLife({ revalidate: 60 });

  if (!hasSupabasePublicEnv()) {
    return {
      publishedContestantsCount: 0,
      publishedCategoriesCount: 0,
      pricePerVoteNaira: 1000,
      finaleDateText: null,
      venueText: null,
    };
  }

  try {
    const publicClient = createPublicSupabaseClient();
    let pricePerVoteNaira = 1000;
    let finaleDateText: string | null = null;
    let venueText: string | null = null;

    if (publicClient) {
      const { data: settings } = await publicClient
        .from("public_site_settings")
        .select("price_per_vote_naira, finale_date_text, venue_text")
        .maybeSingle();

      if (settings) {
        if (
          typeof settings.price_per_vote_naira === "number" &&
          settings.price_per_vote_naira > 0
        ) {
          pricePerVoteNaira = settings.price_per_vote_naira;
        }
        finaleDateText = settings.finale_date_text ?? null;
        venueText = settings.venue_text ?? null;
      }
    }

    let publishedContestantsCount = 0;
    let publishedCategoriesCount = 0;

    if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
      const adminClient = createAdminSupabaseClient();
      const [contestantCountRes, categoryCountRes] = await Promise.all([
        adminClient
          .from("contestants")
          .select("id", { count: "exact", head: true })
          .eq("is_published", true)
          .eq("is_active", true),
        adminClient
          .from("award_categories")
          .select("id", { count: "exact", head: true })
          .eq("is_published", true)
          .eq("is_archived", false),
      ]);

      publishedContestantsCount = contestantCountRes.count ?? 0;
      publishedCategoriesCount = categoryCountRes.count ?? 0;
    }

    return {
      publishedContestantsCount,
      publishedCategoriesCount,
      pricePerVoteNaira,
      finaleDateText,
      venueText,
    };
  } catch {
    return {
      publishedContestantsCount: 0,
      publishedCategoriesCount: 0,
      pricePerVoteNaira: 1000,
      finaleDateText: null,
      venueText: null,
    };
  }
}
