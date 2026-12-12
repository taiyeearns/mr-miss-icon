import { NextResponse } from "next/server";
import { fetchAdminAuditLogList } from "@/lib/admin/settings";
import { getAdminSession } from "@/lib/supabase/admin-auth";

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const action = searchParams.get("action") ?? "all";
  const search = searchParams.get("search") ?? "";
  const limit = Number(searchParams.get("limit") ?? "100") || 100;

  const result = await fetchAdminAuditLogList({
    action,
    search,
    limit,
  });

  return NextResponse.json({ ok: true, ...result });
}
