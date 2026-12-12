import { connection } from "next/server";
import { Suspense } from "react";
import AdminContestantsClient from "@/components/admin/AdminContestantsClient";
import { fetchAdminContestantsData } from "@/lib/admin/contestants";

async function ContestantsLoader({
  promotePersonId,
}: {
  promotePersonId: string | null;
}) {
  await connection();
  const initialData = await fetchAdminContestantsData();
  return (
    <AdminContestantsClient
      initialData={initialData}
      initialPromotePersonId={promotePersonId}
    />
  );
}

export default async function AdminContestantsPage({
  searchParams,
}: {
  searchParams: Promise<{ promote?: string }>;
}) {
  const { promote } = await searchParams;
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-line bg-white p-8 text-sm text-muted">
          Loading contestants...
        </div>
      }
    >
      <ContestantsLoader promotePersonId={promote ?? null} />
    </Suspense>
  );
}
