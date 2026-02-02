"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { addDays, startOfWeek, format, isSameDay, parseISO } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  Plane,
  CalendarCheck,
  Link2,
  Unlink,
  Clock,
  Users,
  MapPin,
  Calendar,
  UserCheck,
  UserX,
  Filter,
  X,
  Info,
  Plus,
} from "lucide-react";
import Link from "next/link";
import { useToast } from "@/hooks/use-toast";
import { CardDescription } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface RosterDuty {
  _id: string;
  type: string;
  base: string;
  start: string;
  end: string;
  metadata?: { flightNo?: string };
  assignedUserIds?: { name: string }[];
}

interface CalendarEventItem {
  id: string;
  summary: string;
  description?: string;
  start: string;
  end: string;
  htmlLink?: string;
}

async function fetchDuties(start: string, end: string): Promise<RosterDuty[]> {
  const res = await fetch(`/api/duties?start=${start}&end=${end}`);
  if (!res.ok) throw new Error("Failed to fetch duties");
  return res.json();
}

function getDutyTypeColor(type: string): string {
  const colors: Record<string, string> = {
    flight: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 border-blue-200 dark:border-blue-800",
    standby: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 border-amber-200 dark:border-amber-800",
    training: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400 border-purple-200 dark:border-purple-800",
    rest: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 border-green-200 dark:border-green-800",
    off: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300 border-gray-200 dark:border-gray-700",
  };
  return colors[type.toLowerCase()] || "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300 border-gray-200 dark:border-gray-700";
}

function DutyCard({ d }: { d: RosterDuty }) {
  const startTime = format(parseISO(d.start), "HH:mm");
  const endTime = format(parseISO(d.end), "HH:mm");
  const assignees = d.assignedUserIds?.map((u) => u.name).join(", ") || "Unassigned";
  const isAssigned = d.assignedUserIds && d.assignedUserIds.length > 0;
  const assigneeCount = d.assignedUserIds?.length || 0;
  
  return (
    <Link href={`/duties/${d._id}`} className="block group">
      <div className="rounded-xl border-2 bg-card p-3 text-xs shadow-sm transition-all duration-200 hover:border-primary/60 hover:shadow-lg hover:-translate-y-1 hover:scale-[1.02]">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-primary" />
            <span className="font-bold tabular-nums text-foreground">
              {startTime} – {endTime}
            </span>
          </div>
          <Badge
            className={cn(
              "text-[10px] font-semibold capitalize border px-2 py-0.5 shrink-0",
              getDutyTypeColor(d.type)
            )}
          >
            {d.type}
          </Badge>
        </div>
        {d.metadata?.flightNo && (
          <div className="mb-2 flex items-center gap-1.5 rounded-lg bg-primary/15 border border-primary/20 px-2 py-1.5 font-mono text-[11px] font-bold text-primary">
            <Plane className="h-3.5 w-3.5 shrink-0" />
            <span>{d.metadata.flightNo}</span>
          </div>
        )}
        <div className="space-y-1.5">
          {d.base && (
            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <MapPin className="h-3 w-3 shrink-0" />
              <span className="font-medium">{d.base}</span>
            </div>
          )}
          <div className="flex items-center gap-1.5 text-[11px]" title={assignees}>
            {isAssigned ? (
              <>
                <div className="flex items-center gap-1 rounded-full bg-green-100 dark:bg-green-900/30 px-1.5 py-0.5">
                  <UserCheck className="h-3 w-3 text-green-600 dark:text-green-400 shrink-0" />
                  {assigneeCount > 1 && (
                    <span className="text-[10px] font-bold text-green-700 dark:text-green-400">
                      {assigneeCount}
                    </span>
                  )}
                </div>
                <span className="line-clamp-1 font-semibold text-green-700 dark:text-green-400 flex-1 min-w-0">
                  {assignees}
                </span>
              </>
            ) : (
              <>
                <div className="flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-900/30 px-1.5 py-0.5">
                  <UserX className="h-3 w-3 text-amber-600 dark:text-amber-400 shrink-0" />
                </div>
                <span className="line-clamp-1 font-semibold text-amber-700 dark:text-amber-400">
                  Unassigned
                </span>
              </>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}

function CalendarEventCard({ e }: { e: CalendarEventItem }) {
  const startStr = e.start.includes("T") ? e.start : `${e.start}T00:00:00`;
  const endStr = e.end.includes("T") ? e.end : `${e.end}T23:59:59`;
  const startTime = format(parseISO(startStr), "HH:mm");
  const endTime = format(parseISO(endStr), "HH:mm");
  const content = (
    <div className="rounded-lg border-2 border-amber-300/60 bg-gradient-to-br from-amber-50/80 to-amber-100/40 dark:border-amber-700/60 dark:from-amber-950/40 dark:to-amber-900/20 p-3 text-xs shadow-sm transition-all duration-200 hover:border-amber-400/80 hover:shadow-md">
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-1.5">
          <Clock className="h-3 w-3 text-amber-700 dark:text-amber-400" />
          <span className="font-bold tabular-nums text-amber-900 dark:text-amber-100">
            {startTime} – {endTime}
          </span>
        </div>
        <Badge variant="outline" className="text-[10px] border-amber-400/60 bg-amber-100/50 text-amber-800 dark:bg-amber-900/30 dark:text-amber-200">
          Google
        </Badge>
      </div>
      <p className="line-clamp-2 font-semibold text-amber-900 dark:text-amber-100" title={e.summary}>
        {e.summary}
      </p>
      {e.description && (
        <p className="mt-1.5 line-clamp-2 text-[11px] text-amber-700/80 dark:text-amber-300/80" title={e.description}>
          {e.description}
        </p>
      )}
    </div>
  );
  if (e.htmlLink) {
    return (
      <a
        href={e.htmlLink}
        target="_blank"
        rel="noopener noreferrer"
        className="block group"
      >
        {content}
      </a>
    );
  }
  return content;
}

async function fetchCalendarStatus(): Promise<{ connected: boolean; connectedAt: string | null }> {
  const res = await fetch("/api/calendar/status", { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to fetch calendar status");
  return res.json();
}

async function fetchCalendarEvents(start: string, end: string): Promise<{ events: CalendarEventItem[]; error?: string }> {
  const res = await fetch(`/api/calendar/events?start=${start}&end=${end}`);
  if (!res.ok) throw new Error("Failed to fetch calendar events");
  const data = await res.json();
  return { events: data.events ?? [], error: data.error };
}

export default function RosterPage() {
  const [view, setView] = useState<"week" | "month">("week");
  const [anchor, setAnchor] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }));
  const [dutyTypeFilter, setDutyTypeFilter] = useState<string>("all");
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: calendarStatus, isLoading: calendarStatusLoading } = useQuery({
    queryKey: ["calendar-status"],
    queryFn: fetchCalendarStatus,
    refetchOnMount: "always",
  });

  const handledCalendarRef = useRef(false);
  useEffect(() => {
    const calendar = searchParams.get("calendar");
    if (!calendar || handledCalendarRef.current) return;
    handledCalendarRef.current = true;
    if (calendar === "connected") {
      queryClient.invalidateQueries({ queryKey: ["calendar-status"] });
      queryClient.invalidateQueries({ queryKey: ["calendar-events"] });
      window.history.replaceState({}, "", "/roster");
      toast({ title: "Google Calendar connected", description: "You can now sync roster duties and see calendar events here." });
    } else if (calendar === "error") {
      const msg = searchParams.get("message") ?? "";
      window.history.replaceState({}, "", "/roster");
      const descriptions: Record<string, string> = {
        no_refresh_token:
          "Google did not return a refresh token. Try \"Connect Google Calendar\" again and make sure to approve all permissions.",
        missing_state:
          "Connection state was lost. Please try \"Connect Google Calendar\" again without closing the window.",
        missing_returned_state: "Google did not return the state. Please try again.",
        missing_user: "Session was lost. Please sign in again and try connecting.",
        missing_code: "Google did not return an authorization code. Please try again.",
        user_not_found: "Your user account was not found. Please sign in again.",
      };
      const description =
        descriptions[msg] ??
        (msg.startsWith("missing_") ? "Something was missing from the connection. Please try again." : msg || "Something went wrong. Check that the redirect URI in Google Cloud Console is exactly: " + (typeof window !== "undefined" ? `${window.location.origin}/api/calendar/callback` : "NEXTAUTH_URL/api/calendar/callback"));
      toast({
        title: "Calendar connection failed",
        description,
        variant: "destructive",
      });
    }
  }, [searchParams, queryClient, toast]);

  const syncMutation = useMutation({
    mutationFn: async (params: { start: string; end: string }) => {
      const res = await fetch("/api/calendar/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error((err as { error?: { message?: string } })?.error?.message || "Sync failed");
      }
      return res.json();
    },
    onSuccess: (data: { created: number; updated: number; total: number }) => {
      toast({
        title: "Synced to Google Calendar",
        description: `${data.created} created, ${data.updated} updated (${data.total} total).`,
      });
      queryClient.invalidateQueries({ queryKey: ["calendar-status"] });
      queryClient.invalidateQueries({ queryKey: ["calendar-events"] });
    },
    onError: (err: Error) => {
      toast({
        title: "Sync failed",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  const disconnectMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/calendar/disconnect", { method: "POST" });
      if (!res.ok) throw new Error("Disconnect failed");
    },
    onSuccess: () => {
      toast({ title: "Google Calendar disconnected" });
      queryClient.invalidateQueries({ queryKey: ["calendar-status"] });
    },
    onError: () => {
      toast({ title: "Disconnect failed", variant: "destructive" });
    },
  });

  const { start, end } = useMemo(() => {
    if (view === "week") {
      const s = anchor;
      const e = addDays(s, 6);
      return { start: s, end: e };
    }
    const s = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
    const e = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0);
    return { start: s, end: e };
  }, [view, anchor]);

  const startStr = format(start, "yyyy-MM-dd");
  const endStr = format(end, "yyyy-MM-dd");

  const { data: duties = [], isLoading } = useQuery({
    queryKey: ["duties", startStr, endStr],
    queryFn: () => fetchDuties(startStr, endStr),
  });

  const { data: calendarEventsData, isLoading: calendarEventsLoading } = useQuery({
    queryKey: ["calendar-events", startStr, endStr],
    queryFn: () => fetchCalendarEvents(startStr, endStr),
    enabled: !!calendarStatus?.connected,
    retry: 1,
    retryDelay: 2000,
  });
  const calendarEvents = calendarEventsData?.events ?? [];
  const calendarEventsError = calendarEventsData?.error;

  const days = useMemo(() => {
    const d: Date[] = [];
    let cur = new Date(start);
    while (cur <= end) {
      d.push(new Date(cur));
      cur = addDays(cur, 1);
    }
    return d;
  }, [start, end]);

  // Filter duties by type
  const filteredDuties = useMemo(() => {
    if (dutyTypeFilter === "all") return duties;
    return duties.filter((d) => d.type === dutyTypeFilter);
  }, [duties, dutyTypeFilter]);

  // Get unique duty types for filter
  const availableDutyTypes = useMemo(() => {
    const types = new Set(duties.map((d) => d.type));
    return Array.from(types).sort();
  }, [duties]);

  const dutiesByDay = useMemo(() => {
    const map: Record<string, RosterDuty[]> = {};
    for (const d of filteredDuties) {
      const dayKey = format(parseISO(d.start), "yyyy-MM-dd");
      if (!map[dayKey]) map[dayKey] = [];
      map[dayKey].push(d);
    }
    for (const key of Object.keys(map)) {
      map[key]!.sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());
    }
    return map;
  }, [filteredDuties]);

  const calendarEventsByDay = useMemo(() => {
    const map: Record<string, CalendarEventItem[]> = {};
    for (const e of calendarEvents) {
      const dayKey = e.start.includes("T") ? format(parseISO(e.start), "yyyy-MM-dd") : e.start.slice(0, 10);
      if (!map[dayKey]) map[dayKey] = [];
      map[dayKey].push(e);
    }
    for (const key of Object.keys(map)) {
      map[key]!.sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());
    }
    return map;
  }, [calendarEvents]);

  const goToToday = () => {
    setAnchor(startOfWeek(new Date(), { weekStartsOn: 1 }));
    setView("week");
  };

  const totalDuties = duties.length;
  const assignedDuties = duties.filter((d) => d.assignedUserIds && d.assignedUserIds.length > 0).length;
  const unassignedDuties = totalDuties - assignedDuties;
  const flightDuties = duties.filter((d) => d.type === "flight").length;
  const showCalendarRow = calendarStatus?.connected;
  const isEmpty = !isLoading && totalDuties === 0 && !showCalendarRow;
  const cellMinWidth = view === "month" ? "min-w-[110px]" : "min-w-[160px]";

  // Format date range for display
  const dateRangeLabel = useMemo(() => {
    if (view === "week") {
      return `${format(start, "MMM d")} – ${format(end, "MMM d, yyyy")}`;
    }
    return format(anchor, "MMMM yyyy");
  }, [view, start, end, anchor]);

  // Check if day is weekend
  const isWeekend = (day: Date) => {
    const dayOfWeek = day.getDay();
    return dayOfWeek === 0 || dayOfWeek === 6;
  };

  return (
    <div className="space-y-6 opacity-0 animate-fade-in-up animate-fill-forwards">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <CalendarDays className="h-6 w-6 text-primary" />
            </div>
            Roster Calendar
          </h1>
          <p className="text-muted-foreground">
            View and manage crew duties in a weekly or monthly calendar view
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button variant="outline" size="lg" onClick={goToToday} className="gap-2">
            <Calendar className="h-4 w-4" />
            Today
          </Button>
          <div className="flex rounded-lg border-2 border-input p-1" role="group" aria-label="View mode">
            <Button
              variant={view === "week" ? "default" : "ghost"}
              size="sm"
              onClick={() => setView("week")}
              className="h-9 px-4"
            >
              Week
            </Button>
            <Button
              variant={view === "month" ? "default" : "ghost"}
              size="sm"
              onClick={() => setView("month")}
              className="h-9 px-4"
            >
              Month
            </Button>
          </div>
          <div className="flex items-center gap-1 rounded-lg border-2">
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9"
              onClick={() => setAnchor(addDays(anchor, view === "week" ? -7 : -30))}
              aria-label={view === "week" ? "Previous week" : "Previous month"}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9"
              onClick={() => setAnchor(addDays(anchor, view === "week" ? 7 : 30))}
              aria-label={view === "week" ? "Next week" : "Next month"}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          {/* Google Calendar */}
          <div className="flex items-center gap-2 border-l-2 pl-4 ml-2">
            {calendarStatusLoading ? (
              <Skeleton className="h-9 w-32 rounded-md" />
            ) : calendarStatus?.connected ? (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9 gap-2"
                  disabled={syncMutation.isPending || isEmpty}
                  onClick={() =>
                    syncMutation.mutate({
                      start: format(start, "yyyy-MM-dd"),
                      end: format(end, "yyyy-MM-dd"),
                    })
                  }
                  aria-label="Sync roster to Google Calendar"
                >
                  <CalendarCheck className="h-4 w-4" />
                  {syncMutation.isPending ? "Syncing…" : "Sync"}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-9 w-9 text-muted-foreground"
                  disabled={disconnectMutation.isPending}
                  onClick={() => disconnectMutation.mutate()}
                  aria-label="Disconnect Google Calendar"
                >
                  <Unlink className="h-4 w-4" />
                </Button>
              </>
            ) : (
              <Button variant="outline" size="sm" className="h-9 gap-2" asChild>
                <a href="/api/calendar/connect" aria-label="Connect Google Calendar">
                  <Link2 className="h-4 w-4" />
                  Connect Calendar
                </a>
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Period Info and Filters */}
      {!isLoading && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-background">
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/10">
                  <Calendar className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    {view === "week" ? "Week View" : "Month View"}
                  </p>
                  <p className="text-lg font-bold text-foreground mt-0.5">{dateRangeLabel}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          {totalDuties > 0 && availableDutyTypes.length > 0 && (
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-muted-foreground" />
              <Select value={dutyTypeFilter} onValueChange={setDutyTypeFilter}>
                <SelectTrigger className="w-[140px]">
                  <SelectValue placeholder="All types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  {availableDutyTypes.map((type) => (
                    <SelectItem key={type} value={type}>
                      <span className="capitalize">{type}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {dutyTypeFilter !== "all" && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-9 w-9"
                  onClick={() => setDutyTypeFilter("all")}
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Stats Cards */}
      {!isLoading && totalDuties > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-background">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Total Duties</p>
                  <p className="text-3xl font-bold mt-1">{totalDuties}</p>
                </div>
                <div className="p-3 rounded-full bg-primary/10">
                  <CalendarDays className="h-6 w-6 text-primary" />
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="border-blue-200 dark:border-blue-800 bg-gradient-to-br from-blue-50 to-background dark:from-blue-950/20 hover:shadow-lg transition-shadow">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Flight Duties</p>
                  <p className="text-3xl font-bold mt-1 text-blue-600 dark:text-blue-400">{flightDuties}</p>
                </div>
                <div className="p-3 rounded-full bg-blue-100 dark:bg-blue-900/30">
                  <Plane className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="border-green-200 dark:border-green-800 bg-gradient-to-br from-green-50 to-background dark:from-green-950/20 hover:shadow-lg transition-shadow">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Assigned</p>
                  <p className="text-3xl font-bold mt-1 text-green-600 dark:text-green-400">{assignedDuties}</p>
                  {totalDuties > 0 && (
                    <p className="text-xs text-muted-foreground mt-1">
                      {Math.round((assignedDuties / totalDuties) * 100)}%
                    </p>
                  )}
                </div>
                <div className="p-3 rounded-full bg-green-100 dark:bg-green-900/30">
                  <UserCheck className="h-6 w-6 text-green-600 dark:text-green-400" />
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="border-amber-200 dark:border-amber-800 bg-gradient-to-br from-amber-50 to-background dark:from-amber-950/20 hover:shadow-lg transition-shadow">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Unassigned</p>
                  <p className="text-3xl font-bold mt-1 text-amber-600 dark:text-amber-400">{unassignedDuties}</p>
                  {totalDuties > 0 && (
                    <p className="text-xs text-muted-foreground mt-1">
                      {Math.round((unassignedDuties / totalDuties) * 100)}%
                    </p>
                  )}
                </div>
                <div className="p-3 rounded-full bg-amber-100 dark:bg-amber-900/30">
                  <UserX className="h-6 w-6 text-amber-600 dark:text-amber-400" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <Card className="border-2 shadow-lg">
        <CardHeader className="pb-4 bg-gradient-to-r from-muted/30 to-background border-b-2">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex-1">
              <CardTitle className="text-xl flex items-center gap-2">
                <CalendarDays className="h-5 w-5 text-primary" />
                {view === "week"
                  ? `Week of ${format(start, "d MMM yyyy")}`
                  : format(anchor, "MMMM yyyy")}
              </CardTitle>
              <CardDescription className="mt-1.5 flex items-center gap-2">
                {!isLoading && totalDuties > 0 ? (
                  <>
                    <Info className="h-3.5 w-3.5" />
                    <span>
                      {dutyTypeFilter !== "all" ? (
                        <>
                          Showing <strong>{filteredDuties.length}</strong> of <strong>{totalDuties}</strong> duties
                          {" "}(filtered by {dutyTypeFilter})
                        </>
                      ) : (
                        <>
                          <strong>{totalDuties}</strong> {totalDuties === 1 ? "duty" : "duties"} scheduled
                        </>
                      )}
                    </span>
                  </>
                ) : (
                  "No duties scheduled in this period"
                )}
              </CardDescription>
            </div>
            {!isLoading && totalDuties > 0 && (
              <div className="flex items-center gap-2">
                <Link href="/duties/new">
                  <Button size="sm" className="gap-2">
                    <Plus className="h-4 w-4" />
                    New Duty
                  </Button>
                </Link>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b-2 bg-muted/50">
                    <th className="sticky left-0 z-10 min-w-[5rem] border-r-2 bg-muted/50 px-4 py-4 text-left text-sm font-semibold">
                      Date
                    </th>
                    {Array.from({ length: days.length }).map((_, i) => (
                      <th key={i} className={`px-4 py-4 text-left ${cellMinWidth}`}>
                        <Skeleton className="h-5 w-16" />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="sticky left-0 z-10 border-r-2 bg-card px-4 py-4 align-top text-sm font-semibold">
                      Duties
                    </td>
                    {Array.from({ length: days.length }).map((_, i) => (
                      <td key={i} className={`px-4 py-4 align-top ${cellMinWidth}`}>
                        <div className="space-y-2">
                          <Skeleton className="h-24 w-full rounded-xl" />
                          <Skeleton className="h-24 w-full rounded-xl" />
                        </div>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          ) : isEmpty ? (
            <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed bg-muted/30 py-16 px-4 m-6">
              <div className="p-4 rounded-full bg-muted mb-4">
                <CalendarDays className="h-12 w-12 text-muted-foreground" />
              </div>
              <h3 className="text-lg font-semibold mb-2">No duties in this period</h3>
              <p className="text-sm text-muted-foreground text-center max-w-md mb-6">
                {view === "week"
                  ? "There are no duties scheduled for this week. Try navigating to another week or switch to month view."
                  : "There are no duties scheduled for this month. Try navigating to another month or switch to week view."}
              </p>
              <Button variant="outline" size="lg" className="gap-2" onClick={goToToday}>
                <Calendar className="h-4 w-4" />
                Go to Current Week
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b-2 bg-muted/50">
                    <th className="sticky left-0 z-10 min-w-[5rem] border-r-2 bg-muted/50 px-4 py-4 text-left text-sm font-semibold">
                      Date
                    </th>
                    {days.map((day) => {
                      const isToday = isSameDay(day, new Date());
                      const isWeekendDay = isWeekend(day);
                      return (
                        <th
                          key={day.toISOString()}
                          className={cn(
                            "px-4 py-4 text-left text-sm font-semibold transition-colors",
                            cellMinWidth,
                            isToday && "bg-primary/10 text-primary relative",
                            isWeekendDay && !isToday && "bg-muted/30"
                          )}
                        >
                          <div className="flex flex-col gap-1">
                            <div className="flex items-center gap-2">
                              <span className={cn(
                                isWeekendDay && "text-muted-foreground",
                                isToday && "text-primary font-bold"
                              )}>
                                {format(day, "EEE")}
                              </span>
                              {isToday && (
                                <Badge className="ml-auto bg-primary text-primary-foreground text-[10px] px-1.5 py-0.5">
                                  Today
                                </Badge>
                              )}
                            </div>
                            <span className={cn(
                              "text-base font-bold",
                              isToday && "text-primary",
                              isWeekendDay && !isToday && "text-muted-foreground"
                            )}>
                              {format(day, "d")}
                            </span>
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b-2">
                    <td className="sticky left-0 z-10 border-r-2 bg-card px-4 py-4 align-top text-sm font-semibold">
                      <div className="flex items-center gap-2">
                        <div className="p-1.5 rounded-lg bg-primary/10">
                          <CalendarDays className="h-4 w-4 text-primary" />
                        </div>
                        <span>Duties</span>
                      </div>
                    </td>
                    {days.map((day) => {
                      const key = format(day, "yyyy-MM-dd");
                      const dayDuties = dutiesByDay[key] || [];
                      const isToday = isSameDay(day, new Date());
                      const isWeekendDay = isWeekend(day);
                      return (
                        <td
                          key={key}
                          className={cn(
                            "align-top px-4 py-4 transition-colors",
                            cellMinWidth,
                            isToday && "bg-primary/5 border-l-2 border-primary",
                            isWeekendDay && !isToday && "bg-muted/20"
                          )}
                        >
                          <div className="space-y-2 min-h-[80px]">
                            {dayDuties.map((d) => (
                              <DutyCard key={d._id} d={d} />
                            ))}
                            {dayDuties.length === 0 && (
                              <div className="flex items-center justify-center py-4">
                                <span className="text-xs text-muted-foreground/40">No duties</span>
                              </div>
                            )}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                  {showCalendarRow && (
                    <tr className="border-b">
                      <td className="sticky left-0 z-10 border-r-2 bg-card px-4 py-4 align-top text-sm font-semibold">
                        <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400">
                          <div className="p-1.5 rounded-lg bg-amber-100 dark:bg-amber-900/30">
                            <CalendarCheck className="h-4 w-4" />
                          </div>
                          <span>Google Calendar</span>
                        </div>
                        {calendarEventsError && !calendarEventsLoading && (
                          <p className="mt-2 text-xs font-normal text-destructive flex items-center gap-1">
                            <Info className="h-3 w-3" />
                            {calendarEventsError === "calendar_api_disabled"
                              ? "Enable Google Calendar API in Cloud Console"
                              : "Could not load — try reconnecting"}
                          </p>
                        )}
                      </td>
                      {days.map((day) => {
                        const key = format(day, "yyyy-MM-dd");
                        const dayEvents = calendarEventsByDay[key] || [];
                        const isToday = isSameDay(day, new Date());
                        const isWeekendDay = isWeekend(day);
                        return (
                          <td
                            key={key}
                            className={cn(
                              "align-top px-4 py-4 transition-colors",
                              cellMinWidth,
                              isToday && "bg-primary/5 border-l-2 border-primary",
                              isWeekendDay && !isToday && "bg-muted/20"
                            )}
                          >
                            <div className="space-y-2 min-h-[60px]">
                              {calendarEventsLoading ? (
                                <Skeleton className="h-20 w-full rounded-xl" />
                              ) : (
                                <>
                                  {dayEvents.map((e) => (
                                    <CalendarEventCard key={e.id} e={e} />
                                  ))}
                                  {dayEvents.length === 0 && !calendarEventsError && (
                                    <div className="flex items-center justify-center py-4">
                                      <span className="text-xs text-muted-foreground/40">No events</span>
                                    </div>
                                  )}
                                </>
                              )}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
