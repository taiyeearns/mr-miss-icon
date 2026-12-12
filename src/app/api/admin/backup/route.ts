import { NextResponse } from "next/server";
import { canExportCsv } from "@/lib/admin-permissions";
import {
  buildRegistrationsCsv,
  fetchAdminPeopleExportRows,
  recordAdminAuditLog,
  sanitizeCsvCell,
} from "@/lib/admin/registrations-people";
import {
  buildTransactionsCsv,
  fetchAdminTransactionsExportRows,
} from "@/lib/admin/voting-transactions";
import { getAdminSession } from "@/lib/supabase/admin-auth";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

type BackupDataset = "registrations" | "transactions" | "adjustments" | "audit_log";

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  if (!canExportCsv(session.role)) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const dataset = (searchParams.get("dataset") ?? "") as BackupDataset;
  const dateStamp = new Date().toISOString().slice(0, 10);

  if (dataset === "registrations") {
    const rows = await fetchAdminPeopleExportRows({});
    await recordAdminAuditLog({
      adminId: session.userId,
      action: "export_backup",
      targetType: "people",
      details: { dataset: "registrations", rowCount: rows.length },
    });
    return new Response(buildRegistrationsCsv(rows), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="icon26-backup-registrations-${dateStamp}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  if (dataset === "transactions") {
    const rows = await fetchAdminTransactionsExportRows({});
    await recordAdminAuditLog({
      adminId: session.userId,
      action: "export_backup",
      targetType: "vote_transactions",
      details: { dataset: "transactions", rowCount: rows.length },
    });
    return new Response(buildTransactionsCsv(rows), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="icon26-backup-transactions-${dateStamp}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const admin = createAdminSupabaseClient();

  if (dataset === "adjustments") {
    const [adjRes, profRes] = await Promise.all([
      admin
        .from("vote_adjustments")
        .select("*")
        .order("created_at", { ascending: false }),
      admin.from("admin_profiles").select("id, display_name"),
    ]);
    const names = new Map<string, string>();
    for (const p of profRes.data ?? []) names.set(p.id, p.display_name);

    const rows = adjRes.data ?? [];
    await recordAdminAuditLog({
      adminId: session.userId,
      action: "export_backup",
      targetType: "vote_adjustments",
      details: { dataset: "adjustments", rowCount: rows.length },
    });

    const header = [
      "ID",
      "Target Type",
      "Contestant ID",
      "Nominee ID",
      "Quantity Delta",
      "Reason",
      "Admin",
      "Created At",
    ]
      .map(sanitizeCsvCell)
      .join(",");

    const lines = rows.map((r) =>
      [
        r.id,
        r.target_type,
        r.contestant_id ?? "",
        r.nominee_id ?? "",
        String(r.quantity_delta),
        r.reason,
        names.get(r.admin_id) ?? r.admin_id,
        r.created_at,
      ]
        .map(sanitizeCsvCell)
        .join(",")
    );

    return new Response([header, ...lines].join("\r\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="icon26-backup-adjustments-${dateStamp}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  if (dataset === "audit_log") {
    const [auditRes, profRes] = await Promise.all([
      admin
        .from("audit_log")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(1000),
      admin.from("admin_profiles").select("id, display_name"),
    ]);
    const names = new Map<string, string>();
    for (const p of profRes.data ?? []) names.set(p.id, p.display_name);

    const rows = auditRes.data ?? [];
    await recordAdminAuditLog({
      adminId: session.userId,
      action: "export_backup",
      targetType: "audit_log",
      details: { dataset: "audit_log", rowCount: rows.length },
    });

    const header = [
      "ID",
      "Action",
      "Target Type",
      "Target ID",
      "Admin",
      "Details",
      "Created At",
    ]
      .map(sanitizeCsvCell)
      .join(",");

    const lines = rows.map((r) =>
      [
        r.id,
        r.action,
        r.target_type,
        r.target_id ?? "",
        r.admin_id ? (names.get(r.admin_id) ?? r.admin_id) : "System",
        r.details ? JSON.stringify(r.details) : "",
        r.created_at,
      ]
        .map(sanitizeCsvCell)
        .join(",")
    );

    return new Response([header, ...lines].join("\r\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="icon26-backup-audit-${dateStamp}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  return NextResponse.json(
    {
      error:
        "Choose a valid backup dataset: registrations, transactions, adjustments, or audit_log.",
    },
    { status: 400 }
  );
}
