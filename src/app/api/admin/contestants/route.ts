import { NextResponse } from "next/server";
import { canEditContent } from "@/lib/admin-permissions";
import {
  copyPrivatePhotoToPublicBucket,
  fetchAdminContestantsData,
  isValidContestantCategory,
  revalidatePublicSiteCache,
} from "@/lib/admin/contestants";
import { recordAdminAuditLog } from "@/lib/admin/registrations-people";
import { getAdminSession } from "@/lib/supabase/admin-auth";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const data = await fetchAdminContestantsData();
  return NextResponse.json({ ok: true, ...data });
}

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  if (!canEditContent(session.role)) {
    return NextResponse.json(
      { error: "Your role does not allow promoting contestants." },
      { status: 403 }
    );
  }

  const body = (await request.json().catch(() => null)) as {
    personId?: unknown;
    title?: unknown;
    category?: unknown;
    displayOrder?: unknown;
    isPublished?: unknown;
    isActive?: unknown;
  } | null;

  const personId = typeof body?.personId === "string" ? body.personId.trim() : "";
  const title = typeof body?.title === "string" ? body.title.trim() : "";
  const rawCategory = typeof body?.category === "string" ? body.category.trim() : "";
  const requestedPublished = body?.isPublished === true;
  const isActive = body?.isActive !== false;

  if (!UUID_PATTERN.test(personId)) {
    return NextResponse.json(
      { error: "Select an existing person to promote." },
      { status: 400 }
    );
  }
  if (title.length < 2) {
    return NextResponse.json(
      { error: "Enter a contestant title (for example, Miss Law or Mr UNIBEN)." },
      { status: 400 }
    );
  }
  if (!isValidContestantCategory(rawCategory)) {
    return NextResponse.json(
      { error: "Select Mr ICON or Miss ICON category." },
      { status: 400 }
    );
  }

  const admin = createAdminSupabaseClient();

  const { data: person, error: personErr } = await admin
    .from("people")
    .select("id, full_name, photo_url")
    .eq("id", personId)
    .maybeSingle();

  if (personErr || !person) {
    return NextResponse.json(
      { error: "Selected person was not found." },
      { status: 404 }
    );
  }

  const { data: existingContestant } = await admin
    .from("contestants")
    .select("id")
    .eq("person_id", personId)
    .maybeSingle();

  if (existingContestant) {
    return NextResponse.json(
      { error: `${person.full_name} is already promoted to a contestant.` },
      { status: 409 }
    );
  }

  let contestantPhotoUrl: string | null = null;
  if (requestedPublished) {
    if (!person.photo_url) {
      return NextResponse.json(
        {
          error:
            "Upload a portrait photo before publishing this contestant. You can promote as unpublished first.",
        },
        { status: 400 }
      );
    }

    const copied = await copyPrivatePhotoToPublicBucket(
      person.photo_url,
      "contestants"
    );
    if (!copied.ok) {
      return NextResponse.json({ error: copied.error }, { status: 400 });
    }
    contestantPhotoUrl = copied.publicUrl;
  }

  let displayOrder: number;
  if (
    typeof body?.displayOrder === "number" &&
    Number.isFinite(body.displayOrder)
  ) {
    displayOrder = Math.max(0, Math.floor(body.displayOrder));
  } else {
    const { data: maxOrderRow } = await admin
      .from("contestants")
      .select("display_order")
      .order("display_order", { ascending: false })
      .limit(1)
      .maybeSingle();
    displayOrder = (maxOrderRow?.display_order ?? 0) + 1;
  }

  const { data: inserted, error: insertErr } = await admin
    .from("contestants")
    .insert({
      person_id: personId,
      title,
      category: rawCategory,
      photo_url: contestantPhotoUrl,
      display_order: displayOrder,
      is_published: requestedPublished,
      is_active: isActive,
      promoted_by: session.userId,
    })
    .select("id")
    .single();

  if (insertErr || !inserted) {
    return NextResponse.json(
      { error: "Unable to create contestant record." },
      { status: 500 }
    );
  }

  await recordAdminAuditLog({
    adminId: session.userId,
    action: "promote_to_contestant",
    targetType: "people",
    targetId: personId,
    details: {
      contestantId: inserted.id,
      title,
      category: rawCategory,
      isPublished: requestedPublished,
    },
  });

  revalidatePublicSiteCache();
  const data = await fetchAdminContestantsData();
  return NextResponse.json(
    { ok: true, id: inserted.id, ...data },
    { status: 201 }
  );
}
