import { NextResponse } from "next/server";
import type { VoteTargetType, VoteTransactionStatus } from "@/types/database";
import { canExportCsv } from "@/lib/admin-permissions";
import { recordAdminAuditLog } from "@/lib/admin/registrations-people";
import {
  buildTransactionsCsv,
  fetchAdminTransactionsExportRows,
} from "@/lib/admin/voting-transactions";
import type { TxDateRangeFilter } from "@/lib/admin/voting-transactions-shared";
import { getAdminSession } from "@/lib/supabase/admin-auth";

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  if (!canExportCsv(session.role)) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const status = (searchParams.get("status") ?? "all") as
    | VoteTransactionStatus
    | "all";
  const targetType = (searchParams.get("targetType") ?? "all") as
    | VoteTargetType
    | "all";
  const dateRange = (searchParams.get("dateRange") ?? "all") as TxDateRangeFilter;
  const search = searchParams.get("search") ?? "";

  const rows = await fetchAdminTransactionsExportRows({
    status,
    targetType,
    dateRange,
    search,
  });

  await recordAdminAuditLog({
    adminId: session.userId,
    action: "export_transactions_csv",
    targetType: "vote_transactions",
    details: { rowCount: rows.length, status, targetType, dateRange, search },
  });

  const csv = buildTransactionsCsv(rows);
  const stamp = new Date().toISOString().slice(0, 10);

  return new Response(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="icon26-transactions-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
