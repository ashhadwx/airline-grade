import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatsCards } from "@/components/dashboard/stats-cards";
import { DashboardNeedAttention } from "@/components/dashboard/dashboard-need-attention";
import { DashboardUpcoming } from "@/components/dashboard/dashboard-upcoming";
import { DashboardAirlineNews } from "@/components/dashboard/dashboard-airline-news";
import { DashboardLiveFlight } from "@/components/dashboard/dashboard-live-flight";
import { DashboardOrgSelector } from "@/components/dashboard/dashboard-org-selector";
import { DashboardUber } from "@/components/dashboard/dashboard-uber";
import { DashboardHotels } from "@/components/dashboard/dashboard-hotels";
import {
  Calendar,
  ClipboardList,
  FileText,
  Users,
  Settings,
  Leaf,
  RefreshCw,
  BarChart3,
  Plane,
  ChevronRight,
  Building2,
  CreditCard,
} from "lucide-react";
import { format } from "date-fns";

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

const roleLabels: Record<string, string> = {
  super_admin: "Super Admin",
  org_admin: "Org Admin",
  scheduler: "Scheduler",
  manager: "Manager",
  crew: "Crew",
};

const quickActions: {
  title: string;
  href: string;
  description: string;
  icon: React.ElementType;
  roles?: string[];
}[] = [
  { title: "Roster", href: "/roster", description: "View and manage weekly roster", icon: Calendar },
  { title: "Leaves", href: "/leaves", description: "Leave requests and approvals", icon: Leaf },
  { title: "Swaps", href: "/swaps", description: "Duty swap requests", icon: RefreshCw },
  {
    title: "Crew",
    href: "/crew",
    description: "Crew roster and import",
    icon: Users,
    roles: ["org_admin", "scheduler", "manager"],
  },
  {
    title: "Duties",
    href: "/duties",
    description: "Create and assign duties",
    icon: ClipboardList,
    roles: ["org_admin", "scheduler", "manager"],
  },
  { title: "Reports", href: "/reports", description: "Hours summary and CSV export", icon: BarChart3 },
  {
    title: "Create organization",
    href: "/organizations/new",
    description: "Add a new organization",
    icon: Building2,
    roles: ["super_admin"],
  },
  {
    title: "Subscriptions",
    href: "/subscriptions",
    description: "Manage subscription and billing",
    icon: CreditCard,
    roles: ["org_admin", "super_admin"],
  },
  {
    title: "Settings",
    href: "/settings",
    description: "Organization and bases",
    icon: Settings,
    roles: ["org_admin", "super_admin"],
  },
];

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  const role = session?.user?.role ?? "";
  const roleLabel = roleLabels[role] ?? role;

  const visibleActions = quickActions.filter(
    (a) => !a.roles || a.roles.includes(role)
  );

  return (
    <div className="space-y-8">
      {/* Welcome banner — airline-style with accent stripe + decorative graphic */}
      <div
        className="relative overflow-hidden rounded-xl border bg-gradient-to-br from-primary/8 via-card to-card p-6 shadow-sm opacity-0 animate-fade-in-up animation-delay-0 animate-fill-forwards"
        style={{ animationDelay: "0ms" }}
      >
        {/* Decorative SVG: subtle plane path / curve */}
        <div className="absolute right-4 top-1/2 -translate-y-1/2 w-32 h-32 opacity-[0.07] pointer-events-none" aria-hidden>
          <svg viewBox="0 0 100 100" fill="none" className="w-full h-full text-primary">
            <path d="M10 50 Q40 20 70 50 T130 50" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
            <circle cx="70" cy="50" r="8" fill="currentColor" />
          </svg>
        </div>
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-primary/40 transition-all duration-300" aria-hidden />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-muted-foreground">
              {getGreeting()}, {session?.user?.name}
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight">
              Operations Dashboard
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                {roleLabel}
              </span>
              <span className="text-sm text-muted-foreground">
                {format(new Date(), "EEEE, d MMMM yyyy")}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <DashboardOrgSelector />
            <Button asChild size="sm" className="gap-1.5">
              <Link href="/roster">
                <Plane className="h-4 w-4" />
                View Roster
                <ChevronRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </div>

      {/* Need attention (pending leaves/swaps) */}
      <DashboardNeedAttention />

      {/* Live flight (when logged-in member is assigned to a flight currently in the air) */}
      <DashboardLiveFlight />

      {/* Overview stats + Upcoming duties — two columns on large screens */}
      <div className="grid gap-8 lg:grid-cols-3 opacity-0 animate-fade-in-up animate-fill-forwards" style={{ animationDelay: "150ms" }}>
        <div className="lg:col-span-2 space-y-4">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">Overview</h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              Key counts for the next 7 days and pending items
            </p>
            <div className="mt-4">
              <StatsCards showCrewCard={role !== "crew"} />
            </div>
          </div>
        </div>
        <div className="lg:col-span-1 space-y-4">
          <DashboardUpcoming />
          <DashboardHotels />
          <DashboardUber />
        </div>
      </div>

      {/* Airline & aviation news */}
      <div className="opacity-0 animate-fade-in-up animate-fill-forwards" style={{ animationDelay: "300ms" }}>
        <DashboardAirlineNews />
      </div>

      {/* Quick actions */}
      <Card className="opacity-0 animate-fade-in-up animate-fill-forwards border shadow-sm transition-shadow duration-200" style={{ animationDelay: "400ms" }}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-muted-foreground transition-transform duration-200" />
            Quick actions
          </CardTitle>
          <CardDescription>
            Shortcuts to main areas of the system
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visibleActions.map(({ title, href, description, icon: Icon }, i) => (
              <Link key={href} href={href} className="group block">
                <div className="flex items-start gap-4 rounded-lg border p-4 card-hover hover:bg-muted/50 hover:border-primary/30 transition-all duration-200">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary transition-transform duration-200 group-hover:scale-110">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{title}</p>
                    <p className="text-sm text-muted-foreground mt-0.5">{description}</p>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground mt-1 transition-transform duration-200 group-hover:translate-x-1" />
                </div>
              </Link>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
