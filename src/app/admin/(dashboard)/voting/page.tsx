import { connection } from "next/server";
import { Suspense } from "react";
import AdminVotingClient from "@/components/admin/AdminVotingClient";
import { fetchAdminVotingControlData } from "@/lib/admin/voting-transactions";

async function VotingControlLoader() {
  await connection();
  const initialData = await fetchAdminVotingControlData();
  return <AdminVotingClient initialData={initialData} />;
}

export default function AdminVotingPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-line bg-white p-8 text-sm text-muted">
          Loading voting control...
        </div>
      }
    >
      <VotingControlLoader />
    </Suspense>
  );
}
