import { connection } from "next/server";
import { Suspense } from "react";
import AdminTransactionsClient from "@/components/admin/AdminTransactionsClient";
import { fetchAdminTransactionsList } from "@/lib/admin/voting-transactions";

async function TransactionsLoader() {
  await connection();
  const initialData = await fetchAdminTransactionsList({
    page: 1,
    pageSize: 25,
  });
  return <AdminTransactionsClient initialData={initialData} />;
}

export default function AdminTransactionsPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-line bg-white p-8 text-sm text-muted">
          Loading transactions...
        </div>
      }
    >
      <TransactionsLoader />
    </Suspense>
  );
}
