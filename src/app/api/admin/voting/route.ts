import { NextResponse } from "next/server";
import type { Database } from "@/types/database";
import { canManageSettings } from "@/lib/admin-permissions";
import { revalidatePublicSiteCache } from "@/lib/admin/contestants";
import { recordAdminAuditLog } from "@/lib/admin/registrations-people";
import { fetchAdminVotingControlData } from "@/lib/admin/voting-transactions";
import { getAdminSession } from "@/lib/supabase/admin-auth";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const data = await fetchAdminVotingControlData();
  return NextResponse.json({ ok: true, ...data });
}

export async function PATCH(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  if (!canManageSettings(session.role)) {
    return NextResponse.json(
      {
        error:
          "Only a super admin can change voting switches, prices, or schedules.",
      },
      { status: 403 }
    );
  }

  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  if (!body) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const admin = createAdminSupabaseClient();
  const { data: current, error: fetchErr } = await admin
    .from("site_settings")
    .select("*")
    .eq("id", 1)
    .single();

  if (fetchErr || !current) {
    return NextResponse.json(
      { error: "Unable to load current site settings." },
      { status: 500 }
    );
  }

  const updates: Database["public"]["Tables"]["site_settings"]["Update"] = {
    updated_by: session.userId,
  };
  const auditEntries: {
    action: string;
    details: Record<string, unknown>;
  }[] = [];

  if (typeof body.votingOpenContestants === "boolean") {
    updates.voting_open_contestants = body.votingOpenContestants;
    if (body.votingOpenContestants !== current.voting_open_contestants) {
      auditEntries.push({
        action: body.votingOpenContestants
          ? "open_contestant_voting"
          : "close_contestant_voting",
        details: {
          competition: "contestants",
          adminName: session.displayName,
          changedAt: new Date().toISOString(),
        },
      });
    }
  }

  if (typeof body.votingOpenAwards === "boolean") {
    updates.voting_open_awards = body.votingOpenAwards;
    if (body.votingOpenAwards !== current.voting_open_awards) {
      auditEntries.push({
        action: body.votingOpenAwards
          ? "open_award_voting"
          : "close_award_voting",
        details: {
          competition: "awards",
          adminName: session.displayName,
          changedAt: new Date().toISOString(),
        },
      });
    }
  }

  if (body.pricePerVoteNaira !== undefined) {
    const parsedPrice = Number(body.pricePerVoteNaira);
    if (
      !Number.isFinite(parsedPrice) ||
      !Number.isInteger(parsedPrice) ||
      parsedPrice < 50 ||
      parsedPrice > 1000000
    ) {
      return NextResponse.json(
        {
          error:
            "Enter a whole naira amount between 50 and 1,000,000 per vote.",
        },
        { status: 400 }
      );
    }
    if (parsedPrice !== current.price_per_vote_naira) {
      updates.price_per_vote_naira = parsedPrice;
      auditEntries.push({
        action: "update_vote_price",
        details: {
          previousPrice: current.price_per_vote_naira,
          nextPrice: parsedPrice,
        },
      });
    }
  }

  if (typeof body.showVoteCounts === "boolean") {
    updates.show_vote_counts = body.showVoteCounts;
  }

  if (typeof body.showLeaders === "boolean") {
    updates.show_leaders = body.showLeaders;
  }

  if (body.votingOpensAt !== undefined) {
    if (body.votingOpensAt === null || body.votingOpensAt === "") {
      updates.voting_opens_at = null;
    } else if (typeof body.votingOpensAt === "string") {
      const parsed = new Date(body.votingOpensAt);
      if (Number.isNaN(parsed.getTime())) {
        return NextResponse.json(
          { error: "Invalid voting start date/time." },
          { status: 400 }
        );
      }
      updates.voting_opens_at = parsed.toISOString();
    }
  }

  if (body.votingClosesAt !== undefined) {
    if (body.votingClosesAt === null || body.votingClosesAt === "") {
      updates.voting_closes_at = null;
    } else if (typeof body.votingClosesAt === "string") {
      const parsed = new Date(body.votingClosesAt);
      if (Number.isNaN(parsed.getTime())) {
        return NextResponse.json(
          { error: "Invalid voting end date/time." },
          { status: 400 }
        );
      }
      updates.voting_closes_at = parsed.toISOString();
    }
  }

  const effectiveOpenAt =
    updates.voting_opens_at !== undefined
      ? updates.voting_opens_at
      : current.voting_opens_at;
  const effectiveCloseAt =
    updates.voting_closes_at !== undefined
      ? updates.voting_closes_at
      : current.voting_closes_at;

  if (
    effectiveOpenAt &&
    effectiveCloseAt &&
    new Date(effectiveCloseAt) <= new Date(effectiveOpenAt)
  ) {
    return NextResponse.json(
      { error: "Voting close date must be after voting open date." },
      { status: 400 }
    );
  }

  const { error: updateErr } = await admin
    .from("site_settings")
    .update(updates)
    .eq("id", 1);

  if (updateErr) {
    return NextResponse.json(
      { error: "Unable to save voting settings." },
      { status: 500 }
    );
  }

  if (auditEntries.length > 0) {
    await Promise.all(
      auditEntries.map((entry) =>
        recordAdminAuditLog({
          adminId: session.userId,
          action: entry.action,
          targetType: "site_settings",
          details: entry.details,
        })
      )
    );
  } else {
    await recordAdminAuditLog({
      adminId: session.userId,
      action: "update_voting_settings",
      targetType: "site_settings",
      details: { updatedFields: Object.keys(updates) },
    });
  }

  revalidatePublicSiteCache();
  const data = await fetchAdminVotingControlData();
  return NextResponse.json({ ok: true, ...data });
}
