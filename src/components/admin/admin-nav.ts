export interface AdminNavItem {
  label: string;
  href: string;
  key:
    | "overview"
    | "registrations"
    | "people"
    | "contestants"
    | "categories"
    | "nominees"
    | "voting"
    | "transactions"
    | "settings";
}

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  { key: "overview", label: "Overview", href: "/admin" },
  { key: "registrations", label: "Registrations", href: "/admin/registrations" },
  { key: "people", label: "People", href: "/admin/people" },
  { key: "contestants", label: "Contestants", href: "/admin/contestants" },
  { key: "categories", label: "Award Categories", href: "/admin/categories" },
  { key: "nominees", label: "Award Nominees", href: "/admin/nominees" },
  { key: "voting", label: "Voting", href: "/admin/voting" },
  { key: "transactions", label: "Transactions", href: "/admin/transactions" },
  { key: "settings", label: "Settings", href: "/admin/settings" },
];
