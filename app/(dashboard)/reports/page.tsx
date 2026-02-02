"use client";

import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { format, startOfMonth } from "date-fns";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useSession } from "next-auth/react";
import {
  BarChart3,
  FileDown,
  Settings2,
  Leaf,
  RefreshCw,
  ClipboardList,
  Calendar,
  AlertTriangle,
  MapPin,
} from "lucide-react";
import { formatDate, cn } from "@/lib/utils";

const DUTY_TYPE_LABELS: Record<string, string> = {
  flight: "Flight",
  standby: "Standby",
  off: "Off",
  rest: "Rest",
  training: "Training",
};

const LEAVE_TYPE_LABELS: Record<string, string> = {
  sick: "Sick",
  casual: "Casual",
  vacation: "Vacation",
  emergency: "Emergency",
};

async function fetchHours(month: string, orgId?: string | null) {
  const params = new URLSearchParams({ month });
  if (orgId) params.set("orgId", orgId);
  const res = await fetch(`/api/reports/hours?${params.toString()}`);
  if (!res.ok) throw new Error("Failed to fetch");
  return res.json();
}

async function fetchSummary(month: string, orgId?: string | null) {
  const params = new URLSearchParams({ month });
  if (orgId) params.set("orgId", orgId);
  const res = await fetch(`/api/reports/summary?${params.toString()}`);
  if (!res.ok) throw new Error("Failed to fetch summary");
  return res.json() as Promise<{
    month: string;
    leaveSummary: { byStatus: { pending: number; approved: number; rejected: number }; byType: Record<string, number>; total: number };
    swapSummary: { byStatus: { pending: number; approved: number; rejected: number }; total: number };
    dutyByType: Record<string, number>;
    dutyTotal: number;
  }>;
}

async function fetchSettings() {
  const res = await fetch("/api/settings");
  if (!res.ok) throw new Error("Failed to fetch settings");
  return res.json() as Promise<{
    settings?: {
      minRestHours?: number;
      maxDutyHoursPerDay?: number;
      maxDutyHoursPerWeek?: number;
    };
  }>;
}

async function fetchDetail(month: string, orgId?: string | null) {
  const params = new URLSearchParams({ month });
  if (orgId) params.set("orgId", orgId);
  const res = await fetch(`/api/reports/detail?${params.toString()}`);
  if (!res.ok) throw new Error("Failed to fetch detail");
  return res.json() as Promise<{
    month: string;
    leaveDetails: { id: string; userName: string; type: string; start: string; end: string; days: number; status: string }[];
    swapDetails: { id: string; fromUser: string; toUser: string; dutyDate: string; dutyType: string; status: string }[];
    dutyByBase: { base: string; count: number; totalHours: number }[];
    compliance: { userId: string; name: string; maxDayHours: number; maxWeekHours: number; overDay: boolean; overWeek: boolean }[];
    limits: { maxDutyHoursPerDay: number; maxDutyHoursPerWeek: number };
  }>;
}

type SummaryRow = {
  userId: string;
  name?: string;
  base?: string;
  hours: number;
  dutyCount: number;
  byType?: Record<string, number>;
  hoursByType?: Record<string, number>;
  byBase?: Record<string, number>;
};

async function fetchOrganizations() {
  const res = await fetch("/api/organizations");
  if (!res.ok) throw new Error("Failed to fetch organizations");
  return res.json() as Promise<{ _id: string; name: string; code: string }[]>;
}

export default function ReportsPage() {
  const { data: session } = useSession();
  const [month, setMonth] = useState(() => format(startOfMonth(new Date()), "yyyy-MM"));
  const [selectedOrgId, setSelectedOrgId] = useState<string>("");
  const isSuperAdmin = session?.user?.role === "super_admin";
  
  // Set default to user's organization if available
  useEffect(() => {
    if (session?.user?.orgId && !selectedOrgId) {
      setSelectedOrgId(session.user.orgId);
    }
  }, [session?.user?.orgId, selectedOrgId]);
  
  const effectiveOrgId = isSuperAdmin && selectedOrgId ? selectedOrgId : null;

  const { data: orgs } = useQuery({
    queryKey: ["organizations"],
    queryFn: fetchOrganizations,
    enabled: isSuperAdmin,
  });

  const { data, isLoading } = useQuery({
    queryKey: ["reports-hours", month, effectiveOrgId ?? ""],
    queryFn: () => fetchHours(month, effectiveOrgId),
  });

  const { data: summaryData, isLoading: summaryLoading } = useQuery({
    queryKey: ["reports-summary", month, effectiveOrgId ?? ""],
    queryFn: () => fetchSummary(month, effectiveOrgId),
  });

  const { data: detailData, isLoading: detailLoading } = useQuery({
    queryKey: ["reports-detail", month, effectiveOrgId ?? ""],
    queryFn: () => fetchDetail(month, effectiveOrgId),
  });

  const { data: settings } = useQuery({
    queryKey: ["settings", effectiveOrgId ?? ""],
    queryFn: () =>
      fetch(effectiveOrgId ? `/api/settings?orgId=${encodeURIComponent(effectiveOrgId)}` : "/api/settings").then((r) => {
        if (!r.ok) throw new Error("Failed to fetch settings");
        return r.json();
      }),
  });

  const summary = (data?.summary ?? []) as SummaryRow[];
  const s = settings?.settings;
  const minRest = s?.minRestHours ?? 12;
  const maxDay = s?.maxDutyHoursPerDay ?? 14;
  const maxWeek = s?.maxDutyHoursPerWeek ?? 60;
  const isCrew = session?.user?.role === "crew";
  const isEmpty = !isLoading && summary.length === 0;

  const leaveSummary = summaryData?.leaveSummary;
  const swapSummary = summaryData?.swapSummary;
  const dutyByType = summaryData?.dutyByType ?? {};
  const dutyTotal = summaryData?.dutyTotal ?? 0;
  const leaveDetails = detailData?.leaveDetails ?? [];
  const swapDetails = detailData?.swapDetails ?? [];
  const dutyByBaseList = detailData?.dutyByBase ?? [];
  const complianceList = detailData?.compliance ?? [];
  const reportLimits = detailData?.limits;

  const exportRoster = () => {
    const start = `${month}-01`;
    const end = format(
      new Date(parseInt(month.slice(0, 4), 10), parseInt(month.slice(5), 10), 0),
      "yyyy-MM-dd"
    );
    window.open(`/api/export/roster?start=${start}&end=${end}`, "_blank");
  };

  const reportPeriodLabel = format(new Date(month + "-01"), "MMMM yyyy");
  const generatedOn = format(new Date(), "PPpp");

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Reports</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Hours, leaves, swaps, and duty breakdown for the selected period
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isSuperAdmin && orgs && orgs.length > 0 && (
            <select
              value={selectedOrgId}
              onChange={(e) => setSelectedOrgId(e.target.value)}
              className="flex h-10 rounded-md border border-input bg-background px-3 py-2 text-sm w-[12rem]"
              aria-label="Select organization"
            >
              <option value="">Select organization</option>
              {orgs.map((org) => (
                <option key={org._id} value={org._id}>
                  {org.name} ({org.code})
                </option>
              ))}
            </select>
          )}
          <Input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="w-[10rem]"
            aria-label="Select month"
          />
          {session?.user?.role !== "crew" && (
            <Button variant="outline" size="sm" onClick={exportRoster} aria-label="Export roster as CSV">
              <FileDown className="mr-2 h-4 w-4" />
              Export roster CSV
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <Calendar className="h-3.5 w-3.5" />
          Report period: <strong className="text-foreground">{reportPeriodLabel}</strong>
        </span>
        <span>Generated: {generatedOn}</span>
      </div>

      {summaryLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-28 rounded-lg" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <ClipboardList className="h-4 w-4" />
                Duties
              </CardTitle>
              <CardDescription>Total duties in period</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold tabular-nums">{dutyTotal}</p>
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                {Object.entries(dutyByType)
                  .filter(([, n]) => n > 0)
                  .map(([type, n]) => (
                    <span key={type}>
                      {DUTY_TYPE_LABELS[type] ?? type}: {n}
                    </span>
                  ))}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Leaf className="h-4 w-4" />
                Leave requests
              </CardTitle>
              <CardDescription>Leaves overlapping this period</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold tabular-nums">{leaveSummary?.total ?? 0}</p>
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                <span>Pending: {leaveSummary?.byStatus.pending ?? 0}</span>
                <span>Approved: {leaveSummary?.byStatus.approved ?? 0}</span>
                <span>Rejected: {leaveSummary?.byStatus.rejected ?? 0}</span>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <RefreshCw className="h-4 w-4" />
                Swap requests
              </CardTitle>
              <CardDescription>Swaps created in this period</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold tabular-nums">{swapSummary?.total ?? 0}</p>
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                <span>Pending: {swapSummary?.byStatus.pending ?? 0}</span>
                <span>Approved: {swapSummary?.byStatus.approved ?? 0}</span>
                <span>Rejected: {swapSummary?.byStatus.rejected ?? 0}</span>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <BarChart3 className="h-4 w-4" />
                Hours (crew)
              </CardTitle>
              <CardDescription>Total duty hours in period</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold tabular-nums">
                {summary.reduce((acc, r) => acc + r.hours, 0).toFixed(1)}h
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {summary.length} {summary.length === 1 ? "person" : "people"} with duties
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5" />
            Hours summary by user
          </CardTitle>
          <CardDescription>
            Total hours and duty count by user for {reportPeriodLabel}. Breakdown by duty type.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full rounded-md" />
              <Skeleton className="h-10 w-full rounded-md" />
              <Skeleton className="h-10 w-full rounded-md" />
              <Skeleton className="h-10 w-full rounded-md" />
            </div>
          ) : isEmpty ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16 px-4">
              <BarChart3 className="h-12 w-12 text-muted-foreground/60 mb-4" />
              <p className="text-sm font-medium text-foreground">No data for this month</p>
              <p className="text-xs text-muted-foreground mt-1 text-center max-w-sm">
                There are no duty hours recorded for {reportPeriodLabel}. Try another month.
              </p>
            </div>
          ) : (
            <div className="rounded-lg border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User</TableHead>
                    <TableHead>Base</TableHead>
                    <TableHead className="text-right">Total hours</TableHead>
                    <TableHead className="text-right">Duties</TableHead>
                    <TableHead className="text-right">Flight (h)</TableHead>
                    <TableHead className="text-right">Standby (h)</TableHead>
                    <TableHead className="text-right">Off (h)</TableHead>
                    <TableHead className="text-right">Rest (h)</TableHead>
                    <TableHead className="text-right">Training (h)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {summary.map((row, index) => (
                    <TableRow key={row.userId ? `${row.userId}-${index}` : `row-${index}`}>
                      <TableCell className="font-medium">
                        {isCrew ? "You" : row.name || row.userId}
                      </TableCell>
                      <TableCell className="text-muted-foreground">{row.base ?? "—"}</TableCell>
                      <TableCell className="text-right tabular-nums font-medium">{row.hours.toFixed(1)}</TableCell>
                      <TableCell className="text-right tabular-nums">{row.dutyCount}</TableCell>
                      <TableCell className="text-right tabular-nums text-muted-foreground">
                        {(row.hoursByType?.flight ?? 0) > 0 ? (row.hoursByType?.flight ?? 0).toFixed(1) : "—"}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-muted-foreground">
                        {(row.hoursByType?.standby ?? 0) > 0 ? (row.hoursByType?.standby ?? 0).toFixed(1) : "—"}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-muted-foreground">
                        {(row.hoursByType?.off ?? 0) > 0 ? (row.hoursByType?.off ?? 0).toFixed(1) : "—"}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-muted-foreground">
                        {(row.hoursByType?.rest ?? 0) > 0 ? (row.hoursByType?.rest ?? 0).toFixed(1) : "—"}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-muted-foreground">
                        {(row.hoursByType?.training ?? 0) > 0 ? (row.hoursByType?.training ?? 0).toFixed(1) : "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {!detailLoading && dutyByBaseList.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <MapPin className="h-4 w-4" />
              Duties by base
            </CardTitle>
            <CardDescription>Duty count and total hours per base for {reportPeriodLabel}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="rounded-lg border overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Base</TableHead>
                    <TableHead className="text-right">Duties</TableHead>
                    <TableHead className="text-right">Total hours</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {dutyByBaseList.map((row) => (
                    <TableRow key={row.base}>
                      <TableCell className="font-medium">{row.base || "—"}</TableCell>
                      <TableCell className="text-right tabular-nums">{row.count}</TableCell>
                      <TableCell className="text-right tabular-nums">{row.totalHours.toFixed(1)}h</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {!detailLoading && leaveDetails.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Leaf className="h-4 w-4" />
              Leave requests detail
            </CardTitle>
            <CardDescription>Leave requests overlapping {reportPeriodLabel} with dates and status</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="rounded-lg border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Start</TableHead>
                    <TableHead>End</TableHead>
                    <TableHead className="text-right">Days</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {leaveDetails.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className="font-medium">{row.userName || "—"}</TableCell>
                      <TableCell>{LEAVE_TYPE_LABELS[row.type] ?? row.type}</TableCell>
                      <TableCell className="whitespace-nowrap">{formatDate(row.start)}</TableCell>
                      <TableCell className="whitespace-nowrap">{formatDate(row.end)}</TableCell>
                      <TableCell className="text-right tabular-nums">{row.days}</TableCell>
                      <TableCell>
                        <span
                          className={cn(
                            "inline-flex rounded-full px-2 py-0.5 text-xs font-medium",
                            row.status === "approved" && "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
                            row.status === "pending" && "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400",
                            row.status === "rejected" && "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"
                          )}
                        >
                          {row.status}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {!detailLoading && swapDetails.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <RefreshCw className="h-4 w-4" />
              Swap requests detail
            </CardTitle>
            <CardDescription>Swap requests created in {reportPeriodLabel}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="rounded-lg border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>From</TableHead>
                    <TableHead>To</TableHead>
                    <TableHead>Duty date</TableHead>
                    <TableHead>Duty type</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {swapDetails.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className="font-medium">{row.fromUser || "—"}</TableCell>
                      <TableCell>{row.toUser || "—"}</TableCell>
                      <TableCell className="whitespace-nowrap">{row.dutyDate ? formatDate(row.dutyDate) : "—"}</TableCell>
                      <TableCell>{(DUTY_TYPE_LABELS[row.dutyType] ?? row.dutyType) || "—"}</TableCell>
                      <TableCell>
                        <span
                          className={cn(
                            "inline-flex rounded-full px-2 py-0.5 text-xs font-medium",
                            row.status === "approved" && "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
                            row.status === "pending" && "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400",
                            row.status === "rejected" && "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"
                          )}
                        >
                          {row.status}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {!detailLoading && complianceList.length > 0 && (
        <Card className="border-amber-200 dark:border-amber-900/50 bg-amber-50/50 dark:bg-amber-950/20">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base text-amber-800 dark:text-amber-200">
              <AlertTriangle className="h-4 w-4" />
              Compliance – need attention
            </CardTitle>
            <CardDescription>
              Crew who exceeded organization limits in {reportPeriodLabel}. Max day: {reportLimits?.maxDutyHoursPerDay ?? maxDay}h, max week: {reportLimits?.maxDutyHoursPerWeek ?? maxWeek}h.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="rounded-lg border border-amber-200 dark:border-amber-800 overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User</TableHead>
                    <TableHead className="text-right">Max hours (day)</TableHead>
                    <TableHead className="text-right">Max hours (week)</TableHead>
                    <TableHead>Exceeded</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {complianceList.map((row) => (
                    <TableRow key={row.userId}>
                      <TableCell className="font-medium">{row.name || row.userId}</TableCell>
                      <TableCell className="text-right tabular-nums">{row.maxDayHours}h</TableCell>
                      <TableCell className="text-right tabular-nums">{row.maxWeekHours}h</TableCell>
                      <TableCell>
                        <span className="text-amber-700 dark:text-amber-300 text-sm">
                          {row.overDay && row.overWeek ? "Day & week" : row.overDay ? "Day" : "Week"}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {!summaryLoading && (leaveSummary?.total ?? 0) > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Leaf className="h-4 w-4" />
              Leave requests by type
            </CardTitle>
            <CardDescription>Leave requests overlapping this period, by leave type</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="rounded-lg border overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Leave type</TableHead>
                    <TableHead className="text-right">Count</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {Object.entries(leaveSummary?.byType ?? {}).map(([type, count]) => (
                    <TableRow key={type}>
                      <TableCell className="font-medium">{LEAVE_TYPE_LABELS[type] ?? type}</TableCell>
                      <TableCell className="text-right tabular-nums">{count}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Settings2 className="h-4 w-4" />
            Organization limits
          </CardTitle>
          <CardDescription>
            Scheduling rules for this organization (from Settings). Use these when reviewing hours and compliance.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          <ul className="list-disc list-inside space-y-1">
            <li>
              Min rest between duties: <span className="font-medium text-foreground">{minRest}h</span>
            </li>
            <li>
              Max duty hours per day: <span className="font-medium text-foreground">{maxDay}h</span>
            </li>
            <li>
              Max duty hours per week: <span className="font-medium text-foreground">{maxWeek}h</span>
            </li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
