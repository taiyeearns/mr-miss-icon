import { createHash, timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  createAdminSupabaseClient,
  createServerSupabaseClient,
} from "@/lib/supabase/server";

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

function safeEqual(a: string, b: string): boolean {
  const hashA = createHash("sha256").update(a).digest();
  const hashB = createHash("sha256").update(b).digest();
  return timingSafeEqual(hashA, hashB);
}

function getEnvSuperAdmin() {
  const email = (
    process.env.SUPER_ADMIN_EMAIL ??
    process.env.ADMIN_EMAIL ??
    ""
  )
    .trim()
    .toLowerCase();
  const password =
    process.env.SUPER_ADMIN_PASSWORD ?? process.env.ADMIN_PASSWORD ?? "";
  const displayName =
    (process.env.SUPER_ADMIN_NAME ?? process.env.ADMIN_NAME ?? "Taiye").trim() ||
    "Taiye";

  if (!email || !password) {
    return null;
  }

  return { email, password, displayName };
}

async function ensureEnvSuperAdminProfile(
  userId: string,
  displayName: string
): Promise<void> {
  const adminClient = createAdminSupabaseClient();
  const { error: profileErr } = await adminClient
    .from("admin_profiles")
    .upsert(
      {
        id: userId,
        display_name: displayName,
        role: "super_admin",
        is_active: true,
      },
      { onConflict: "id" }
    );

  if (profileErr) {
    throw profileErr;
  }
}

async function syncEnvSuperAdminAccount(
  email: string,
  password: string,
  displayName: string
): Promise<void> {
  const adminClient = createAdminSupabaseClient();

  const { data: usersPage, error: listErr } =
    await adminClient.auth.admin.listUsers({
      page: 1,
      perPage: 1000,
    });

  if (listErr) {
    throw listErr;
  }

  const existing = usersPage.users.find(
    (u) => (u.email || "").toLowerCase() === email
  );

  let userId: string;

  if (existing) {
    const { data: updated, error: updateErr } =
      await adminClient.auth.admin.updateUserById(existing.id, {
        password,
        email_confirm: true,
      });
    if (updateErr || !updated.user) {
      throw updateErr ?? new Error("Failed to sync super admin user.");
    }
    userId = updated.user.id;
  } else {
    const { data: created, error: createErr } =
      await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });
    if (createErr || !created.user) {
      throw createErr ?? new Error("Failed to provision super admin user.");
    }
    userId = created.user.id;
  }

  await ensureEnvSuperAdminProfile(userId, displayName);
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  if (!checkRateLimit(`admin-login:${ip}`, 12, 15 * 60 * 1000)) {
    return NextResponse.json(
      { error: "Too many sign-in attempts. Wait 15 minutes and try again." },
      { status: 429 }
    );
  }

  let body: { email?: unknown; password?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }

  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!email || !password) {
    return NextResponse.json(
      { error: "Enter your admin email and password." },
      { status: 400 }
    );
  }

  const envSuperAdmin = getEnvSuperAdmin();

  try {
    const isEnvAdminEmail =
      envSuperAdmin !== null && email === envSuperAdmin.email;

    if (isEnvAdminEmail && !safeEqual(password, envSuperAdmin.password)) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const supabase = await createServerSupabaseClient();
    let signInResult = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (isEnvAdminEmail && (signInResult.error || !signInResult.data.user)) {
      await syncEnvSuperAdminAccount(
        envSuperAdmin.email,
        envSuperAdmin.password,
        envSuperAdmin.displayName
      );
      signInResult = await supabase.auth.signInWithPassword({
        email,
        password,
      });
    }

    if (signInResult.error || !signInResult.data.user) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    if (isEnvAdminEmail) {
      await ensureEnvSuperAdminProfile(
        signInResult.data.user.id,
        envSuperAdmin.displayName
      );
    }

    const { data: profile, error: profileErr } = await supabase
      .from("admin_profiles")
      .select("is_active")
      .eq("id", signInResult.data.user.id)
      .maybeSingle();

    if (profileErr || !profile || !profile.is_active) {
      await supabase.auth.signOut();
      return NextResponse.json(
        { error: "This account does not have active admin access for ICON.CO." },
        { status: 403 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Admin login error:", err);
    return NextResponse.json(
      { error: "Unable to sign in right now. Check your server configuration." },
      { status: 500 }
    );
  }
}
