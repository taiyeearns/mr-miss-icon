import { connection } from "next/server";
import { Suspense } from "react";
import AdminCategoriesClient from "@/components/admin/AdminCategoriesClient";
import { fetchAdminCategoriesData } from "@/lib/admin/awards";

async function CategoriesLoader() {
  await connection();
  const initialData = await fetchAdminCategoriesData();
  return <AdminCategoriesClient initialData={initialData} />;
}

export default function AdminCategoriesPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-line bg-white p-8 text-sm text-muted">
          Loading award categories...
        </div>
      }
    >
      <CategoriesLoader />
    </Suspense>
  );
}
