"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { AlertCircle, Leaf, RefreshCw, ChevronRight } from "lucide-react";

async function fetchStats(orgId?: string | null) {
  const url = orgId ? `/api/dashboard/stats?orgId=${encodeURIComponent(orgId)}` : "/api/dashboard/stats";
  const res = await fetch(url);
  if (!res.ok) throw new Error("Failed to fetch stats");
  return res.json() as Promise<{
    pendingLeaves: number;
    pendingSwaps: number;
  }>;
}

export function DashboardNeedAttention() {
  const searchParams = useSearchParams();
  const orgId = searchParams.get("orgId");
  const { data: stats, isLoading } = useQuery({
    queryKey: ["dashboard-stats", orgId ?? ""],
    queryFn: () => fetchStats(orgId),
  });

  const pendingLeaves = stats?.pendingLeaves ?? 0;
  const pendingSwaps = stats?.pendingSwaps ?? 0;
  const hasPending = pendingLeaves > 0 || pendingSwaps > 0;

  if (isLoading || !hasPending) return null;

  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50/80 dark:border-amber-800/60 dark:bg-amber-950/30 p-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-400">
            <AlertCircle className="h-4 w-4" />
          </span>
          <div>
            <p className="font-medium text-amber-900 dark:text-amber-100">
              Needs your attention
            </p>
            <p className="text-sm text-amber-800/90 dark:text-amber-200/80 mt-0.5">
              {pendingLeaves > 0 && pendingSwaps > 0 && (
                <>{pendingLeaves} leave request{pendingLeaves !== 1 ? "s" : ""} and {pendingSwaps} swap request{pendingSwaps !== 1 ? "s" : ""} pending review</>
              )}
              {pendingLeaves > 0 && pendingSwaps === 0 && (
                <>{pendingLeaves} leave request{pendingLeaves !== 1 ? "s" : ""} pending review</>
              )}
              {pendingLeaves === 0 && pendingSwaps > 0 && (
                <>{pendingSwaps} swap request{pendingSwaps !== 1 ? "s" : ""} pending review</>
              )}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {pendingLeaves > 0 && (
            <Button asChild variant="outline" size="sm" className="gap-1.5 border-amber-300 dark:border-amber-700">
              <Link href="/leaves">
                <Leaf className="h-3.5 w-3.5" />
                Review leaves
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          )}
          {pendingSwaps > 0 && (
            <Button asChild variant="outline" size="sm" className="gap-1.5 border-amber-300 dark:border-amber-700">
              <Link href="/swaps">
                <RefreshCw className="h-3.5 w-3.5" />
                Review swaps
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
