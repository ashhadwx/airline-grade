"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Calendar,
  Users,
  UserCog,
  ClipboardList,
  Leaf,
  RefreshCw,
  BarChart3,
  Settings,
  User,
  Building2,
  CreditCard,
} from "lucide-react";
import { useSession } from "next-auth/react";
import { ROLES } from "@/lib/constants";

type NavItem = {
  href: string;
  label: string;
  icon: React.ElementType;
  roles?: string[];
  section: "overview" | "operations" | "insights" | "organization";
};

const navItems: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, section: "overview" },
  { href: "/roster", label: "Roster", icon: Calendar, section: "overview" },
  { href: "/organizations", label: "Organizations", icon: Building2, roles: [ROLES.SUPER_ADMIN], section: "organization" },
  { href: "/users", label: "Users", icon: UserCog, roles: [ROLES.SUPER_ADMIN, ROLES.ORG_ADMIN, ROLES.MANAGER], section: "organization" },
  { href: "/crew", label: "Crew", icon: Users, roles: [ROLES.SUPER_ADMIN, ROLES.ORG_ADMIN, ROLES.SCHEDULER, ROLES.MANAGER], section: "operations" },
  { href: "/duties", label: "Duties", icon: ClipboardList, roles: [ROLES.SUPER_ADMIN, ROLES.ORG_ADMIN, ROLES.SCHEDULER, ROLES.MANAGER], section: "operations" },
  { href: "/leaves", label: "Leaves", icon: Leaf, section: "operations" },
  { href: "/swaps", label: "Swaps", icon: RefreshCw, section: "operations" },
  { href: "/reports", label: "Reports", icon: BarChart3, section: "insights" },
  { href: "/subscriptions", label: "Subscriptions", icon: CreditCard, roles: [ROLES.SUPER_ADMIN, ROLES.ORG_ADMIN], section: "organization" },
  { href: "/settings", label: "Settings", icon: Settings, roles: [ROLES.SUPER_ADMIN, ROLES.ORG_ADMIN], section: "organization" },
];

const sectionLabels: Record<NavItem["section"], string> = {
  overview: "Overview",
  operations: "Operations",
  insights: "Insights",
  organization: "Organization",
};

const sectionOrder: NavItem["section"][] = ["overview", "operations", "insights", "organization"];

function NavLink({
  href,
  label,
  icon: Icon,
  active,
}: {
  href: string;
  label: string;
  icon: React.ElementType;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-all duration-200",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card",
        active
          ? "bg-primary/10 text-primary font-medium shadow-[inset_3px_0_0_0_hsl(var(--primary))]"
          : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
      )}
    >
      <span
        className={cn(
          "flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition-colors duration-200",
          active ? "bg-primary/15 text-primary" : "bg-muted/80 text-muted-foreground group-hover:bg-muted"
        )}
      >
        <Icon className="h-4 w-4" strokeWidth={active ? 2.25 : 2} />
      </span>
      <span className="truncate">{label}</span>
    </Link>
  );
}

export function DashboardNav() {
  const pathname = usePathname();
  const role = useSession().data?.user?.role;

  const visible = navItems.filter((item) => !item.roles || (role && item.roles.includes(role)));

  const bySection = sectionOrder.map((section) => ({
    section,
    label: sectionLabels[section],
    items: visible.filter((item) => item.section === section),
  })).filter((g) => g.items.length > 0);

  return (
    <nav className="flex flex-col gap-6 pb-2">
      {bySection.map(({ section, label, items }) => (
        <div key={section} className="space-y-1">
          <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            {label}
          </p>
          <ul className="space-y-0.5">
            {items.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href || pathname.startsWith(item.href + "/");
              return (
                <li key={item.href}>
                  <NavLink href={item.href} label={item.label} icon={Icon} active={active} />
                </li>
              );
            })}
          </ul>
        </div>
      ))}

      <div className="mt-auto space-y-1 pt-2 border-t border-border/80">
        <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Account
        </p>
        <ul className="space-y-0.5">
          <li>
            <NavLink
              href="/profile"
              label="Profile"
              icon={User}
              active={pathname === "/profile"}
            />
          </li>
        </ul>
      </div>
    </nav>
  );
}
