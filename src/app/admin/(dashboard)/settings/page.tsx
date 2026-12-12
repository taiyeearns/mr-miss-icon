import { connection } from "next/server";
import { Suspense } from "react";
import AdminSettingsClient from "@/components/admin/AdminSettingsClient";
import { fetchAdminSettingsPageData } from "@/lib/admin/settings";

async function SettingsLoader() {
  await connection();
  const initialData = await fetchAdminSettingsPageData();
  return <AdminSettingsClient initialData={initialData} />;
}

export default function AdminSettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1200px] rounded-2xl border border-line bg-white p-8 text-sm text-muted">
          Loading settings, admin accounts, and audit log...
        </div>
      }
    >
      <SettingsLoader />
    </Suspense>
  );
}
