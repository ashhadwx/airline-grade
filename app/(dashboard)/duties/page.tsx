"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { format, isPast, isToday, isTomorrow } from "date-fns";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Plus,
  ClipboardList,
  Plane,
  Clock,
  MapPin,
  Users,
  UserX,
  Calendar,
  ArrowRight,
  CalendarDays,
} from "lucide-react";
import { cn } from "@/lib/utils";

async function fetchDuties() {
  const res = await fetch("/api/duties");
  if (!res.ok) throw new Error("Failed to fetch duties");
  return res.json();
}

interface Duty {
  _id: string;
  type: string;
  base: string;
  start: string;
  end: string;
  metadata?: {
    flightNo?: string;
    origin?: string;
    destination?: string;
  };
  assignedUserIds?: { name: string; email?: string }[];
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

function getDateLabel(date: Date): string {
  if (isToday(date)) return "Today";
  if (isTomorrow(date)) return "Tomorrow";
  return format(date, "EEE, d MMM");
}

function getTimeStatus(start: Date, end: Date): { label: string; variant: "default" | "secondary" | "destructive" | "outline" } {
  const now = new Date();
  if (isPast(end)) {
    return { label: "Completed", variant: "secondary" };
  }
  if (isPast(start) && !isPast(end)) {
    return { label: "In Progress", variant: "default" };
  }
  if (isToday(start)) {
    return { label: "Today", variant: "default" };
  }
  return { label: "Upcoming", variant: "outline" };
}

export default function DutiesPage() {
  const { data: duties = [], isLoading } = useQuery({
    queryKey: ["duties-list"],
    queryFn: fetchDuties,
  });

  const isEmpty = !isLoading && duties.length === 0;
  const displayDuties = duties.slice(0, 50);
  const assignedCount = duties.filter((d: Duty) => d.assignedUserIds && d.assignedUserIds.length > 0).length;
  const unassignedCount = duties.length - assignedCount;

  return (
    <div className="space-y-6 opacity-0 animate-fade-in-up animate-fill-forwards">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <ClipboardList className="h-6 w-6 text-primary" />
            </div>
            Duties
          </h1>
          <p className="text-muted-foreground">
            Create and manage crew duties, assignments, and schedules
          </p>
        </div>
        <Button asChild size="lg" className="gap-2" aria-label="Create new duty">
          <Link href="/duties/new">
            <Plus className="h-5 w-5" />
            New Duty
          </Link>
        </Button>
      </div>

      {/* Stats Cards */}
      {!isLoading && !isEmpty && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-background">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Total Duties</p>
                  <p className="text-3xl font-bold mt-1">{duties.length}</p>
                </div>
                <div className="p-3 rounded-full bg-primary/10">
                  <CalendarDays className="h-6 w-6 text-primary" />
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="border-green-200 dark:border-green-800 bg-gradient-to-br from-green-50 to-background dark:from-green-950/20">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Assigned</p>
                  <p className="text-3xl font-bold mt-1 text-green-600 dark:text-green-400">{assignedCount}</p>
                </div>
                <div className="p-3 rounded-full bg-green-100 dark:bg-green-900/30">
                  <Users className="h-6 w-6 text-green-600 dark:text-green-400" />
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="border-amber-200 dark:border-amber-800 bg-gradient-to-br from-amber-50 to-background dark:from-amber-950/20">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Unassigned</p>
                  <p className="text-3xl font-bold mt-1 text-amber-600 dark:text-amber-400">{unassignedCount}</p>
                </div>
                <div className="p-3 rounded-full bg-amber-100 dark:bg-amber-900/30">
                  <UserX className="h-6 w-6 text-amber-600 dark:text-amber-400" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Duties List */}
      <Card className="border-2">
        <CardHeader className="pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <CardTitle className="text-xl flex items-center gap-2">
                <ClipboardList className="h-5 w-5" />
                All Duties
              </CardTitle>
              <CardDescription className="mt-1">
                {duties.length > 0
                  ? `Showing ${displayDuties.length} of ${duties.length} duties`
                  : "No duties created yet"}
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-24 w-full rounded-xl" />
              ))}
            </div>
          ) : isEmpty ? (
            <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed bg-muted/30 py-16 px-4">
              <div className="p-4 rounded-full bg-muted mb-4">
                <ClipboardList className="h-12 w-12 text-muted-foreground" />
              </div>
              <h3 className="text-lg font-semibold mb-2">No duties yet</h3>
              <p className="text-sm text-muted-foreground text-center max-w-md mb-6">
                Get started by creating your first duty. You can assign crew members and manage schedules from the duty detail page.
              </p>
              <Button asChild size="lg" className="gap-2">
                <Link href="/duties/new">
                  <Plus className="h-4 w-4" />
                  Create First Duty
                </Link>
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {displayDuties.map((d: Duty) => {
                const startDate = new Date(d.start);
                const endDate = new Date(d.end);
                const isAssigned = d.assignedUserIds && d.assignedUserIds.length > 0;
                const timeStatus = getTimeStatus(startDate, endDate);
                const isPastDuty = isPast(endDate);

                return (
                  <Link key={d._id} href={`/duties/${d._id}`}>
                    <div
                      className={cn(
                        "group relative overflow-hidden rounded-xl border-2 bg-card p-5 transition-all duration-200",
                        "hover:border-primary/50 hover:shadow-lg hover:shadow-primary/5",
                        "hover:-translate-y-0.5",
                        isPastDuty && "opacity-75"
                      )}
                    >
                      <div className="flex flex-col lg:flex-row lg:items-center gap-4">
                        {/* Left Section - Type, Base, Flight Info */}
                        <div className="flex-1 space-y-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge
                              className={cn(
                                "px-3 py-1 font-semibold capitalize border",
                                getDutyTypeColor(d.type)
                              )}
                            >
                              {d.type}
                            </Badge>
                            <Badge variant={timeStatus.variant} className="gap-1">
                              {timeStatus.label}
                            </Badge>
                            {d.base && (
                              <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                                <MapPin className="h-3.5 w-3.5" />
                                <span className="font-medium">{d.base}</span>
                              </div>
                            )}
                          </div>

                          {/* Flight Details */}
                          {d.metadata?.flightNo && (
                            <div className="flex flex-wrap items-center gap-3">
                              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-primary/10 border border-primary/20">
                                <Plane className="h-4 w-4 text-primary" />
                                <span className="font-mono font-semibold text-sm">{d.metadata.flightNo}</span>
                              </div>
                              {d.metadata.origin && d.metadata.destination && (
                                <div className="flex items-center gap-2 text-sm">
                                  <span className="font-semibold">{d.metadata.origin}</span>
                                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                                  <span className="font-semibold">{d.metadata.destination}</span>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Date and Time */}
                          <div className="flex flex-wrap items-center gap-4 text-sm">
                            <div className="flex items-center gap-2 text-muted-foreground">
                              <Calendar className="h-4 w-4" />
                              <span className="font-medium">{getDateLabel(startDate)}</span>
                            </div>
                            <div className="flex items-center gap-2 text-muted-foreground">
                              <Clock className="h-4 w-4" />
                              <span className="tabular-nums font-medium">
                                {format(startDate, "HH:mm")} – {format(endDate, "HH:mm")}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Right Section - Assignment Status */}
                        <div className="flex items-center gap-4 lg:border-l lg:pl-4">
                          <div className="flex flex-col items-end gap-2 min-w-[140px]">
                            {isAssigned ? (
                              <div className="flex flex-col items-end gap-1">
                                <div className="flex items-center gap-1.5 text-green-600 dark:text-green-400">
                                  <Users className="h-4 w-4" />
                                  <span className="text-xs font-medium">Assigned</span>
                                </div>
                                <div className="text-sm font-semibold text-right max-w-[200px]">
                                  {d.assignedUserIds!.slice(0, 2).map((u) => u.name).join(", ")}
                                  {d.assignedUserIds!.length > 2 && ` +${d.assignedUserIds!.length - 2}`}
                                </div>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
                                <UserX className="h-4 w-4" />
                                <span className="text-sm font-medium">Unassigned</span>
                              </div>
                            )}
                          </div>
                          <ArrowRight className="h-5 w-5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                        </div>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}

          {!isLoading && duties.length > 50 && (
            <div className="mt-6 pt-4 border-t">
              <p className="text-sm text-muted-foreground text-center">
                Showing first 50 duties. Use the{" "}
                <Link href="/roster" className="text-primary hover:underline font-medium">
                  roster view
                </Link>{" "}
                for a full calendar.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
