import { NextResponse } from "next/server";
import type { RegistrationStatus } from "@/types/database";
import { canEditContent } from "@/lib/admin-permissions";
import { recordAdminAuditLog } from "@/lib/admin/registrations-people";
import { getAdminSession } from "@/lib/supabase/admin-auth";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

const ALLOWED_STATUSES = new Set<RegistrationStatus>([
  "new",
  "reviewed",
  "contacted",
  "approved",
  "rejected",
]);

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  if (!canEditContent(session.role)) {
    return NextResponse.json(
      { error: "Your role does not allow updating registrations." },
      { status: 403 }
    );
  }

  const body = (await request.json().catch(() => null)) as {
    ids?: unknown;
    status?: unknown;
  } | null;

  const ids = Array.isArray(body?.ids)
    ? body.ids.filter(
        (id): id is string => typeof id === "string" && UUID_PATTERN.test(id)
      )
    : [];
  const status = typeof body?.status === "string" ? body.status : "";

  if (ids.length === 0) {
    return NextResponse.json(
      { error: "Select at least one registration." },
      { status: 400 }
    );
  }

  if (!ALLOWED_STATUSES.has(status as RegistrationStatus)) {
    return NextResponse.json({ error: "Invalid status value." }, { status: 400 });
  }

  const admin = createAdminSupabaseClient();
  const { error } = await admin
    .from("people")
    .update({ status: status as RegistrationStatus })
    .in("id", ids);

  if (error) {
    return NextResponse.json(
      { error: "Failed to update selected registrations." },
      { status: 500 }
    );
  }

  await recordAdminAuditLog({
    adminId: session.userId,
    action: "bulk_update_registration_status",
    targetType: "people",
    details: { count: ids.length, status, ids },
  });

  return NextResponse.json({ ok: true, updatedCount: ids.length });
}
