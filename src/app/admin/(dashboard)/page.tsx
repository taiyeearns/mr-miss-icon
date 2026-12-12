import { connection } from "next/server";
import { Suspense } from "react";
import AdminOverviewClient from "@/components/admin/AdminOverviewClient";
import { fetchAdminOverviewData } from "@/lib/admin/overview";

async function OverviewLoader() {
  await connection();
  const initialData = await fetchAdminOverviewData();
  return <AdminOverviewClient initialData={initialData} />;
}

export default function AdminOverviewPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1200px] rounded-2xl border border-line bg-white p-8 text-sm text-muted">
          Loading dashboard overview...
        </div>
      }
    >
      <OverviewLoader />
    </Suspense>
  );
}
