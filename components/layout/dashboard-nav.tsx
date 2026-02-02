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
import { Button } from "@/components/ui/button";

const navItems: { href: string; label: string; icon: React.ElementType; roles?: string[] }[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/roster", label: "Roster", icon: Calendar },
  { href: "/organizations", label: "Organizations", icon: Building2, roles: [ROLES.SUPER_ADMIN] },
  { href: "/users", label: "Users", icon: UserCog, roles: [ROLES.SUPER_ADMIN, ROLES.ORG_ADMIN, ROLES.MANAGER] },
  { href: "/crew", label: "Crew", icon: Users, roles: [ROLES.SUPER_ADMIN, ROLES.ORG_ADMIN, ROLES.SCHEDULER, ROLES.MANAGER] },
  { href: "/duties", label: "Duties", icon: ClipboardList, roles: [ROLES.SUPER_ADMIN, ROLES.ORG_ADMIN, ROLES.SCHEDULER, ROLES.MANAGER] },
  { href: "/leaves", label: "Leaves", icon: Leaf },
  { href: "/swaps", label: "Swaps", icon: RefreshCw },
  { href: "/reports", label: "Reports", icon: BarChart3 },
  { href: "/subscriptions", label: "Subscriptions", icon: CreditCard, roles: [ROLES.SUPER_ADMIN, ROLES.ORG_ADMIN] },
  { href: "/settings", label: "Settings", icon: Settings, roles: [ROLES.SUPER_ADMIN, ROLES.ORG_ADMIN] },
];

export function DashboardNav() {
  const pathname = usePathname();
  const session = useSession();
  const role = session.data?.user?.role;

  const visible = navItems.filter((item) => !item.roles || (role && item.roles.includes(role)));

  return (
    <nav className="flex flex-col gap-1">
      {visible.map((item) => {
        const Icon = item.icon;
        const active = pathname === item.href || pathname.startsWith(item.href + "/");
        return (
          <Link key={item.href} href={item.href} className="block">
            <Button
              variant={active ? "secondary" : "ghost"}
              className={cn(
                "w-full justify-start transition-all duration-200",
                active && "bg-primary/10 text-primary shadow-sm",
                !active && "hover:bg-muted/80 hover:translate-x-0.5"
              )}
            >
              <Icon className="mr-2 h-4 w-4 transition-transform duration-200 group-hover:scale-110" />
              {item.label}
            </Button>
          </Link>
        );
      })}
      <div className="mt-auto pt-4 border-t">
        <Link href="/profile" className="block">
          <Button
            variant="ghost"
            className={cn(
              "w-full justify-start transition-all duration-200",
              pathname === "/profile" && "bg-primary/10 text-primary",
              pathname !== "/profile" && "hover:bg-muted/80 hover:translate-x-0.5"
            )}
          >
            <User className="mr-2 h-4 w-4" />
            Profile
          </Button>
        </Link>
      </div>
    </nav>
  );
}
