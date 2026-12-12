import { NextResponse } from "next/server";
import { canEditContent } from "@/lib/admin-permissions";
import {
  fetchAdminCategoriesData,
  revalidatePublicSiteCache,
  STARTER_AWARD_CATEGORIES,
} from "@/lib/admin/awards";
import { recordAdminAuditLog } from "@/lib/admin/registrations-people";
import { getAdminSession } from "@/lib/supabase/admin-auth";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const data = await fetchAdminCategoriesData();
  return NextResponse.json({ ok: true, ...data });
}

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  if (!canEditContent(session.role)) {
    return NextResponse.json(
      { error: "Your role does not allow creating award categories." },
      { status: 403 }
    );
  }

  const body = (await request.json().catch(() => null)) as {
    action?: unknown;
    name?: unknown;
    description?: unknown;
    displayOrder?: unknown;
    isPublished?: unknown;
  } | null;

  const admin = createAdminSupabaseClient();

  if (body?.action === "seed_defaults") {
    const { count } = await admin
      .from("award_categories")
      .select("id", { count: "exact", head: true });

    if ((count ?? 0) > 0) {
      return NextResponse.json(
        { error: "Categories already exist in the database." },
        { status: 400 }
      );
    }

    const { error } = await admin
      .from("award_categories")
      .insert(STARTER_AWARD_CATEGORIES);

    if (error) {
      return NextResponse.json(
        { error: "Unable to create starter categories." },
        { status: 500 }
      );
    }

    await recordAdminAuditLog({
      adminId: session.userId,
      action: "seed_starter_award_categories",
      targetType: "award_categories",
      details: { count: STARTER_AWARD_CATEGORIES.length },
    });

    revalidatePublicSiteCache();
    const data = await fetchAdminCategoriesData();
    return NextResponse.json({ ok: true, ...data }, { status: 201 });
  }

  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const description =
    typeof body?.description === "string" ? body.description.trim() || null : null;

  if (name.length < 2) {
    return NextResponse.json(
      { error: "Enter a category name (at least 2 characters)." },
      { status: 400 }
    );
  }

  if (body?.isPublished === true) {
    return NextResponse.json(
      {
        error:
          "Add at least one nominee to this category before publishing it.",
      },
      { status: 400 }
    );
  }

  let displayOrder: number;
  if (
    typeof body?.displayOrder === "number" &&
    Number.isFinite(body.displayOrder)
  ) {
    displayOrder = Math.max(0, Math.floor(body.displayOrder));
  } else {
    const { data: maxRow } = await admin
      .from("award_categories")
      .select("display_order")
      .order("display_order", { ascending: false })
      .limit(1)
      .maybeSingle();
    displayOrder = (maxRow?.display_order ?? 0) + 1;
  }

  const { data: inserted, error } = await admin
    .from("award_categories")
    .insert({
      name,
      description,
      display_order: displayOrder,
      is_published: false,
      is_archived: false,
    })
    .select("id")
    .single();

  if (error || !inserted) {
    return NextResponse.json(
      { error: "Unable to create award category." },
      { status: 500 }
    );
  }

  await recordAdminAuditLog({
    adminId: session.userId,
    action: "create_award_category",
    targetType: "award_categories",
    targetId: inserted.id,
    details: { name },
  });

  revalidatePublicSiteCache();
  const data = await fetchAdminCategoriesData();
  return NextResponse.json(
    { ok: true, id: inserted.id, ...data },
    { status: 201 }
  );
}
