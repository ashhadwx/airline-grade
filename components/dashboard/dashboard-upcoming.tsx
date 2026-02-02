"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { format } from "date-fns";
import { Calendar, Plane, ChevronRight } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

async function fetchStats(orgId?: string | null) {
  const url = orgId ? `/api/dashboard/stats?orgId=${encodeURIComponent(orgId)}` : "/api/dashboard/stats";
  const res = await fetch(url);
  if (!res.ok) throw new Error("Failed to fetch stats");
  return res.json() as Promise<{
    upcomingDutiesList: { id: string; type: string; start: string; end: string; base: string; flightNo?: string; origin?: string; destination?: string }[];
  }>;
}

export function DashboardUpcoming() {
  const searchParams = useSearchParams();
  const orgId = searchParams.get("orgId");
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard-stats", orgId ?? ""],
    queryFn: () => fetchStats(orgId),
  });

  const list = data?.upcomingDutiesList ?? [];

  if (isLoading) {
    return (
      <div className="rounded-xl border bg-card p-5">
        <h2 className="text-lg font-semibold tracking-tight flex items-center gap-2">
          <Plane className="h-5 w-5 text-primary" />
          Upcoming duties
        </h2>
        <p className="text-sm text-muted-foreground mt-0.5">Your next scheduled duties</p>
        <div className="mt-4 space-y-2">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-14 w-full rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  if (list.length === 0) {
    return (
      <div className="rounded-xl border bg-card p-5">
        <h2 className="text-lg font-semibold tracking-tight flex items-center gap-2">
          <Plane className="h-5 w-5 text-primary" />
          Upcoming duties
        </h2>
        <p className="text-sm text-muted-foreground mt-0.5">Your next scheduled duties</p>
        <div className="mt-4 rounded-lg border border-dashed bg-muted/30 p-6 text-center">
          <Calendar className="mx-auto h-10 w-10 text-muted-foreground/60" />
          <p className="text-sm font-medium text-muted-foreground mt-2">No upcoming duties</p>
          <p className="text-xs text-muted-foreground mt-0.5">View roster for full schedule</p>
          <Link
            href="/roster"
            className="inline-flex items-center gap-1 text-sm font-medium text-primary mt-3 hover:underline"
          >
            Open Roster
            <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border bg-card p-5">
      <h2 className="text-lg font-semibold tracking-tight flex items-center gap-2">
        <Plane className="h-5 w-5 text-primary" />
        Upcoming duties
      </h2>
      <p className="text-sm text-muted-foreground mt-0.5">Your next scheduled duties</p>
      <ul className="mt-4 space-y-2">
        {list.map((duty) => {
          const start = new Date(duty.start);
          const end = new Date(duty.end);
          const subtitle = duty.flightNo
            ? `${duty.flightNo}${duty.origin && duty.destination ? ` · ${duty.origin} → ${duty.destination}` : ""}`
            : duty.base;
          return (
            <li key={duty.id}>
              <Link
                href="/roster"
                className="flex items-center gap-4 rounded-lg border p-3 transition-colors hover:bg-muted/50 hover:border-primary/30"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Plane className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{duty.type}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {format(start, "EEE, d MMM")} · {format(start, "HH:mm")} – {format(end, "HH:mm")}
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          );
        })}
      </ul>
      <Link
        href="/roster"
        className="mt-3 flex items-center justify-center gap-1 text-sm font-medium text-primary hover:underline"
      >
        View full roster
        <ChevronRight className="h-4 w-4" />
      </Link>
    </div>
  );
}
