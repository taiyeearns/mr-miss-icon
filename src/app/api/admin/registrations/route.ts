import { NextResponse } from "next/server";
import type {
  RecordSource,
  RegistrationInterest,
  RegistrationStatus,
} from "@/types/database";
import {
  fetchAdminPeopleList,
  type DateRangeFilter,
  type PhotoFilter,
} from "@/lib/admin/registrations-people";
import { getAdminSession } from "@/lib/supabase/admin-auth";

const VALID_STATUSES = new Set<string>([
  "all",
  "new",
  "reviewed",
  "contacted",
  "approved",
  "rejected",
]);
const VALID_INTERESTS = new Set<string>([
  "all",
  "contestant_mr",
  "contestant_miss",
  "award_nominee",
  "attendee",
]);
const VALID_DATE_RANGES = new Set<string>(["all", "today", "7d", "30d"]);
const VALID_PHOTO = new Set<string>(["all", "has_photo", "missing_photo"]);
const VALID_SOURCES = new Set<string>([
  "all",
  "homepage",
  "register_page",
  "admin_created",
]);

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const rawStatus = searchParams.get("status") ?? "all";
  const rawInterest = searchParams.get("interest") ?? "all";
  const rawDate = searchParams.get("dateRange") ?? "all";
  const rawPhoto = searchParams.get("photo") ?? "all";
  const rawSource = searchParams.get("source") ?? "all";
  const faculty = searchParams.get("faculty") ?? "all";
  const search = searchParams.get("search") ?? "";
  const page = Number(searchParams.get("page") ?? "1") || 1;
  const pageSize = Number(searchParams.get("pageSize") ?? "25") || 25;

  const data = await fetchAdminPeopleList({
    page,
    pageSize,
    status: VALID_STATUSES.has(rawStatus)
      ? (rawStatus as RegistrationStatus | "all")
      : "all",
    interest: VALID_INTERESTS.has(rawInterest)
      ? (rawInterest as RegistrationInterest | "all")
      : "all",
    faculty,
    dateRange: VALID_DATE_RANGES.has(rawDate)
      ? (rawDate as DateRangeFilter)
      : "all",
    photo: VALID_PHOTO.has(rawPhoto) ? (rawPhoto as PhotoFilter) : "all",
    source: VALID_SOURCES.has(rawSource)
      ? (rawSource as RecordSource | "all")
      : "all",
    search,
  });

  return NextResponse.json({ ok: true, ...data });
}
