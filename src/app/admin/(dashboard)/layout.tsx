import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { AdminSessionProvider } from "@/components/admin/AdminSessionContext";
import AdminShell from "@/components/admin/AdminShell";
import { requireAdminSession } from "@/lib/supabase/admin-auth";

export const metadata: Metadata = {
  title: "Admin | Mr & Miss ICON 2026",
  robots: { index: false, follow: false },
};

async function AdminProtectedFrame({ children }: { children: ReactNode }) {
  const session = await requireAdminSession();

  return (
    <AdminSessionProvider session={session}>
      <AdminShell session={session}>{children}</AdminShell>
    </AdminSessionProvider>
  );
}

export default function AdminDashboardLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-soft text-ink grid place-items-center text-sm text-muted">
          Loading admin console...
        </div>
      }
    >
      <AdminProtectedFrame>{children}</AdminProtectedFrame>
    </Suspense>
  );
}
