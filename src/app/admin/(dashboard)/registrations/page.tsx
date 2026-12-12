import { connection } from "next/server";
import { Suspense } from "react";
import AdminRegistrationsClient from "@/components/admin/AdminRegistrationsClient";
import { fetchAdminPeopleList } from "@/lib/admin/registrations-people";

async function RegistrationsLoader() {
  await connection();
  const initialData = await fetchAdminPeopleList({ page: 1, pageSize: 25 });
  return <AdminRegistrationsClient initialData={initialData} />;
}

export default function AdminRegistrationsPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-line bg-white p-8 text-sm text-muted">
          Loading registrations...
        </div>
      }
    >
      <RegistrationsLoader />
    </Suspense>
  );
}
