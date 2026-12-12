import { NextResponse } from "next/server";
import { canEditContent } from "@/lib/admin-permissions";
import {
  fetchAdminCategoriesData,
  revalidatePublicSiteCache,
} from "@/lib/admin/awards";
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
      { error: "Your role does not allow reordering categories." },
      { status: 403 }
    );
  }

  const body = (await request.json().catch(() => null)) as {
    items?: unknown;
  } | null;

  if (!Array.isArray(body?.items) || body.items.length === 0) {
    return NextResponse.json(
      { error: "Provide an ordered list of categories." },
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
      { error: "No valid category orders provided." },
      { status: 400 }
    );
  }

  const admin = createAdminSupabaseClient();
  const results = await Promise.all(
    normalized.map((item) =>
      admin
        .from("award_categories")
        .update({ display_order: item.displayOrder })
        .eq("id", item.id)
    )
  );

  if (results.some((r) => r.error)) {
    return NextResponse.json(
      { error: "Failed to save category order." },
      { status: 500 }
    );
  }

  await recordAdminAuditLog({
    adminId: session.userId,
    action: "reorder_award_categories",
    targetType: "award_categories",
    details: { count: normalized.length },
  });

  revalidatePublicSiteCache();
  const data = await fetchAdminCategoriesData();
  return NextResponse.json({ ok: true, ...data });
}
