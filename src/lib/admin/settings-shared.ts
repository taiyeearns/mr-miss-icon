import type { AdminRole } from "@/types/database";

export type PaystackModeStatus = "test" | "live" | "mismatch" | "unconfigured";

export interface AdminEventSettingsSnapshot {
  finaleDateText: string;
  venueText: string;
  registrationOpen: boolean;
  votingComingSoonMessage: string;
  nomineesComingSoonMessage: string;
  stickyBarText: string;
  votingOpenContestants: boolean;
  votingOpenAwards: boolean;
  nomineesPublished: boolean;
  pricePerVoteNaira: number;
  updatedAt: string;
}

export interface AdminAccountRow {
  id: string;
  email: string;
  displayName: string;
  role: AdminRole;
  isActive: boolean;
  isEnvPrimary: boolean;
  createdAt: string;
}

export interface AuditLogEntryRow {
  id: string;
  action: string;
  targetType: string;
  targetId: string | null;
  adminId: string | null;
  adminName: string;
  details: Record<string, unknown> | null;
  createdAt: string;
}

export interface GoLiveReadinessItem {
  key: string;
  label: string;
  status: "ready" | "attention" | "closed";
  detail: string;
}

export interface AdminSettingsPageData {
  settings: AdminEventSettingsSnapshot;
  paystackMode: PaystackModeStatus;
  accounts: AdminAccountRow[];
  auditLog: AuditLogEntryRow[];
  availableAuditActions: string[];
  readiness: GoLiveReadinessItem[];
}
