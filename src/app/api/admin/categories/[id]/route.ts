import { NextResponse } from "next/server";
import type { Database } from "@/types/database";
import { canDeleteRecords, canEditContent } from "@/lib/admin-permissions";
import {
  fetchAdminCategoriesData,
  revalidatePublicSiteCache,
} from "@/lib/admin/awards";
import { recordAdminAuditLog } from "@/lib/admin/registrations-people";
import { getAdminSession } from "@/lib/supabase/admin-auth";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  if (!canEditContent(session.role)) {
    return NextResponse.json(
      { error: "Your role does not allow editing award categories." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) {
    return NextResponse.json({ error: "Invalid category id." }, { status: 400 });
  }

  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  if (!body) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const admin = createAdminSupabaseClient();
  const { data: existing } = await admin
    .from("award_categories")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Category not found." }, { status: 404 });
  }

  const updates: Database["public"]["Tables"]["award_categories"]["Update"] = {};
  const auditTags: string[] = [];

  if (typeof body.name === "string") {
    const name = body.name.trim();
    if (name.length < 2) {
      return NextResponse.json(
        { error: "Category name must be at least 2 characters." },
        { status: 400 }
      );
    }
    updates.name = name;
  }

  if (typeof body.description === "string" || body.description === null) {
    updates.description =
      typeof body.description === "string" ? body.description.trim() || null : null;
  }

  if (
    typeof body.displayOrder === "number" &&
    Number.isFinite(body.displayOrder)
  ) {
    updates.display_order = Math.max(0, Math.floor(body.displayOrder));
  }

  if (typeof body.isArchived === "boolean") {
    updates.is_archived = body.isArchived;
    if (body.isArchived) {
      updates.is_published = false;
      auditTags.push("archive_award_category");
    } else {
      auditTags.push("restore_award_category");
    }
  }

  if (typeof body.isPublished === "boolean") {
    const willBeArchived =
      typeof updates.is_archived === "boolean"
        ? updates.is_archived
        : existing.is_archived;

    if (body.isPublished) {
      if (willBeArchived) {
        return NextResponse.json(
          { error: "Restore this category from archive before publishing." },
          { status: 400 }
        );
      }

      const { count } = await admin
        .from("award_nominees")
        .select("id", { count: "exact", head: true })
        .eq("category_id", id);

      if ((count ?? 0) === 0) {
        return NextResponse.json(
          {
            error:
              "Cannot publish an empty category. Add at least one nominee first.",
          },
          { status: 400 }
        );
      }
      updates.is_published = true;
      auditTags.push("publish_award_category");
    } else {
      updates.is_published = false;
      auditTags.push("unpublish_award_category");
    }
  }

  if (Object.keys(updates).length > 0) {
    const { error } = await admin
      .from("award_categories")
      .update(updates)
      .eq("id", id);

    if (error) {
      return NextResponse.json(
        { error: "Failed to save category updates." },
        { status: 500 }
      );
    }

    await recordAdminAuditLog({
      adminId: session.userId,
      action:
        auditTags.length > 0 ? auditTags.join(",") : "update_award_category",
      targetType: "award_categories",
      targetId: id,
      details: { updatedFields: Object.keys(updates) },
    });

    revalidatePublicSiteCache();
  }

  const data = await fetchAdminCategoriesData();
  return NextResponse.json({ ok: true, ...data });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  if (!canDeleteRecords(session.role)) {
    return NextResponse.json(
      { error: "Only a super admin can delete award categories." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) {
    return NextResponse.json({ error: "Invalid category id." }, { status: 400 });
  }

  const admin = createAdminSupabaseClient();
  const { data: existing } = await admin
    .from("award_categories")
    .select("id, name")
    .eq("id", id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Category not found." }, { status: 404 });
  }

  const { data: nominees } = await admin
    .from("award_nominees")
    .select("id, cached_votes")
    .eq("category_id", id);

  const hasVotes = (nominees ?? []).some((n) => (n.cached_votes ?? 0) > 0);
  if ((nominees ?? []).length > 0 || hasVotes) {
    return NextResponse.json(
      {
        error:
          "This category has nominees or recorded votes. Archive it instead so history is preserved.",
      },
      { status: 409 }
    );
  }

  const { error: delErr } = await admin
    .from("award_categories")
    .delete()
    .eq("id", id);

  if (delErr) {
    return NextResponse.json(
      {
        error:
          "Unable to delete category because records reference it. Archive it instead.",
      },
      { status: 409 }
    );
  }

  await recordAdminAuditLog({
    adminId: session.userId,
    action: "delete_award_category",
    targetType: "award_categories",
    targetId: id,
    details: { name: existing.name },
  });

  revalidatePublicSiteCache();
  const data = await fetchAdminCategoriesData();
  return NextResponse.json({ ok: true, ...data });
}
