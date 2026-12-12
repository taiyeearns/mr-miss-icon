import { NextResponse } from "next/server";
import type { AdminRole } from "@/types/database";
import { canManageAdmins } from "@/lib/admin-permissions";
import { recordAdminAuditLog } from "@/lib/admin/registrations-people";
import { fetchAdminSettingsPageData } from "@/lib/admin/settings";
import { isValidRegistrationEmail } from "@/lib/registration";
import { getAdminSession } from "@/lib/supabase/admin-auth";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

const VALID_ROLES = new Set<AdminRole>(["super_admin", "admin", "viewer"]);

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  if (!canManageAdmins(session.role)) {
    return NextResponse.json(
      { error: "Only a super admin can create admin accounts." },
      { status: 403 }
    );
  }

  const body = (await request.json().catch(() => null)) as {
    email?: unknown;
    displayName?: unknown;
    role?: unknown;
    password?: unknown;
  } | null;

  if (!body) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const displayName =
    typeof body.displayName === "string" ? body.displayName.trim() : "";
  const role =
    typeof body.role === "string" && VALID_ROLES.has(body.role as AdminRole)
      ? (body.role as AdminRole)
      : null;
  const password = typeof body.password === "string" ? body.password : "";

  if (!isValidRegistrationEmail(email)) {
    return NextResponse.json(
      { error: "Enter a valid email address." },
      { status: 400 }
    );
  }
  if (displayName.length < 2 || displayName.length > 80) {
    return NextResponse.json(
      { error: "Display name must be between 2 and 80 characters." },
      { status: 400 }
    );
  }
  if (!role) {
    return NextResponse.json(
      { error: "Select a valid admin role (super_admin, admin, or viewer)." },
      { status: 400 }
    );
  }
  if (password.length < 10 || password.length > 128) {
    return NextResponse.json(
      { error: "Password must be at least 10 characters long." },
      { status: 400 }
    );
  }

  const admin = createAdminSupabaseClient();
  const { data: usersPage } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 500,
  });
  const existingUser = usersPage?.users.find(
    (u) => (u.email ?? "").toLowerCase() === email
  );

  let userId = existingUser?.id ?? "";
  if (existingUser) {
    const { data: existingProfile } = await admin
      .from("admin_profiles")
      .select("id")
      .eq("id", existingUser.id)
      .maybeSingle();

    if (existingProfile) {
      return NextResponse.json(
        { error: "An admin account already exists for this email address." },
        { status: 409 }
      );
    }

    const { error: updErr } = await admin.auth.admin.updateUserById(
      existingUser.id,
      { password, email_confirm: true }
    );
    if (updErr) {
      return NextResponse.json(
        { error: "Unable to configure auth account for this email." },
        { status: 500 }
      );
    }
  } else {
    const { data: created, error: createErr } =
      await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });
    if (createErr || !created.user) {
      return NextResponse.json(
        { error: createErr?.message || "Unable to create auth account." },
        { status: 500 }
      );
    }
    userId = created.user.id;
  }

  const { error: profileErr } = await admin.from("admin_profiles").upsert(
    {
      id: userId,
      display_name: displayName,
      role,
      is_active: true,
    },
    { onConflict: "id" }
  );

  if (profileErr) {
    return NextResponse.json(
      { error: "Unable to create admin profile." },
      { status: 500 }
    );
  }

  await recordAdminAuditLog({
    adminId: session.userId,
    action: "create_admin_account",
    targetType: "admin_profiles",
    targetId: userId,
    details: {
      email,
      displayName,
      role,
      createdBy: session.displayName,
    },
  });

  const nextData = await fetchAdminSettingsPageData();
  return NextResponse.json(
    { ok: true, accountId: userId, ...nextData },
    { status: 201 }
  );
}
