import { NextResponse } from "next/server";
import { canEditContent } from "@/lib/admin-permissions";
import {
  fetchAdminContestantsData,
  revalidatePublicSiteCache,
} from "@/lib/admin/contestants";
import { recordAdminAuditLog } from "@/lib/admin/registrations-people";
import { getAdminSession } from "@/lib/supabase/admin-auth";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  if (!canEditContent(session.role)) {
    return NextResponse.json(
      { error: "Your role does not allow reordering contestants." },
      { status: 403 }
    );
  }

  const body = (await request.json().catch(() => null)) as {
    items?: unknown;
  } | null;

  if (!Array.isArray(body?.items) || body.items.length === 0) {
    return NextResponse.json(
      { error: "Provide an ordered list of contestants." },
      { status: 400 }
    );
  }

  const normalized: { id: string; displayOrder: number }[] = [];
  for (const raw of body.items) {
    if (
      raw &&
      typeof raw === "object" &&
      typeof (raw as { id?: unknown }).id === "string" &&
      UUID_PATTERN.test((raw as { id: string }).id) &&
      typeof (raw as { displayOrder?: unknown }).displayOrder === "number"
    ) {
      normalized.push({
        id: (raw as { id: string }).id,
        displayOrder: Math.max(
          0,
          Math.floor((raw as { displayOrder: number }).displayOrder)
        ),
      });
    }
  }

  if (normalized.length === 0) {
    return NextResponse.json(
      { error: "No valid contestant orders supplied." },
      { status: 400 }
    );
  }

  const admin = createAdminSupabaseClient();
  const results = await Promise.all(
    normalized.map((item) =>
      admin
        .from("contestants")
        .update({ display_order: item.displayOrder })
        .eq("id", item.id)
    )
  );

  const failed = results.find((r) => r.error);
  if (failed?.error) {
    return NextResponse.json(
      { error: "Failed to save contestant order." },
      { status: 500 }
    );
  }

  await recordAdminAuditLog({
    adminId: session.userId,
    action: "reorder_contestants",
    targetType: "contestants",
    details: { count: normalized.length },
  });

  revalidatePublicSiteCache();
  const data = await fetchAdminContestantsData();
  return NextResponse.json({ ok: true, ...data });
}
