"use client";

import Link from "next/link";
import { useAdminSession } from "@/components/admin/AdminSessionContext";
import {
  ADMIN_ROLE_LABELS,
  canAdjustVotes,
  canDeleteRecords,
  canEditContent,
  canExportCsv,
  canManageSettings,
} from "@/lib/admin-permissions";
import type { AdminRole } from "@/types/database";

export type ActionPermission =
  | "edit"
  | "settings"
  | "adjustVotes"
  | "delete"
  | "export";

export interface PlaceholderAction {
  label: string;
  permission: ActionPermission;
  variant?: "primary" | "outline";
  href?: string;
}

export type AdminSectionKey =
  | "registrations"
  | "people"
  | "contestants"
  | "categories"
  | "nominees"
  | "voting"
  | "transactions"
  | "settings";

interface SectionConfig {
  title: string;
  description: string;
  searchPlaceholder: string;
  filterOptions: string[];
  emptyTitle: string;
  emptyDescription: string;
  actions: PlaceholderAction[];
}

const SECTION_CONFIGS: Record<AdminSectionKey, SectionConfig> = {
  registrations: {
    title: "Registrations",
    description: "Incoming entries from the homepage and /register page.",
    searchPlaceholder: "Search name, email, phone, or ICON26-REG ref...",
    filterOptions: ["All", "New", "Reviewed", "Contacted", "Approved", "Rejected"],
    emptyTitle: "No registrations yet",
    emptyDescription:
      "Once public registration opens in Task 19, every visitor submission will appear here with status tabs, WhatsApp links, and CSV export.",
    actions: [
      { label: "Export CSV", permission: "export", variant: "outline" },
      { label: "Bulk update status", permission: "edit", variant: "primary" },
    ],
  },
  people: {
    title: "People",
    description: "Master directory backing registrations, contestants, and nominees.",
    searchPlaceholder: "Search people by name, email, or phone...",
    filterOptions: ["All roles", "Contestants", "Nominees", "Admin created"],
    emptyTitle: "The People directory is empty",
    emptyDescription:
      "Public registrations and admin-created person records will be managed from one place starting in Task 23.",
    actions: [
      { label: "Add person manually", permission: "edit", variant: "primary" },
    ],
  },
  contestants: {
    title: "Contestants",
    description:
      "Published and draft Mr & Miss ICON contestants promoted from People.",
    searchPlaceholder: "Search contestants by name or title...",
    filterOptions: ["All categories", "Mr ICON", "Miss ICON", "Published"],
    emptyTitle: "No promoted contestants yet",
    emptyDescription:
      "Promote registered records into Mr ICON or Miss ICON slots, upload 3:4 portrait photos, and control publishing order in Task 24.",
    actions: [
      { label: "Promote from People", permission: "edit", variant: "primary" },
    ],
  },
  categories: {
    title: "Award Categories",
    description:
      "Confirm, reorder, and publish categories for The Icon Awards.",
    searchPlaceholder: "Search categories...",
    filterOptions: ["All", "Published", "Unpublished", "Archived"],
    emptyTitle: "No award categories added in Supabase yet",
    emptyDescription:
      "Create, reorder, and publish Icon Awards categories individually starting in Task 25.",
    actions: [{ label: "New category", permission: "edit", variant: "primary" }],
  },
  nominees: {
    title: "Award Nominees",
    description:
      "Assign registered people or organisations to award categories.",
    searchPlaceholder: "Search nominees or organisations...",
    filterOptions: ["All categories", "Person", "Organisation", "Published"],
    emptyTitle: "No nominees assigned yet",
    emptyDescription:
      "Promote people or add organisation nominees with logos once categories are ready in Task 25.",
    actions: [{ label: "Add nominee", permission: "edit", variant: "primary" }],
  },
  voting: {
    title: "Voting Control",
    description:
      "Control voting switches, schedules, and public count/leader visibility.",
    searchPlaceholder: "Filter contestants or nominees...",
    filterOptions: ["Contestants: Closed", "Awards: Closed", "Price: ₦1,000"],
    emptyTitle: "Voting controls ready for Task 27",
    emptyDescription:
      "Super admins will manage competition switches, bundle prices, public count visibility, and manual vote adjustments here.",
    actions: [
      {
        label: "Manual adjustment",
        permission: "adjustVotes",
        variant: "outline",
      },
      {
        label: "Update voting switches",
        permission: "settings",
        variant: "primary",
      },
    ],
  },
  transactions: {
    title: "Transactions",
    description:
      "Paystack vote payment attempts, verification history, and refunds.",
    searchPlaceholder: "Search ICON26-VOTE ref, email, or phone...",
    filterOptions: ["All statuses", "Success", "Pending", "Failed", "Abandoned"],
    emptyTitle: "No vote transactions recorded yet",
    emptyDescription:
      "Every Paystack payment attempt and webhook verification will be logged here for reconciliation starting in Task 27 and Task 28.",
    actions: [
      { label: "Export CSV", permission: "export", variant: "outline" },
      {
        label: "Record refund adjustment",
        permission: "adjustVotes",
        variant: "primary",
      },
    ],
  },
  settings: {
    title: "Settings",
    description:
      "Event schedule copy, coming soon messages, admin accounts, and audit log.",
    searchPlaceholder: "Search audit log or admin accounts...",
    filterOptions: ["Registration: Open", "Voting: Closed", "Nominees: Hidden"],
    emptyTitle: "Site settings and admin accounts",
    emptyDescription:
      "Super admins will edit event copy, coming soon messages, Paystack vote settings, admin user roles, and inspect audit logs here.",
    actions: [
      { label: "Invite admin", permission: "settings", variant: "outline" },
      { label: "Save settings", permission: "settings", variant: "primary" },
    ],
  },
};

function hasPermission(role: AdminRole, permission: ActionPermission): boolean {
  switch (permission) {
    case "edit":
      return canEditContent(role);
    case "settings":
      return canManageSettings(role);
    case "adjustVotes":
      return canAdjustVotes(role);
    case "delete":
      return canDeleteRecords(role);
    case "export":
      return canExportCsv(role);
  }
}

export default function AdminSectionPlaceholder({
  sectionKey,
}: {
  sectionKey: AdminSectionKey;
}) {
  const session = useAdminSession();
  const config = SECTION_CONFIGS[sectionKey];

  const visibleActions = config.actions.filter((action) =>
    hasPermission(session.role, action.permission)
  );

  return (
    <div className="mx-auto max-w-[1200px] space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[0.76rem] font-bold uppercase tracking-[0.26em] text-gold-deep">
            Admin Console · {ADMIN_ROLE_LABELS[session.role]}
          </p>
          <h1 className="font-display mt-1.5 text-[clamp(2rem,3.6vw,2.75rem)] leading-[1.1] text-ink">
            {config.title}
          </h1>
          <p className="mt-1.5 text-[0.98rem] text-muted">
            {config.description}
          </p>
        </div>

        {visibleActions.length > 0 && (
          <div className="flex flex-wrap items-center gap-2.5">
            {visibleActions.map((action) => {
              const classes =
                action.variant === "primary"
                  ? "btn-gold inline-flex items-center justify-center rounded-full px-5 py-2.5 text-sm font-bold text-black transition-transform hover:scale-[1.01]"
                  : "inline-flex items-center justify-center rounded-full border border-line bg-white px-5 py-2.5 text-sm font-semibold text-ink hover:border-black transition-colors";

              if (action.href) {
                return (
                  <Link key={action.label} href={action.href} className={classes}>
                    {action.label}
                  </Link>
                );
              }

              return (
                <button
                  key={action.label}
                  type="button"
                  disabled
                  title="Connected in upcoming Phase 2 task"
                  className={`${classes} cursor-not-allowed opacity-70`}
                >
                  {action.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Filter and search utility bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <input
          type="search"
          aria-label={config.searchPlaceholder}
          placeholder={config.searchPlaceholder}
          disabled
          className="w-full rounded-xl border border-line bg-soft px-4 py-2 text-sm text-ink placeholder:text-muted/70 sm:max-w-xs"
        />
        <div className="flex flex-wrap items-center gap-2">
          {config.filterOptions.map((option) => (
            <span
              key={option}
              className="rounded-full border border-line bg-soft px-3.5 py-1.5 text-xs font-semibold text-muted"
            >
              {option}
            </span>
          ))}
        </div>
      </div>

      {/* Empty state panel */}
      <div className="rounded-[20px] border border-line bg-white p-10 text-center">
        <div className="mx-auto mb-4 grid size-12 place-items-center rounded-full border border-gold/40 bg-gold/10 text-gold-deep">
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="9" />
            <path d="M12 8v4" />
            <path d="M12 16h.01" />
          </svg>
        </div>
        <h2 className="text-lg font-bold text-ink">{config.emptyTitle}</h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
          {config.emptyDescription}
        </p>
        {session.role === "viewer" && (
          <p className="mt-4 inline-block rounded-full border border-line bg-soft px-4 py-1.5 text-xs font-semibold text-muted">
            Read-only viewer access: editing and management controls are hidden.
          </p>
        )}
      </div>
    </div>
  );
}
