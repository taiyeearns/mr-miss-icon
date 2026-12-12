import { connection } from "next/server";
import { Suspense } from "react";
import AdminPeopleClient from "@/components/admin/AdminPeopleClient";
import { fetchAdminPeopleList } from "@/lib/admin/registrations-people";

async function PeopleLoader() {
  await connection();
  const initialData = await fetchAdminPeopleList({ page: 1, pageSize: 25 });
  return <AdminPeopleClient initialData={initialData} />;
}

export default function AdminPeoplePage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-line bg-white p-8 text-sm text-muted">
          Loading people directory...
        </div>
      }
    >
      <PeopleLoader />
    </Suspense>
  );
}
