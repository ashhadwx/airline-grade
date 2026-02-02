"use client";

import { useParams } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { format, differenceInMinutes } from "date-fns";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { UserAvatar } from "@/components/ui/avatar";
import { useState } from "react";
import {
  ArrowLeft,
  Calendar,
  Clock,
  Plane,
  MapPin,
  Users,
  UserPlus,
  UserMinus,
  AlertCircle,
} from "lucide-react";

const DUTY_TYPE_STYLES: Record<string, string> = {
  flight: "bg-primary/15 text-primary border-primary/30",
  standby: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30",
  off: "bg-muted text-muted-foreground border-border",
  rest: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30",
  training: "bg-violet-500/15 text-violet-700 dark:text-violet-400 border-violet-500/30",
};

function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

async function fetchDuty(id: string) {
  const res = await fetch(`/api/duties/${id}`);
  if (!res.ok) throw new Error("Failed to fetch duty");
  return res.json();
}

async function fetchCrew() {
  const res = await fetch("/api/crew");
  if (!res.ok) throw new Error("Failed to fetch crew");
  return res.json();
}

export default function DutyDetailPage() {
  const params = useParams();
  const id = params.id as string;
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [assignOpen, setAssignOpen] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [overrideReason, setOverrideReason] = useState("");

  const { data: duty, isLoading } = useQuery({
    queryKey: ["duty", id],
    queryFn: () => fetchDuty(id),
    enabled: !!id,
  });
  const { data: crew = [] } = useQuery({
    queryKey: ["crew"],
    queryFn: fetchCrew,
    enabled: assignOpen,
  });

  const assignMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/duties/${id}/assign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: selectedUserId, overrideReason: overrideReason || undefined }),
      });
      if (!res.ok) {
        const data = await res.json();
        const errorMsg = data?.error?.details?.errors?.join("\n") || data?.error?.message || "Failed to assign";
        const error = new Error(errorMsg);
        (error as any).details = data?.error?.details;
        throw error;
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["duty", id] });
      toast({ title: "Crew assigned" });
      setAssignOpen(false);
      setSelectedUserId("");
      setOverrideReason("");
    },
    onError: (e: Error & { details?: { errors?: string[]; warnings?: string[] } }) => {
      const errors = e.details?.errors || [];
      const warnings = e.details?.warnings || [];
      const hasMultiple = errors.length > 1 || warnings.length > 0;
      
      toast({
        title: "Assignment validation failed",
        description: hasMultiple
          ? `${errors.length} error(s) found. ${errors.slice(0, 2).join(" ")}${errors.length > 2 ? ` and ${errors.length - 2} more...` : ""}`
          : e.message,
        variant: "destructive",
      });
      
      // Show detailed errors in console for debugging
      if (errors.length > 0) {
        console.error("Assignment errors:", errors);
      }
      if (warnings.length > 0) {
        console.warn("Assignment warnings:", warnings);
      }
    },
  });

  const unassignMutation = useMutation({
    mutationFn: async (userId: string) => {
      const res = await fetch(`/api/duties/${id}/unassign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      if (!res.ok) throw new Error("Failed to unassign");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["duty", id] });
      toast({ title: "Crew unassigned" });
    },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  if (!id) return null;
  if (isLoading || !duty) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-48 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  const meta = duty.metadata || {};
  const assigned = duty.assignedUserIds || [];
  const startDate = new Date(duty.start);
  const endDate = new Date(duty.end);
  const durationMins = differenceInMinutes(endDate, startDate);
  const durationStr = formatDuration(durationMins);
  const typeStyle = DUTY_TYPE_STYLES[duty.type] ?? "bg-muted text-muted-foreground border-border";
  const isFlight = duty.type === "flight" && (meta.origin || meta.destination);
  const availableCrew = crew.filter(
    (c: { _id: string }) => !assigned.some((a: { _id: string }) => a._id === c._id)
  );

  return (
    <div className="space-y-6">
      {/* Back + breadcrumb */}
      <div className="flex items-center gap-2 opacity-0 animate-fade-in-up animate-fill-forwards">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/duties" className="gap-1.5">
            <ArrowLeft className="h-4 w-4" />
            Duties
          </Link>
        </Button>
        <span className="text-muted-foreground">/</span>
        <span className="text-sm font-medium truncate">
          {meta.flightNo || duty.type} · {duty.base}
        </span>
      </div>

      {/* Header card: type, flight no, base, duration */}
      <Card className="overflow-hidden border-2 opacity-0 animate-fade-in-up animate-fill-forwards" style={{ animationDelay: "50ms" }}>
        <div className={`h-1 w-full ${duty.type === "flight" ? "bg-primary" : duty.type === "standby" ? "bg-amber-500" : "bg-muted-foreground/30"}`} />
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-center gap-3">
            <Badge variant="outline" className={`capitalize font-medium ${typeStyle}`}>
              {duty.type}
            </Badge>
            {meta.flightNo && (
              <span className="font-mono text-lg font-semibold tracking-tight">{meta.flightNo}</span>
            )}
            <span className="text-muted-foreground flex items-center gap-1.5">
              <MapPin className="h-4 w-4" />
              {duty.base}
            </span>
            <span className="text-sm text-muted-foreground ml-auto flex items-center gap-1.5">
              <Clock className="h-4 w-4" />
              {durationStr}
            </span>
          </div>
        </CardHeader>
      </Card>

      {/* Override reason alert */}
      {duty.overrideReason && (
        <div
          className="flex items-start gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 opacity-0 animate-fade-in-up animate-fill-forwards"
          style={{ animationDelay: "100ms" }}
        >
          <AlertCircle className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
          <div>
            <p className="font-medium text-amber-900 dark:text-amber-100">Override reason</p>
            <p className="text-sm text-amber-800/90 dark:text-amber-200/90 mt-0.5">{duty.overrideReason}</p>
          </div>
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2 opacity-0 animate-fade-in-up animate-fill-forwards" style={{ animationDelay: "150ms" }}>
        {/* Timeline */}
        <Card className="border shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Calendar className="h-4 w-4 text-primary" />
              Schedule
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between rounded-lg bg-muted/50 px-4 py-3">
              <span className="text-sm text-muted-foreground">Start</span>
              <span className="font-medium tabular-nums">{format(startDate, "d MMM yyyy · HH:mm")}</span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-muted/50 px-4 py-3">
              <span className="text-sm text-muted-foreground">End</span>
              <span className="font-medium tabular-nums">{format(endDate, "d MMM yyyy · HH:mm")}</span>
            </div>
          </CardContent>
        </Card>

        {/* Flight route (only for flight duties with route) */}
        {isFlight ? (
          <Card className="border shadow-sm overflow-hidden">
            <div className="h-1 w-full bg-primary/50" />
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <Plane className="h-4 w-4 text-primary" />
                Route
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-4">
                <div className="flex-1 rounded-lg border bg-card px-4 py-3 text-center">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider">Origin</p>
                  <p className="font-semibold text-lg mt-0.5">{meta.origin || "—"}</p>
                </div>
                <div className="shrink-0 flex flex-col items-center text-muted-foreground">
                  <Plane className="h-5 w-5 rotate-90" />
                  <span className="text-xs mt-1">to</span>
                </div>
                <div className="flex-1 rounded-lg border bg-card px-4 py-3 text-center">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider">Destination</p>
                  <p className="font-semibold text-lg mt-0.5">{meta.destination || "—"}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card className="border shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <MapPin className="h-4 w-4 text-primary" />
                Base
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xl font-semibold">{duty.base}</p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Assigned crew */}
      <Card className="border shadow-sm opacity-0 animate-fade-in-up animate-fill-forwards" style={{ animationDelay: "200ms" }}>
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" />
                Assigned crew
              </CardTitle>
              <CardDescription>
                {assigned.length === 0
                  ? "No one assigned yet. Assign crew to this duty."
                  : `${assigned.length} member${assigned.length === 1 ? "" : "s"} assigned`}
              </CardDescription>
            </div>
            <Dialog open={assignOpen} onOpenChange={setAssignOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm" className="gap-1.5">
                  <UserPlus className="h-4 w-4" />
                  Assign crew
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>Assign crew to duty</DialogTitle>
                  <CardDescription>Select a crew member to assign to this duty.</CardDescription>
                </DialogHeader>
                <div className="space-y-4 pt-2">
                  <div className="space-y-2">
                    <Label>Crew member</Label>
                    <Select value={selectedUserId} onValueChange={setSelectedUserId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select crew member..." />
                      </SelectTrigger>
                      <SelectContent>
                        {availableCrew.length === 0 ? (
                          <SelectItem value="__none__" disabled>
                            No available crew (all assigned)
                          </SelectItem>
                        ) : (
                          availableCrew.map((c: { _id: string; name: string; email: string; base?: string }) => (
                            <SelectItem key={c._id} value={c._id}>
                              {c.name} · {c.email}
                              {c.base ? ` · ${c.base}` : ""}
                            </SelectItem>
                          ))
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Override reason (optional)</Label>
                    <Input
                      value={overrideReason}
                      onChange={(e) => setOverrideReason(e.target.value)}
                      placeholder="If overriding rest or duty limits"
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button
                    variant="outline"
                    onClick={() => setAssignOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={() => assignMutation.mutate()}
                    disabled={!selectedUserId || selectedUserId === "__none__" || assignMutation.isPending}
                  >
                    {assignMutation.isPending ? "Assigning…" : "Assign"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          {assigned.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-12 px-4 text-center">
              <Users className="h-12 w-12 text-muted-foreground/50 mb-3" />
              <p className="text-sm text-muted-foreground">No crew assigned</p>
              <p className="text-xs text-muted-foreground mt-0.5">Assign crew using the button above</p>
              <Button variant="outline" size="sm" className="mt-4 gap-1.5" onClick={() => setAssignOpen(true)}>
                <UserPlus className="h-4 w-4" />
                Assign crew
              </Button>
            </div>
          ) : (
            <ul className="space-y-2">
              {assigned.map((u: { _id: string; name: string; email: string; base?: string; image?: string }) => (
                <li
                  key={u._id}
                  className="flex items-center justify-between gap-4 rounded-lg border bg-card px-4 py-3 transition-colors hover:bg-muted/50"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <UserAvatar src={u.image} name={u.name} size="sm" />
                    <div className="min-w-0">
                      <p className="font-medium truncate">{u.name}</p>
                      <p className="text-sm text-muted-foreground truncate">{u.email}</p>
                      {u.base && (
                        <p className="text-xs text-muted-foreground mt-0.5">Base: {u.base}</p>
                      )}
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="shrink-0 text-destructive hover:text-destructive hover:bg-destructive/10"
                    onClick={() => unassignMutation.mutate(u._id)}
                    disabled={unassignMutation.isPending}
                  >
                    <UserMinus className="h-4 w-4 mr-1" />
                    Unassign
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
