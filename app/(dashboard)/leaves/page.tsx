"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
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
import { Plus, Leaf, CalendarOff } from "lucide-react";
import { ROLES } from "@/lib/constants";

async function fetchLeaves() {
  const res = await fetch("/api/leaves");
  if (!res.ok) throw new Error("Failed to fetch leaves");
  return res.json();
}

export default function LeavesPage() {
  const { data: session } = useSession();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [reviewId, setReviewId] = useState<string | null>(null);
  const [reviewStatus, setReviewStatus] = useState<"approved" | "rejected">("approved");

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
      setReviewId(null);
    },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const { register, handleSubmit, reset, formState: { errors } } = useForm<LeaveCreateInput>({
    resolver: zodResolver(leaveCreateSchema),
    defaultValues: { type: "casual" },
  });

  const canReview = session?.user?.role && [ROLES.ORG_ADMIN, ROLES.SCHEDULER, ROLES.MANAGER].includes(session.user.role);

  const isEmpty = !isLoading && leaves.length === 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Leaves</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Request and manage leave</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button><Plus className="mr-2 h-4 w-4" />Request leave</Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Request leave</DialogTitle>
              <DialogDescription>Submit a new leave request for approval.</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit((d) => createMutation.mutate(d))} className="space-y-4">
              <div>
                <Label>Type</Label>
                <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" {...register("type")}>
                  <option value="sick">Sick</option>
                  <option value="casual">Casual</option>
                  <option value="vacation">Vacation</option>
                  <option value="emergency">Emergency</option>
                </select>
              </div>
              <div>
                <Label>Start date</Label>
                <Input type="date" {...register("start")} className="mt-1" />
                {errors.start && <p className="text-sm text-destructive mt-1">{errors.start.message as string}</p>}
              </div>
              <div>
                <Label>End date</Label>
                <Input type="date" {...register("end")} className="mt-1" />
                {errors.end && <p className="text-sm text-destructive mt-1">{errors.end.message as string}</p>}
              </div>
              <div>
                <Label>Reason (optional)</Label>
                <Input {...register("reason")} placeholder="e.g. family event" className="mt-1" />
              </div>
              <DialogFooter>
                <Button type="submit" disabled={createMutation.isPending}>Submit request</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Leave requests</CardTitle>
          <CardDescription>Your leave requests and their status.</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full rounded-md" />
              <Skeleton className="h-10 w-full rounded-md" />
              <Skeleton className="h-10 w-full rounded-md" />
              <Skeleton className="h-10 w-full rounded-md" />
              <Skeleton className="h-10 w-full rounded-md" />
            </div>
          ) : isEmpty ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16 px-4">
              <Leaf className="h-12 w-12 text-muted-foreground/60 mb-4" />
              <p className="text-sm font-medium text-foreground">No leave requests</p>
              <p className="text-xs text-muted-foreground mt-1 text-center max-w-sm">
                You haven&apos;t submitted any leave requests yet. Request leave above when you need time off.
              </p>
              <Button variant="outline" size="sm" className="mt-4" onClick={() => setOpen(true)}>
                Request leave
              </Button>
            </div>
          ) : (
            <div className="rounded-lg border overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Requester</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Start</TableHead>
                    <TableHead>End</TableHead>
                    <TableHead>Status</TableHead>
                    {canReview && <TableHead className="text-right">Actions</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {leaves.map((l: { _id: string; userId: { name: string }; type: string; start: string; end: string; status: string }) => (
                    <TableRow key={l._id}>
                      <TableCell className="font-medium">{l.userId?.name ?? "—"}</TableCell>
                      <TableCell className="capitalize">{l.type}</TableCell>
                      <TableCell>{format(new Date(l.start), "d MMM yyyy")}</TableCell>
                      <TableCell>{format(new Date(l.end), "d MMM yyyy")}</TableCell>
                      <TableCell>
                        <Badge variant={l.status === "approved" ? "success" : l.status === "rejected" ? "destructive" : "warning"}>
                          {l.status}
                        </Badge>
                      </TableCell>
                      {canReview && (
                        <TableCell className="text-right">
                          {l.status === "pending" ? (
                            <div className="flex justify-end gap-2">
                              <Button size="sm" variant="outline" onClick={() => { setReviewId(l._id); setReviewStatus("approved"); reviewMutation.mutate({ id: l._id, data: { status: "approved" } }); }}>
                                Approve
                              </Button>
                              <Button size="sm" variant="outline" className="text-destructive hover:text-destructive" onClick={() => { setReviewId(l._id); setReviewStatus("rejected"); reviewMutation.mutate({ id: l._id, data: { status: "rejected" } }); }}>
                                Reject
                              </Button>
                            </div>
                          ) : (
                            "—"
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
    </div>
  );
}
