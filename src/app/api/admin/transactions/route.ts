import { NextResponse } from "next/server";
import type { VoteTargetType, VoteTransactionStatus } from "@/types/database";
import { fetchAdminTransactionsList } from "@/lib/admin/voting-transactions";
import type { TxDateRangeFilter } from "@/lib/admin/voting-transactions-shared";
import { getAdminSession } from "@/lib/supabase/admin-auth";

const VALID_STATUSES = new Set<string>([
  "all",
  "pending",
  "success",
  "failed",
  "abandoned",
  "refunded",
]);
const VALID_TARGETS = new Set<string>(["all", "contestant", "award_nominee"]);
const VALID_RANGES = new Set<string>(["all", "today", "7d", "30d"]);

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const rawStatus = searchParams.get("status") ?? "all";
  const rawTarget = searchParams.get("targetType") ?? "all";
  const rawRange = searchParams.get("dateRange") ?? "all";
  const search = searchParams.get("search") ?? "";
  const page = Number(searchParams.get("page") ?? "1") || 1;
  const pageSize = Number(searchParams.get("pageSize") ?? "25") || 25;

  const data = await fetchAdminTransactionsList({
    page,
    pageSize,
    status: VALID_STATUSES.has(rawStatus)
      ? (rawStatus as VoteTransactionStatus | "all")
      : "all",
    targetType: VALID_TARGETS.has(rawTarget)
      ? (rawTarget as VoteTargetType | "all")
      : "all",
    dateRange: VALID_RANGES.has(rawRange)
      ? (rawRange as TxDateRangeFilter)
      : "all",
    search,
  });

  return NextResponse.json({ ok: true, ...data });
}
