"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useSession } from "next-auth/react";
import { Plus, ArrowLeftRight, Loader2 } from "lucide-react";
import { ROLES } from "@/lib/constants";
import type { SwapCreateInput } from "@/lib/validations/swap";
import { DashboardOrgSelector } from "@/components/dashboard/dashboard-org-selector";

// API types (populated responses)
interface DutyOption {
  _id: string;
  type: string;
  base: string;
  start: string;
  assignedUserIds?: { _id: string; name?: string }[];
}

interface CrewMember {
  _id: string;
  name: string;
}

interface SwapRow {
  _id: string;
  fromUserId?: { _id?: string; name: string };
  dutyId?: { _id?: string; type: string; start: string };
  toUserId?: { name: string } | null;
  status: string;
}

async function fetchSwaps(orgId?: string | null): Promise<SwapRow[]> {
  const url = orgId ? `/api/swaps?orgId=${encodeURIComponent(orgId)}` : "/api/swaps";
  const res = await fetch(url);
  if (!res.ok) throw new Error("Failed to fetch swaps");
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

/** Start of today (UTC date string) for filtering future duties in swap form. */
function getStartOfTodayISO(): string {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return d.toISOString().slice(0, 10);
}

/** Fetches only duties assigned to the given user (for swap form). Only future duties when startFrom is set. */
async function fetchMyDuties(userId: string, startFrom?: string): Promise<DutyOption[]> {
  const params = new URLSearchParams({ userId });
  if (startFrom) params.set("start", startFrom);
  const res = await fetch(`/api/duties?${params.toString()}`);
  if (!res.ok) throw new Error("Failed to fetch duties");
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

/** Fetches all duties in scope (for super admin / org admin). Only future duties when startFrom is set. */
async function fetchAllDuties(startFrom?: string): Promise<DutyOption[]> {
  const url = startFrom ? `/api/duties?start=${encodeURIComponent(startFrom)}` : "/api/duties";
  const res = await fetch(url);
  if (!res.ok) throw new Error("Failed to fetch duties");
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

async function fetchCrew(): Promise<CrewMember[]> {
  const res = await fetch("/api/crew");
  if (!res.ok) throw new Error("Failed to fetch crew");
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

/** Crew available to take a duty (no overlapping duty/rest in same period). */
async function fetchAvailableCrewForDuty(
  dutyId: string,
  excludeUserId: string | undefined,
  orgId?: string | null
): Promise<CrewMember[]> {
  const params = new URLSearchParams({ dutyId });
  if (excludeUserId) params.set("excludeUserId", excludeUserId);
  if (orgId) params.set("orgId", orgId);
  const res = await fetch(`/api/crew/available-for-duty?${params.toString()}`);
  if (!res.ok) throw new Error("Failed to fetch available crew");
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

const OPEN_REQUEST_VALUE = "__open__";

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

export default function SwapsPage() {
  const { data: session } = useSession();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<SwapCreateInput>({
    dutyId: "",
    fromUserId: undefined,
    toUserId: undefined,
    notes: undefined,
  });
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [reviewingAction, setReviewingAction] = useState<"approved" | "rejected" | null>(null);
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false);
  const [pendingReview, setPendingReview] = useState<{
    id: string;
    status: "approved" | "rejected";
    isOpenRequest?: boolean;
    fromUserId?: string;
    dutyId?: string;
  } | null>(null);
  const [reviewNotes, setReviewNotes] = useState("");
  const [assignToUserId, setAssignToUserId] = useState("");

  const isSuperAdmin = session?.user?.role === ROLES.SUPER_ADMIN;
  const scopeOrgId = isSuperAdmin ? searchParams.get("orgId") || session?.user?.orgId || undefined : undefined;

  const { data: swaps = [], isLoading } = useQuery({
    queryKey: ["swaps", scopeOrgId],
    queryFn: () => fetchSwaps(scopeOrgId),
  });

  const userId = session?.user?.id ?? null;
  const canCreateOnBehalf =
    session?.user?.role === ROLES.SUPER_ADMIN || session?.user?.role === ROLES.ORG_ADMIN;

  const startOfToday = getStartOfTodayISO();

  const { data: allDuties = [], isLoading: allDutiesLoading } = useQuery({
    queryKey: ["duties", "all", startOfToday],
    queryFn: () => fetchAllDuties(startOfToday),
    enabled: open && !!canCreateOnBehalf,
  });

  const { data: myDuties = [], isLoading: myDutiesLoading } = useQuery({
    queryKey: ["duties", "mine", userId, startOfToday],
    queryFn: () => fetchMyDuties(userId!, startOfToday),
    enabled: open && !!userId && !canCreateOnBehalf,
  });

  const dutiesForForm = canCreateOnBehalf ? allDuties : myDuties;
  const dutiesLoading = canCreateOnBehalf ? allDutiesLoading : myDutiesLoading;

  const canReview =
    session?.user?.role &&
    ([ROLES.SUPER_ADMIN, ROLES.ORG_ADMIN, ROLES.SCHEDULER, ROLES.MANAGER] as string[]).includes(session.user.role);

  const { data: crew = [] } = useQuery({
    queryKey: ["crew"],
    queryFn: fetchCrew,
    enabled: open || (reviewDialogOpen && !!canReview),
  });

  const isApproveOpenSwapEarly = pendingReview?.status === "approved" && pendingReview?.isOpenRequest;
  const { data: availableCrewForDuty = [], isLoading: availableCrewLoading } = useQuery({
    queryKey: ["crew", "available-for-duty", pendingReview?.dutyId, pendingReview?.fromUserId, scopeOrgId],
    queryFn: () =>
      fetchAvailableCrewForDuty(
        pendingReview!.dutyId!,
        pendingReview!.fromUserId,
        scopeOrgId ?? undefined
      ),
    enabled: !!reviewDialogOpen && !!isApproveOpenSwapEarly && !!pendingReview?.dutyId,
  });

  const requestSwapExcludeUserId = canCreateOnBehalf ? form.fromUserId : userId;
  const canFetchRequestSwapCrew = !!open && !!form.dutyId && (!canCreateOnBehalf || !!form.fromUserId);
  const { data: availableCrewForRequestDuty = [], isLoading: availableCrewForRequestLoading } = useQuery({
    queryKey: ["crew", "available-for-duty", "request", form.dutyId, requestSwapExcludeUserId, scopeOrgId],
    queryFn: () =>
      fetchAvailableCrewForDuty(
        form.dutyId!,
        requestSwapExcludeUserId ?? undefined,
        scopeOrgId ?? undefined
      ),
    enabled: canFetchRequestSwapCrew,
  });

  const createMutation = useMutation({
    mutationFn: async (payload: SwapCreateInput) => {
      const res = await fetch("/api/swaps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message ?? "Failed to create swap");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["swaps"] });
      toast({ title: "Swap request submitted" });
      setOpen(false);
      setForm({ dutyId: "", fromUserId: undefined, toUserId: undefined, notes: undefined });
    },
    onError: (e: Error) =>
      toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const reviewMutation = useMutation({
    mutationFn: async ({
      id,
      status,
      reviewNotes: notes,
      assignToUserId: assignTo,
    }: { id: string; status: "approved" | "rejected"; reviewNotes?: string; assignToUserId?: string }) => {
      const url = isSuperAdmin && scopeOrgId
        ? `/api/swaps/${id}?orgId=${encodeURIComponent(scopeOrgId)}`
        : `/api/swaps/${id}`;
      const res = await fetch(url, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          reviewNotes: notes || undefined,
          assignToUserId: assignTo || undefined,
        }),
      });
      if (!res.ok) throw new Error("Failed to review");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["swaps"] });
      toast({ title: "Swap reviewed" });
      setReviewingId(null);
      setReviewingAction(null);
      setReviewDialogOpen(false);
      setPendingReview(null);
      setReviewNotes("");
      setAssignToUserId("");
    },
    onError: (e: Error) => {
      toast({ title: "Error", description: e.message, variant: "destructive" });
      setReviewingId(null);
      setReviewingAction(null);
    },
  });

  const crewOptions = crew.filter((c) => c._id !== session?.user?.id);
  const swapWithOptions = form.dutyId ? availableCrewForRequestDuty : [];

  const isEmpty = !isLoading && swaps.length === 0;
  const selectedDuty = dutiesForForm.find((d) => d._id === form.dutyId);
  const assignedUsers = selectedDuty?.assignedUserIds ?? [];
  const isFormValid = canCreateOnBehalf
    ? !!form.dutyId && !!form.fromUserId
    : !!form.dutyId;

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) setForm({ dutyId: "", fromUserId: undefined, toUserId: undefined, notes: undefined });
  };

  const handleDutyChange = (value: string) => {
    setForm((p) => ({ ...p, dutyId: value, fromUserId: undefined, toUserId: undefined }));
  };

  const handleSubmit = () => {
    createMutation.mutate({
      dutyId: form.dutyId,
      fromUserId: form.fromUserId || undefined,
      toUserId: form.toUserId || undefined,
      notes: form.notes || undefined,
    });
  };

  const handleReviewClick = (
    id: string,
    status: "approved" | "rejected",
    isOpenRequest?: boolean,
    fromUserId?: string,
    dutyId?: string
  ) => {
    setPendingReview({ id, status, isOpenRequest, fromUserId, dutyId });
    setReviewNotes("");
    setAssignToUserId("");
    setReviewDialogOpen(true);
  };

  const handleReviewConfirm = () => {
    if (!pendingReview) return;
    if (pendingReview.status === "approved" && pendingReview.isOpenRequest && !assignToUserId) return;
    setReviewingId(pendingReview.id);
    setReviewingAction(pendingReview.status);
    reviewMutation.mutate({
      id: pendingReview.id,
      status: pendingReview.status,
      reviewNotes: reviewNotes.trim() || undefined,
      assignToUserId: pendingReview.isOpenRequest ? assignToUserId || undefined : undefined,
    });
  };

  const isApproveOpenSwap = pendingReview?.status === "approved" && pendingReview?.isOpenRequest;
  const assignToCrewOptions = isApproveOpenSwap ? availableCrewForDuty : crew.filter(
    (c) => c._id !== session?.user?.id && c._id !== pendingReview?.fromUserId
  );
  const canConfirmReview =
    pendingReview?.status !== "approved" ||
    !isApproveOpenSwap ||
    !!assignToUserId;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold">Swaps</h1>
            {isSuperAdmin && <DashboardOrgSelector />}
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Request and manage duty swaps
            {canReview && " — Approve or reject pending requests below."}
          </p>
        </div>
        <Dialog open={open} onOpenChange={handleOpenChange}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Request swap
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Request duty swap</DialogTitle>
              <DialogDescription>
                {canCreateOnBehalf
                  ? "Select a duty and the crew member to create a swap request for."
                  : "Select a duty you're assigned to and optionally who to swap with."}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="swap-duty">
                  {canCreateOnBehalf ? "Duty to swap" : "Your duty to swap"}
                </Label>
                {!canCreateOnBehalf && !userId ? (
                  <Skeleton className="h-10 w-full rounded-md" />
                ) : dutiesLoading ? (
                  <Skeleton className="h-10 w-full rounded-md" />
                ) : dutiesForForm.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-2 px-3 rounded-md border border-dashed bg-muted/30">
                    {canCreateOnBehalf
                      ? "No duties in this organization."
                      : "No duties assigned to you. You can only request a swap for a duty you're assigned to."}
                  </p>
                ) : (
                  <Select value={form.dutyId} onValueChange={handleDutyChange}>
                    <SelectTrigger id="swap-duty">
                      <SelectValue placeholder="Select duty..." />
                    </SelectTrigger>
                    <SelectContent>
                      {dutiesForForm.map((d) => (
                        <SelectItem key={d._id} value={d._id}>
                          {d.type} {d.base} – {format(new Date(d.start), "d MMM yyyy")}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
              {canCreateOnBehalf && form.dutyId && (
                <div className="space-y-2">
                  <Label htmlFor="swap-from">On behalf of</Label>
                  <Select
                    value={form.fromUserId ?? ""}
                    onValueChange={(value) => setForm((p) => ({ ...p, fromUserId: value }))}
                  >
                    <SelectTrigger id="swap-from">
                      <SelectValue placeholder="Select crew member..." />
                    </SelectTrigger>
                    <SelectContent>
                      {assignedUsers.map((u) => (
                        <SelectItem key={u._id} value={u._id}>
                          {u.name ?? u._id}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    The swap request will be created for this assigned crew member.
                  </p>
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="swap-with">Swap with (optional)</Label>
                {!form.dutyId ? (
                  <p className="text-sm text-muted-foreground py-2 px-3 rounded-md border border-dashed bg-muted/30">
                    Select a duty first to see crew available in that period.
                  </p>
                ) : canCreateOnBehalf && !form.fromUserId ? (
                  <p className="text-sm text-muted-foreground py-2 px-3 rounded-md border border-dashed bg-muted/30">
                    Select &quot;On behalf of&quot; first to see crew available in that period.
                  </p>
                ) : availableCrewForRequestLoading ? (
                  <Skeleton className="h-10 w-full rounded-md" />
                ) : (
                  <Select
                    value={form.toUserId ?? OPEN_REQUEST_VALUE}
                    onValueChange={(value) =>
                      setForm((p) => ({
                        ...p,
                        toUserId: value === OPEN_REQUEST_VALUE ? undefined : value,
                      }))
                    }
                  >
                    <SelectTrigger id="swap-with">
                      <SelectValue placeholder="Open request (anyone can accept)" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={OPEN_REQUEST_VALUE}>Open request</SelectItem>
                      {swapWithOptions.map((c) => (
                        <SelectItem key={c._id} value={c._id}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                <p className="text-xs text-muted-foreground">
                  {form.dutyId
                    ? "Only crew with no duty or rest in the same period are listed. Leave as Open request to let anyone available accept."
                    : "Leave as &quot;Open request&quot; to let anyone with a matching duty accept."}
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="swap-notes">Notes</Label>
                <Input
                  id="swap-notes"
                  value={form.notes ?? ""}
                  onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value || undefined }))}
                  placeholder="Optional notes for the request"
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                onClick={handleSubmit}
                disabled={!isFormValid || createMutation.isPending}
              >
                {createMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Submitting...
                  </>
                ) : (
                  "Submit request"
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Dialog
        open={reviewDialogOpen}
        onOpenChange={(open) => {
          setReviewDialogOpen(open);
          if (!open) {
            setPendingReview(null);
            setReviewNotes("");
            setAssignToUserId("");
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {pendingReview?.status === "approved" ? "Approve swap request?" : "Reject swap request?"}
            </DialogTitle>
            <DialogDescription>
              {pendingReview?.status === "approved"
                ? isApproveOpenSwap
                  ? "This is an open request. Choose a crew member to assign the duty to."
                  : "The duty assignment will be updated and both crew members will be notified."
                : "The requester will be notified. No roster changes will be made."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {isApproveOpenSwap && (
              <div className="space-y-2">
                <Label htmlFor="review-assign-to">Assign duty to</Label>
                {availableCrewLoading ? (
                  <Skeleton className="h-10 w-full rounded-md" />
                ) : assignToCrewOptions.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-2 px-3 rounded-md border border-dashed bg-muted/30">
                    No crew available in this period. Everyone has a duty or rest overlapping this slot.
                  </p>
                ) : (
                  <Select value={assignToUserId} onValueChange={setAssignToUserId}>
                    <SelectTrigger id="review-assign-to">
                      <SelectValue placeholder="Select crew member..." />
                    </SelectTrigger>
                    <SelectContent>
                      {assignToCrewOptions.map((c) => (
                        <SelectItem key={c._id} value={c._id}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                <p className="text-xs text-muted-foreground">
                  Only crew with no duty or rest in the same period are listed.
                </p>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="review-notes">Review notes (optional)</Label>
              <Input
                id="review-notes"
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder="e.g. Reason for decision..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReviewDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={reviewMutation.isPending || !canConfirmReview}
              onClick={handleReviewConfirm}
              variant={pendingReview?.status === "rejected" ? "destructive" : "default"}
            >
              {reviewMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : pendingReview?.status === "approved" ? (
                "Approve"
              ) : (
                "Reject"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
              <ArrowLeftRight className="h-12 w-12 text-muted-foreground/60 mb-4" />
              <p className="text-sm font-medium text-foreground">No swap requests</p>
              <p className="text-xs text-muted-foreground mt-1 text-center max-w-sm">
                You haven&apos;t requested any duty swaps yet. Request a swap above to
                change your assigned duty.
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
                  {swaps.map((s) => (
                    <TableRow key={s._id}>
                      <TableCell className="font-medium">
                        {s.fromUserId?.name ?? "—"}
                      </TableCell>
                      <TableCell>
                        {s.dutyId?.type}{" "}
                        {s.dutyId?.start &&
                          format(new Date(s.dutyId.start), "d MMM yyyy")}
                      </TableCell>
                      <TableCell>{s.toUserId?.name ?? "Open"}</TableCell>
                      <TableCell>
                        <Badge variant={getStatusVariant(s.status)}>
                          {s.status}
                        </Badge>
                      </TableCell>
                      {canReview && (
                        <TableCell className="text-right">
                          {s.status === "pending" ? (
                            <div className="flex justify-end gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={reviewingId !== null}
                                onClick={() =>
                                  handleReviewClick(
                                    s._id,
                                    "approved",
                                    !s.toUserId,
                                    s.fromUserId?._id ?? undefined,
                                    s.dutyId?._id ?? undefined
                                  )
                                }
                              >
                                {reviewingId === s._id && reviewingAction === "approved" ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  "Approve"
                                )}
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-destructive hover:text-destructive"
                                disabled={reviewingId !== null}
                                onClick={() => handleReviewClick(s._id, "rejected")}
                              >
                                {reviewingId === s._id && reviewingAction === "rejected" ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  "Reject"
                                )}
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
