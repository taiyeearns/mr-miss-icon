import { NextResponse } from "next/server";
import { canAdjustVotes } from "@/lib/admin-permissions";
import { revalidatePublicSiteCache } from "@/lib/admin/contestants";
import { recordAdminAuditLog } from "@/lib/admin/registrations-people";
import { fetchAdminVotingControlData } from "@/lib/admin/voting-transactions";
import { getAdminSession } from "@/lib/supabase/admin-auth";
import { reconcileAllCachedVotes } from "@/lib/vote-totals";

export async function POST() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  if (!canAdjustVotes(session.role)) {
    return NextResponse.json(
      { error: "Only a super admin can reconcile vote totals." },
      { status: 403 }
    );
  }

  const result = await reconcileAllCachedVotes();

  await recordAdminAuditLog({
    adminId: session.userId,
    action: "reconcile_cached_votes",
    targetType: "voting",
    details: {
      ...result,
      adminName: session.displayName,
    },
  });

  revalidatePublicSiteCache();
  const votingControl = await fetchAdminVotingControlData();

  return NextResponse.json({
    ok: true,
    reconcileResult: result,
    ...votingControl,
  });
}
