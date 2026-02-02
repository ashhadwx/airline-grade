"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Calendar, Leaf, RefreshCw, BarChart3, Users, Plane } from "lucide-react";

async function fetchStats(orgId?: string | null) {
  const url = orgId ? `/api/dashboard/stats?orgId=${encodeURIComponent(orgId)}` : "/api/dashboard/stats";
  const res = await fetch(url);
  if (!res.ok) throw new Error("Failed to fetch stats");
  return res.json() as Promise<{
    upcomingDuties: number;
    pendingLeaves: number;
    pendingSwaps: number;
    crewCount: number;
  }>;
}

const statCardsBase: {
  title: string;
  href: string;
  icon: React.ElementType;
  key?: keyof { upcomingDuties: number; pendingLeaves: number; pendingSwaps: number; crewCount: number };
  label: string;
  accent: string;
  forCrew?: boolean;
}[] = [
  {
    title: "Duties this week",
    href: "/roster",
    icon: Plane,
    key: "upcomingDuties",
    label: "scheduled",
    accent: "bg-primary/10 text-primary border-primary/20",
  },
  {
    title: "Pending leave requests",
    href: "/leaves",
    icon: Leaf,
    key: "pendingLeaves",
    label: "awaiting review",
    accent: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20",
  },
  {
    title: "Pending swap requests",
    href: "/swaps",
    icon: RefreshCw,
    key: "pendingSwaps",
    label: "awaiting review",
    accent: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20",
  },
  {
    title: "Crew members",
    href: "/crew",
    icon: Users,
    key: "crewCount",
    label: "in your org",
    accent: "bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20",
    forCrew: false,
  },
  {
    title: "Reports",
    href: "/reports",
    icon: BarChart3,
    label: "analytics & export",
    accent: "bg-purple-500/10 text-purple-700 dark:text-purple-400 border-purple-500/20",
  },
];

export function StatsCards({ showCrewCard = true }: { showCrewCard?: boolean }) {
  const searchParams = useSearchParams();
  const orgId = searchParams.get("orgId");
  const { data: stats, isLoading } = useQuery({
    queryKey: ["dashboard-stats", orgId ?? ""],
    queryFn: () => fetchStats(orgId),
  });

  const statCards = statCardsBase.filter(
    (c) => c.forCrew === undefined || (c.forCrew === false && showCrewCard)
  );

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {statCards.map(({ title, href, icon: Icon, key, label, accent }, i) => (
        <Link key={title} href={href} className="block h-full">
          <Card
            className={`h-full overflow-hidden border hover-lift hover:border-primary/30 opacity-0 animate-fade-in-up animate-fill-forwards transition-all duration-200`}
            style={{ animationDelay: `${100 + i * 75}ms` }}
          >
            <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
              <span className="text-sm font-medium text-muted-foreground">{title}</span>
              <span className={`rounded-md border p-1.5 transition-transform duration-200 hover:scale-110 ${accent}`}>
                <Icon className="h-4 w-4" />
              </span>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-9 w-20" />
              ) : key ? (
                <>
                  <p className="text-2xl font-bold tracking-tight tabular-nums">
                    {stats?.[key] ?? 0}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
                </>
              ) : (
                <p className="text-sm text-muted-foreground mt-1">{label}</p>
              )}
            </CardContent>
          </Card>
        </Link>
      ))}
    </div>
  );
}
