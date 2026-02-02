"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useSession } from "next-auth/react";
import { Plus, RefreshCw } from "lucide-react";
import { ROLES } from "@/lib/constants";

async function fetchSwaps() {
  const res = await fetch("/api/swaps");
  if (!res.ok) throw new Error("Failed to fetch swaps");
  return res.json();
}

async function fetchDuties() {
  const res = await fetch("/api/duties");
  if (!res.ok) throw new Error("Failed to fetch duties");
  return res.json();
}

export default function SwapsPage() {
  const { data: session } = useSession();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [dutyId, setDutyId] = useState("");
  const [toUserId, setToUserId] = useState("");
  const [notes, setNotes] = useState("");

  const { data: swaps = [], isLoading } = useQuery({
    queryKey: ["swaps"],
    queryFn: fetchSwaps,
  });
  const { data: duties = [] } = useQuery({
    queryKey: ["duties-list"],
    queryFn: fetchDuties,
    enabled: open,
  });
  const { data: crew = [] } = useQuery({
    queryKey: ["crew"],
    queryFn: async () => {
      const res = await fetch("/api/crew");
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    enabled: open,
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/swaps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dutyId, toUserId: toUserId || undefined, notes }),
      });
      if (!res.ok) throw new Error("Failed to create swap");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["swaps"] });
      toast({ title: "Swap request submitted" });
      setOpen(false);
      setDutyId("");
      setToUserId("");
      setNotes("");
    },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const reviewMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "approved" | "rejected" }) => {
      const res = await fetch(`/api/swaps/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error("Failed to review");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["swaps"] });
      toast({ title: "Swap reviewed" });
    },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const canReview = session?.user?.role && [ROLES.ORG_ADMIN, ROLES.SCHEDULER, ROLES.MANAGER].includes(session.user.role);
  const myDuties = duties.filter((d: { assignedUserIds?: { _id: string }[] }) =>
    d.assignedUserIds?.some((u: { _id: string }) => u._id === session?.user?.id)
  );

  const isEmpty = !isLoading && swaps.length === 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Swaps</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Request and manage duty swaps</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button><Plus className="mr-2 h-4 w-4" />Request swap</Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Request duty swap</DialogTitle>
              <DialogDescription>Select a duty you&apos;re assigned to and optionally who to swap with.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Your duty to swap</Label>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm mt-1"
                  value={dutyId}
                  onChange={(e) => setDutyId(e.target.value)}
                >
                  <option value="">Select duty...</option>
                  {myDuties.map((d: { _id: string; type: string; start: string; base: string }) => (
                    <option key={d._id} value={d._id}>
                      {d.type} {d.base} – {format(new Date(d.start), "d MMM")}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label>Swap with (optional – leave empty for open request)</Label>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm mt-1"
                  value={toUserId}
                  onChange={(e) => setToUserId(e.target.value)}
                >
                  <option value="">Open request</option>
                  {crew.filter((c: { _id: string }) => c._id !== session?.user?.id).map((c: { _id: string; name: string }) => (
                    <option key={c._id} value={c._id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <Label>Notes</Label>
                <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional notes" />
              </div>
            </div>
            <DialogFooter>
              <Button onClick={() => createMutation.mutate()} disabled={!dutyId || createMutation.isPending}>
                Submit request
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Swap requests</CardTitle>
          <CardDescription>Your swap requests and their status.</CardDescription>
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
              <RefreshCw className="h-12 w-12 text-muted-foreground/60 mb-4" />
              <p className="text-sm font-medium text-foreground">No swap requests</p>
              <p className="text-xs text-muted-foreground mt-1 text-center max-w-sm">
                You haven&apos;t requested any duty swaps yet. Request a swap above to change your assigned duty.
              </p>
              <Button variant="outline" size="sm" className="mt-4" onClick={() => setOpen(true)}>
                Request swap
              </Button>
            </div>
          ) : (
            <div className="rounded-lg border overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>From</TableHead>
                    <TableHead>Duty</TableHead>
                    <TableHead>To</TableHead>
                    <TableHead>Status</TableHead>
                    {canReview && <TableHead className="text-right">Actions</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {swaps.map((s: { _id: string; fromUserId: { name: string }; dutyId: { type: string; start: string }; toUserId?: { name: string }; status: string }) => (
                    <TableRow key={s._id}>
                      <TableCell className="font-medium">{s.fromUserId?.name ?? "—"}</TableCell>
                      <TableCell>{s.dutyId?.type} {s.dutyId?.start && format(new Date(s.dutyId.start), "d MMM")}</TableCell>
                      <TableCell>{s.toUserId?.name ?? "Open"}</TableCell>
                      <TableCell>
                        <Badge variant={s.status === "approved" ? "success" : s.status === "rejected" ? "destructive" : "warning"}>
                          {s.status}
                        </Badge>
                      </TableCell>
                      {canReview && (
                        <TableCell className="text-right">
                          {s.status === "pending" ? (
                            <div className="flex justify-end gap-2">
                              <Button size="sm" variant="outline" onClick={() => reviewMutation.mutate({ id: s._id, status: "approved" })}>Approve</Button>
                              <Button size="sm" variant="outline" className="text-destructive hover:text-destructive" onClick={() => reviewMutation.mutate({ id: s._id, status: "rejected" })}>Reject</Button>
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
