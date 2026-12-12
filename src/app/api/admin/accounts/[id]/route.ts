import { NextResponse } from "next/server";
import type { AdminRole, Database } from "@/types/database";
import { canManageAdmins } from "@/lib/admin-permissions";
import { recordAdminAuditLog } from "@/lib/admin/registrations-people";
import {
  fetchAdminSettingsPageData,
  getEnvPrimaryAdminEmail,
} from "@/lib/admin/settings";
import { getAdminSession } from "@/lib/supabase/admin-auth";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const VALID_ROLES = new Set<AdminRole>(["super_admin", "admin", "viewer"]);

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  if (!canManageAdmins(session.role)) {
    return NextResponse.json(
      { error: "Only a super admin can modify admin accounts." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) {
    return NextResponse.json({ error: "Invalid admin id." }, { status: 400 });
  }

  const body = (await request.json().catch(() => null)) as {
    role?: unknown;
    isActive?: unknown;
    displayName?: unknown;
  } | null;

  if (!body) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const admin = createAdminSupabaseClient();
  const { data: targetProfile } = await admin
    .from("admin_profiles")
    .select("id, display_name, role, is_active")
    .eq("id", id)
    .maybeSingle();

  if (!targetProfile) {
    return NextResponse.json(
      { error: "Admin account not found." },
      { status: 404 }
    );
  }

  const { data: targetUser } = await admin.auth.admin.getUserById(id);
  const targetEmail = (targetUser?.user?.email ?? "").toLowerCase();
  const primaryEnvEmail = getEnvPrimaryAdminEmail();
  const isEnvPrimary = Boolean(primaryEnvEmail && targetEmail === primaryEnvEmail);

  const updates: Database["public"]["Tables"]["admin_profiles"]["Update"] = {};

  if (body.role !== undefined) {
    if (
      typeof body.role !== "string" ||
      !VALID_ROLES.has(body.role as AdminRole)
    ) {
      return NextResponse.json(
        { error: "Invalid admin role." },
        { status: 400 }
      );
    }
    if (id === session.userId && body.role !== "super_admin") {
      return NextResponse.json(
        { error: "You cannot demote your own active super admin session." },
        { status: 400 }
      );
    }
    if (isEnvPrimary && body.role !== "super_admin") {
      return NextResponse.json(
        {
          error:
            "The primary environment super admin cannot be demoted in the UI.",
        },
        { status: 400 }
      );
    }
    updates.role = body.role as AdminRole;
  }

  if (typeof body.isActive === "boolean") {
    if (id === session.userId && !body.isActive) {
      return NextResponse.json(
        { error: "You cannot deactivate your own active session." },
        { status: 400 }
      );
    }
    if (isEnvPrimary && !body.isActive) {
      return NextResponse.json(
        {
          error:
            "The primary environment super admin cannot be deactivated in the UI.",
        },
        { status: 400 }
      );
    }
    updates.is_active = body.isActive;
  }

  if (body.displayName !== undefined) {
    const cleanName =
      typeof body.displayName === "string" ? body.displayName.trim() : "";
    if (cleanName.length < 2 || cleanName.length > 80) {
      return NextResponse.json(
        { error: "Display name must be between 2 and 80 characters." },
        { status: 400 }
      );
    }
    updates.display_name = cleanName;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json(
      { error: "No valid account updates provided." },
      { status: 400 }
    );
  }

  const { error: updateErr } = await admin
    .from("admin_profiles")
    .update(updates)
    .eq("id", id);

  if (updateErr) {
    return NextResponse.json(
      { error: "Unable to update admin account." },
      { status: 500 }
    );
  }

  await recordAdminAuditLog({
    adminId: session.userId,
    action: "update_admin_account",
    targetType: "admin_profiles",
    targetId: id,
    details: {
      email: targetEmail || null,
      previousRole: targetProfile.role,
      nextRole: updates.role ?? targetProfile.role,
      previousActive: targetProfile.is_active,
      nextActive: updates.is_active ?? targetProfile.is_active,
      updatedBy: session.displayName,
    },
  });

  const nextData = await fetchAdminSettingsPageData();
  return NextResponse.json({ ok: true, ...nextData });
}
