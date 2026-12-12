import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import AdminLoginForm from "@/components/admin/AdminLoginForm";
import { getAdminSession } from "@/lib/supabase/admin-auth";

export const metadata: Metadata = {
  title: "Admin Sign In | Mr & Miss ICON 2026",
  robots: { index: false, follow: false },
};

async function AdminLoginContent({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const session = await getAdminSession();
  if (session) {
    redirect("/admin");
  }

  const resolvedParams = await searchParams;
  return <AdminLoginForm nextPath={resolvedParams.next} />;
}

export default function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-black text-white grid place-items-center text-sm text-muted-d">
          Loading sign in...
        </div>
      }
    >
      <AdminLoginContent searchParams={searchParams} />
    </Suspense>
  );
}
