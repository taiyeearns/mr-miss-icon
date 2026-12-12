import { NextResponse } from "next/server";
import type { VoteTargetType } from "@/types/database";
import { canAdjustVotes } from "@/lib/admin-permissions";
import { revalidatePublicSiteCache } from "@/lib/admin/contestants";
import { recordAdminAuditLog } from "@/lib/admin/registrations-people";
import { fetchAdminVotingControlData } from "@/lib/admin/voting-transactions";
import { getAdminSession } from "@/lib/supabase/admin-auth";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import {
  getAuthoritativeTargetVoteBreakdown,
  syncTargetCachedVotes,
} from "@/lib/vote-totals";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const rawType = searchParams.get("targetType");
  const targetId = (searchParams.get("targetId") ?? "").trim();

  if (
    (rawType !== "contestant" && rawType !== "award_nominee") ||
    !UUID_PATTERN.test(targetId)
  ) {
    return NextResponse.json(
      { error: "Valid targetType and targetId are required." },
      { status: 400 }
    );
  }

  const admin = createAdminSupabaseClient();
  const col = rawType === "contestant" ? "contestant_id" : "nominee_id";
  const [adjRes, profRes] = await Promise.all([
    admin
      .from("vote_adjustments")
      .select("id, quantity_delta, reason, admin_id, created_at")
      .eq("target_type", rawType)
      .eq(col, targetId)
      .order("created_at", { ascending: false })
      .limit(20),
    admin.from("admin_profiles").select("id, display_name"),
  ]);

  const adminNames = new Map<string, string>();
  for (const prof of profRes.data ?? []) {
    adminNames.set(prof.id, prof.display_name);
  }

  const items = (adjRes.data ?? []).map((row) => ({
    id: row.id,
    quantityDelta: row.quantity_delta,
    reason: row.reason,
    adminName: adminNames.get(row.admin_id) ?? "Super admin",
    createdAt: row.created_at,
  }));

  return NextResponse.json({ ok: true, items });
}

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  if (!canAdjustVotes(session.role)) {
    return NextResponse.json(
      { error: "Only a super admin can make manual vote adjustments." },
      { status: 403 }
    );
  }

  const body = (await request.json().catch(() => null)) as {
    targetType?: unknown;
    targetId?: unknown;
    quantityDelta?: unknown;
    reason?: unknown;
  } | null;

  if (!body) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const targetType: VoteTargetType | null =
    body.targetType === "contestant" || body.targetType === "award_nominee"
      ? body.targetType
      : null;
  const targetId = typeof body.targetId === "string" ? body.targetId.trim() : "";
  const quantityDelta = Number(body.quantityDelta);
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";

  if (!targetType || !UUID_PATTERN.test(targetId)) {
    return NextResponse.json(
      { error: "Select a valid contestant or award nominee." },
      { status: 400 }
    );
  }

  if (
    !Number.isFinite(quantityDelta) ||
    !Number.isInteger(quantityDelta) ||
    quantityDelta === 0 ||
    Math.abs(quantityDelta) > 100000
  ) {
    return NextResponse.json(
      {
        error:
          "Enter a whole non-zero vote adjustment between -100,000 and 100,000.",
      },
      { status: 400 }
    );
  }

  if (reason.length < 3 || reason.length > 500) {
    return NextResponse.json(
      { error: "Provide a clear reason (between 3 and 500 characters)." },
      { status: 400 }
    );
  }

  const admin = createAdminSupabaseClient();
  let targetName = "";

  if (targetType === "contestant") {
    const { data: contestant } = await admin
      .from("contestants")
      .select("id, person_id, title")
      .eq("id", targetId)
      .maybeSingle();

    if (!contestant) {
      return NextResponse.json(
        { error: "Contestant not found." },
        { status: 404 }
      );
    }

    const { data: person } = await admin
      .from("people")
      .select("full_name")
      .eq("id", contestant.person_id)
      .maybeSingle();

    targetName = person?.full_name ?? contestant.title;
  } else {
    const { data: nominee } = await admin
      .from("award_nominees")
      .select("id, display_name")
      .eq("id", targetId)
      .maybeSingle();

    if (!nominee) {
      return NextResponse.json(
        { error: "Award nominee not found." },
        { status: 404 }
      );
    }

    targetName = nominee.display_name;
  }

  const currentBreakdown = await getAuthoritativeTargetVoteBreakdown(
    targetType,
    targetId
  );

  if (currentBreakdown.authoritativeVotes + quantityDelta < 0) {
    return NextResponse.json(
      {
        error: `Cannot reduce votes below zero (current total is ${currentBreakdown.authoritativeVotes}).`,
      },
      { status: 400 }
    );
  }

  const { data: createdAdj, error: insertErr } = await admin
    .from("vote_adjustments")
    .insert({
      target_type: targetType,
      contestant_id: targetType === "contestant" ? targetId : null,
      nominee_id: targetType === "award_nominee" ? targetId : null,
      quantity_delta: quantityDelta,
      reason,
      admin_id: session.userId,
    })
    .select("id, created_at")
    .single();

  if (insertErr || !createdAdj) {
    console.error("Failed inserting vote_adjustments:", insertErr);
    return NextResponse.json(
      { error: "Unable to save manual vote adjustment." },
      { status: 500 }
    );
  }

  const nextBreakdown = await syncTargetCachedVotes(targetType, targetId);

  await recordAdminAuditLog({
    adminId: session.userId,
    action: "manual_vote_adjustment",
    targetType,
    targetId,
    details: {
      adjustmentId: createdAdj.id,
      targetName,
      quantityDelta,
      previousVotes: currentBreakdown.authoritativeVotes,
      nextVotes: nextBreakdown.authoritativeVotes,
      reason,
      adminName: session.displayName,
    },
  });

  revalidatePublicSiteCache();
  const votingControl = await fetchAdminVotingControlData();

  return NextResponse.json({
    ok: true,
    adjustmentId: createdAdj.id,
    nextVotes: nextBreakdown.authoritativeVotes,
    ...votingControl,
  });
}
