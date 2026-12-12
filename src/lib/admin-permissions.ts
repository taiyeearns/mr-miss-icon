import type { AdminRole } from "@/types/database";

export interface AdminSession {
  userId: string;
  email: string;
  displayName: string;
  role: AdminRole;
}

export const ADMIN_ROLE_LABELS: Record<AdminRole, string> = {
  super_admin: "Super admin",
  admin: "Admin",
  viewer: "Viewer",
};

export function canEditContent(role: AdminRole): boolean {
  return role === "super_admin" || role === "admin";
}

export function canManageSettings(role: AdminRole): boolean {
  return role === "super_admin";
}

export function canManageAdmins(role: AdminRole): boolean {
  return role === "super_admin";
}

export function canAdjustVotes(role: AdminRole): boolean {
  return role === "super_admin";
}

export function canDeleteRecords(role: AdminRole): boolean {
  return role === "super_admin";
}

export function canExportCsv(role: AdminRole): boolean {
  return role === "super_admin" || role === "admin" || role === "viewer";
}
