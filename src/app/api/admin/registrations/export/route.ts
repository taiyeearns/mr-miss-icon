import { NextResponse } from "next/server";
import type {
  RecordSource,
  RegistrationInterest,
  RegistrationStatus,
} from "@/types/database";
import { canExportCsv } from "@/lib/admin-permissions";
import {
  buildRegistrationsCsv,
  fetchAdminPeopleExportRows,
  recordAdminAuditLog,
  type DateRangeFilter,
  type PhotoFilter,
} from "@/lib/admin/registrations-people";
import { getAdminSession } from "@/lib/supabase/admin-auth";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  if (!canExportCsv(session.role)) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const rawIds = (searchParams.get("ids") ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter((id) => UUID_PATTERN.test(id));

  const status = (searchParams.get("status") ?? "all") as
    | RegistrationStatus
    | "all";
  const interest = (searchParams.get("interest") ?? "all") as
    | RegistrationInterest
    | "all";
  const faculty = searchParams.get("faculty") ?? "all";
  const dateRange = (searchParams.get("dateRange") ?? "all") as DateRangeFilter;
  const photo = (searchParams.get("photo") ?? "all") as PhotoFilter;
  const source = (searchParams.get("source") ?? "all") as RecordSource | "all";
  const search = searchParams.get("search") ?? "";

  const rows = await fetchAdminPeopleExportRows({
    ids: rawIds.length > 0 ? rawIds : undefined,
    status,
    interest,
    faculty,
    dateRange,
    photo,
    source,
    search,
  });

  await recordAdminAuditLog({
    adminId: session.userId,
    action: "export_registrations_csv",
    targetType: "people",
    details: {
      rowCount: rows.length,
      selectedOnly: rawIds.length > 0,
      status,
      interest,
      faculty,
      dateRange,
      search,
    },
  });

  const csv = buildRegistrationsCsv(rows);
  const dateStamp = new Date().toISOString().slice(0, 10);

  return new Response(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="icon26-registrations-${dateStamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
