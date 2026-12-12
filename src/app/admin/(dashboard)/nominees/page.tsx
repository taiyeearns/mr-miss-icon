import { connection } from "next/server";
import { Suspense } from "react";
import AdminNomineesClient from "@/components/admin/AdminNomineesClient";
import { fetchAdminNomineesData } from "@/lib/admin/awards";

async function NomineesLoader({
  categoryId,
  promotePersonId,
}: {
  categoryId: string | null;
  promotePersonId: string | null;
}) {
  await connection();
  const initialData = await fetchAdminNomineesData();
  return (
    <AdminNomineesClient
      initialData={initialData}
      initialCategoryId={categoryId}
      initialPromotePersonId={promotePersonId}
    />
  );
}

export default async function AdminNomineesPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; promote?: string }>;
}) {
  const { category, promote } = await searchParams;
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-line bg-white p-8 text-sm text-muted">
          Loading award nominees...
        </div>
      }
    >
      <NomineesLoader
        categoryId={category ?? null}
        promotePersonId={promote ?? null}
      />
    </Suspense>
  );
}
