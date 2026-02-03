"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { leaveCreateSchema, type LeaveCreateInput } from "@/lib/validations/leave";
import { leaveReviewSchema, type LeaveReviewInput } from "@/lib/validations/leave";
import { format } from "date-fns";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useSession } from "next-auth/react";
import { Plus, Leaf, ChevronLeft, Check, X, Loader2 } from "lucide-react";
import { ROLES } from "@/lib/constants";

interface LeaveRow {
  _id: string;
  userId?: { name: string };
  type: string;
  start: string;
  end: string;
  status: string;
  reason?: string;
}

async function fetchLeaves(): Promise<LeaveRow[]> {
  const res = await fetch("/api/leaves");
  if (!res.ok) throw new Error("Failed to fetch leaves");
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

const LEAVE_TYPES = [
  { value: "sick", label: "Sick" },
  { value: "casual", label: "Casual" },
  { value: "vacation", label: "Vacation" },
  { value: "emergency", label: "Emergency" },
] as const;

function getStatusVariant(status: string): "success" | "destructive" | "warning" | "secondary" {
  switch (status) {
    case "approved":
      return "success";
    case "rejected":
      return "destructive";
    case "pending":
      return "warning";
    default:
      return "secondary";
  }
}

export default function LeavesPage() {
  const { data: session } = useSession();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false);
  const [pendingReview, setPendingReview] = useState<{ id: string; status: "approved" | "rejected"; requesterName?: string } | null>(null);
  const [reviewNotes, setReviewNotes] = useState("");

  const { data: leaves = [], isLoading } = useQuery({
    queryKey: ["leaves"],
    queryFn: fetchLeaves,
  });

  const createMutation = useMutation({
    mutationFn: async (data: LeaveCreateInput) => {
      const res = await fetch("/api/leaves", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...data,
          start: new Date(data.start).toISOString(),
          end: new Date(data.end).toISOString(),
        }),
      });
      if (!res.ok) throw new Error("Failed to create");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leaves"] });
      toast({ title: "Leave request submitted" });
      setOpen(false);
      reset();
    },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const reviewMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: LeaveReviewInput }) => {
      const res = await fetch(`/api/leaves/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to review");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leaves"] });
      toast({ title: "Leave reviewed" });
      setReviewDialogOpen(false);
      setPendingReview(null);
      setReviewNotes("");
    },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const { register, handleSubmit, reset, control, formState: { errors } } = useForm<LeaveCreateInput>({
    resolver: zodResolver(leaveCreateSchema),
    defaultValues: { type: "casual" },
  });

  const reviewerRoles = [ROLES.SUPER_ADMIN, ROLES.ORG_ADMIN, ROLES.SCHEDULER, ROLES.MANAGER] as const;
  const canReview = session?.user?.role && reviewerRoles.includes(session.user.role as (typeof reviewerRoles)[number]);

  const isEmpty = !isLoading && leaves.length === 0;

  const handleReviewClick = (id: string, status: "approved" | "rejected", requesterName?: string) => {
    setPendingReview({ id, status, requesterName });
    setReviewNotes("");
    setReviewDialogOpen(true);
  };

  const handleReviewConfirm = () => {
    if (!pendingReview) return;
    const parsed = leaveReviewSchema.safeParse({ status: pendingReview.status, reviewNotes: reviewNotes.trim() || undefined });
    if (!parsed.success) return;
    reviewMutation.mutate({ id: pendingReview.id, data: parsed.data });
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="space-y-1">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ChevronLeft className="h-4 w-4" />
          Dashboard
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Leaves</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              Request and manage leave. {canReview && "Approve or reject pending requests below."}
            </p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Request leave
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md sm:rounded-xl">
              <DialogHeader>
                <DialogTitle>Request leave</DialogTitle>
                <DialogDescription>
                  Submit a new leave request. It will be reviewed by your manager or scheduler.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleSubmit((d) => createMutation.mutate(d))} className="space-y-4">
                <div className="space-y-2">
                  <Label>Type</Label>
                  <Controller
                    control={control}
                    name="type"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select type" />
                        </SelectTrigger>
                        <SelectContent>
                          {LEAVE_TYPES.map((t) => (
                            <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Start date</Label>
                    <Input type="date" {...register("start")} aria-invalid={!!errors.start} />
                    {errors.start && <p className="text-sm text-destructive" role="alert">{errors.start.message as string}</p>}
                  </div>
                  <div className="space-y-2">
                    <Label>End date</Label>
                    <Input type="date" {...register("end")} aria-invalid={!!errors.end} />
                    {errors.end && <p className="text-sm text-destructive" role="alert">{errors.end.message as string}</p>}
                  </div>
                </div>
                <div className="space-y-2">
                  <Label className="font-normal">Reason <span className="text-muted-foreground">(optional)</span></Label>
                  <Input {...register("reason")} placeholder="e.g. family event" />
                </div>
                <DialogFooter className="gap-2 sm:gap-0">
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={createMutation.isPending}>
                    {createMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                    Submit request
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <Card className="overflow-hidden shadow-sm">
        <CardHeader>
          <CardTitle>Leave requests</CardTitle>
          <CardDescription>Your leave requests and their status.</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-12 w-full rounded-lg" />
              ))}
            </div>
          ) : isEmpty ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border/80 py-16 px-4 bg-muted/20">
              <div className="rounded-full bg-muted/80 p-4 mb-4">
                <Leaf className="h-10 w-10 text-muted-foreground" strokeWidth={1.5} />
              </div>
              <p className="text-sm font-medium text-foreground">No leave requests</p>
              <p className="text-xs text-muted-foreground mt-1 text-center max-w-sm">
                You haven&apos;t submitted any leave requests yet. Request leave above when you need time off.
              </p>
              <Button variant="outline" size="sm" className="mt-4" onClick={() => setOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Request leave
              </Button>
            </div>
          ) : (
            <div className="rounded-lg border border-border/80 overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Requester</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Start</TableHead>
                    <TableHead>End</TableHead>
                    <TableHead>Status</TableHead>
                    {canReview && <TableHead className="text-right">Actions</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {leaves.map((l) => (
                    <TableRow key={l._id}>
                      <TableCell className="font-medium">{l.userId?.name ?? "—"}</TableCell>
                      <TableCell className="capitalize">{l.type}</TableCell>
                      <TableCell>{format(new Date(l.start), "d MMM yyyy")}</TableCell>
                      <TableCell>{format(new Date(l.end), "d MMM yyyy")}</TableCell>
                      <TableCell>
                        <Badge variant={getStatusVariant(l.status)}>
                          {l.status}
                        </Badge>
                      </TableCell>
                      {canReview && (
                        <TableCell className="text-right">
                          {l.status === "pending" ? (
                            <div className="flex justify-end gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={reviewMutation.isPending}
                                onClick={() => handleReviewClick(l._id, "approved", l.userId?.name)}
                                className="text-green-600 hover:text-green-700 hover:bg-green-50 dark:hover:bg-green-950/30"
                              >
                                <Check className="h-3.5 w-3.5 mr-1" />
                                Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={reviewMutation.isPending}
                                onClick={() => handleReviewClick(l._id, "rejected", l.userId?.name)}
                                className="text-destructive hover:bg-destructive/10"
                              >
                                <X className="h-3.5 w-3.5 mr-1" />
                                Reject
                              </Button>
                            </div>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Review confirmation dialog */}
      <Dialog open={reviewDialogOpen} onOpenChange={setReviewDialogOpen}>
        <DialogContent className="sm:rounded-xl">
          <DialogHeader>
            <DialogTitle>
              {pendingReview?.status === "approved" ? "Approve leave request" : "Reject leave request"}
            </DialogTitle>
            <DialogDescription>
              {pendingReview?.status === "approved"
                ? `Approve leave request${pendingReview?.requesterName ? ` from ${pendingReview.requesterName}` : ""}? You can add a note below.`
                : `Reject leave request${pendingReview?.requesterName ? ` from ${pendingReview.requesterName}` : ""}? You can add a note below.`}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="review-notes">Review note (optional)</Label>
            <Input
              id="review-notes"
              value={reviewNotes}
              onChange={(e) => setReviewNotes(e.target.value)}
              placeholder="e.g. Reason for decision..."
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-0 mt-6">
            <Button variant="outline" onClick={() => setReviewDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              variant={pendingReview?.status === "rejected" ? "destructive" : "default"}
              onClick={handleReviewConfirm}
              disabled={reviewMutation.isPending}
            >
              {reviewMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              {pendingReview?.status === "approved" ? "Approve" : "Reject"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
