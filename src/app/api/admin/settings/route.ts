import { NextResponse } from "next/server";
import type { Database } from "@/types/database";
import { canManageSettings } from "@/lib/admin-permissions";
import { revalidatePublicSiteCache } from "@/lib/admin/contestants";
import { recordAdminAuditLog } from "@/lib/admin/registrations-people";
import { fetchAdminSettingsPageData } from "@/lib/admin/settings";
import { getAdminSession } from "@/lib/supabase/admin-auth";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const data = await fetchAdminSettingsPageData();
  return NextResponse.json({ ok: true, ...data });
}

export async function PATCH(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  if (!canManageSettings(session.role)) {
    return NextResponse.json(
      { error: "Only a super admin can update event settings." },
      { status: 403 }
    );
  }

  const body = (await request.json().catch(() => null)) as {
    finaleDateText?: unknown;
    venueText?: unknown;
    registrationOpen?: unknown;
    votingComingSoonMessage?: unknown;
    nomineesComingSoonMessage?: unknown;
    stickyBarText?: unknown;
  } | null;

  if (!body) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const updates: Database["public"]["Tables"]["site_settings"]["Update"] = {
    updated_by: session.userId,
  };
  const changedFields: string[] = [];

  if (body.finaleDateText !== undefined) {
    const val =
      typeof body.finaleDateText === "string" ? body.finaleDateText.trim() : "";
    if (val.length > 140) {
      return NextResponse.json(
        { error: "Finale date text must be 140 characters or fewer." },
        { status: 400 }
      );
    }
    updates.finale_date_text = val ? val : null;
    changedFields.push("finale_date_text");
  }

  if (body.venueText !== undefined) {
    const val = typeof body.venueText === "string" ? body.venueText.trim() : "";
    if (val.length > 140) {
      return NextResponse.json(
        { error: "Venue name must be 140 characters or fewer." },
        { status: 400 }
      );
    }
    updates.venue_text = val ? val : null;
    changedFields.push("venue_text");
  }

  if (typeof body.registrationOpen === "boolean") {
    updates.registration_open = body.registrationOpen;
    changedFields.push("registration_open");
  }

  if (body.votingComingSoonMessage !== undefined) {
    const val =
      typeof body.votingComingSoonMessage === "string"
        ? body.votingComingSoonMessage.trim()
        : "";
    if (val.length < 10 || val.length > 500) {
      return NextResponse.json(
        {
          error:
            "Voting coming soon message must be between 10 and 500 characters.",
        },
        { status: 400 }
      );
    }
    updates.voting_coming_soon_message = val;
    changedFields.push("voting_coming_soon_message");
  }

  if (body.nomineesComingSoonMessage !== undefined) {
    const val =
      typeof body.nomineesComingSoonMessage === "string"
        ? body.nomineesComingSoonMessage.trim()
        : "";
    if (val.length < 10 || val.length > 500) {
      return NextResponse.json(
        {
          error:
            "Nominees coming soon message must be between 10 and 500 characters.",
        },
        { status: 400 }
      );
    }
    updates.nominees_coming_soon_message = val;
    changedFields.push("nominees_coming_soon_message");
  }

  if (body.stickyBarText !== undefined) {
    const val =
      typeof body.stickyBarText === "string" ? body.stickyBarText.trim() : "";
    if (val.length < 4 || val.length > 160) {
      return NextResponse.json(
        { error: "Sticky bar text must be between 4 and 160 characters." },
        { status: 400 }
      );
    }
    updates.sticky_bar_text = val;
    changedFields.push("sticky_bar_text");
  }

  if (changedFields.length === 0) {
    return NextResponse.json(
      { error: "No valid settings fields were provided." },
      { status: 400 }
    );
  }

  const admin = createAdminSupabaseClient();
  const { error: updateErr } = await admin
    .from("site_settings")
    .update(updates)
    .eq("id", 1);

  if (updateErr) {
    return NextResponse.json(
      { error: "Unable to save event settings." },
      { status: 500 }
    );
  }

  await recordAdminAuditLog({
    adminId: session.userId,
    action: "update_event_settings",
    targetType: "site_settings",
    details: {
      changedFields,
      adminName: session.displayName,
    },
  });

  revalidatePublicSiteCache();
  const nextData = await fetchAdminSettingsPageData();
  return NextResponse.json({ ok: true, ...nextData });
}
