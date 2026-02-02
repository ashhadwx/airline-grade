"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import {
  Plus,
  Pencil,
  Trash2,
  Building2,
  Search,
  X,
  Globe,
  Calendar,
  AlertTriangle,
  Hash,
} from "lucide-react";

type OrgRow = {
  _id: string;
  name: string;
  code: string;
  timezone?: string;
  createdAt?: string;
};

async function fetchOrganizations() {
  const res = await fetch("/api/organizations");
  if (!res.ok) throw new Error("Failed to fetch organizations");
  return res.json() as Promise<OrgRow[]>;
}

async function deleteOrganization(id: string) {
  const res = await fetch(`/api/organizations/${id}`, { method: "DELETE" });
  if (!res.ok) {
    const j = await res.json();
    throw new Error(j?.error?.message ?? "Failed to delete");
  }
}

export default function OrganizationsPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [orgToDelete, setOrgToDelete] = useState<OrgRow | null>(null);

  const { data: orgs, isLoading } = useQuery({
    queryKey: ["organizations"],
    queryFn: fetchOrganizations,
  });

  const deleteMutation = useMutation({
    mutationFn: deleteOrganization,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["organizations"] });
      toast({ title: "Organization deleted", description: "The organization has been successfully removed." });
      setDeleteDialogOpen(false);
      setOrgToDelete(null);
    },
    onError: (e: Error) =>
      toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const handleDeleteClick = (org: OrgRow) => {
    setOrgToDelete(org);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = () => {
    if (orgToDelete) {
      deleteMutation.mutate(orgToDelete._id);
    }
  };

  // Filter organizations
  const filteredOrgs = (orgs ?? []).filter((org) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      org.name.toLowerCase().includes(query) ||
      org.code.toLowerCase().includes(query) ||
      org.timezone?.toLowerCase().includes(query)
    );
  });

  const totalOrgs = orgs?.length ?? 0;

  return (
    <div className="space-y-6 opacity-0 animate-fade-in-up animate-fill-forwards">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <Building2 className="h-6 w-6 text-primary" />
            </div>
            Organizations
          </h1>
          <p className="text-muted-foreground">
            Manage organizations and their settings. All users and data are scoped to their organization.
          </p>
        </div>
        <Button asChild size="lg" className="gap-2">
          <Link href="/organizations/new">
            <Plus className="h-5 w-5" />
            New Organization
          </Link>
        </Button>
      </div>

      {/* Stats Card */}
      {!isLoading && totalOrgs > 0 && (
        <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-background">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Organizations</p>
                <p className="text-3xl font-bold mt-1">{totalOrgs}</p>
              </div>
              <div className="p-3 rounded-full bg-primary/10">
                <Building2 className="h-6 w-6 text-primary" />
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Organizations Table */}
      <Card className="border-2">
        <CardHeader className="pb-4">
          <div className="flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <CardTitle className="text-xl flex items-center gap-2">
                  <Building2 className="h-5 w-5" />
                  All Organizations
                </CardTitle>
                <CardDescription className="mt-1">
                  {totalOrgs > 0
                    ? `${totalOrgs} organization${totalOrgs === 1 ? "" : "s"} in the system`
                    : "No organizations created yet"}
                </CardDescription>
              </div>
            </div>

            {/* Search */}
            {totalOrgs > 0 && (
              <div className="relative pt-2 border-t">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by name, code, or timezone..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
                {searchQuery && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="absolute right-1 top-1/2 transform -translate-y-1/2 h-7 w-7"
                    onClick={() => setSearchQuery("")}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full rounded-lg" />
              ))}
            </div>
          ) : totalOrgs === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed bg-muted/30 py-16 px-4 m-6">
              <div className="p-4 rounded-full bg-muted mb-4">
                <Building2 className="h-12 w-12 text-muted-foreground" />
              </div>
              <h3 className="text-lg font-semibold mb-2">No organizations yet</h3>
              <p className="text-sm text-muted-foreground text-center max-w-md mb-6">
                Get started by creating your first organization. All users, duties, and data will be scoped to their organization.
              </p>
              <Button asChild size="lg" className="gap-2">
                <Link href="/organizations/new">
                  <Plus className="h-4 w-4" />
                  Create First Organization
                </Link>
              </Button>
            </div>
          ) : filteredOrgs.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed bg-muted/30 py-16 px-4 m-6">
              <div className="p-4 rounded-full bg-muted mb-4">
                <Search className="h-12 w-12 text-muted-foreground" />
              </div>
              <h3 className="text-lg font-semibold mb-2">No matching organizations</h3>
              <p className="text-sm text-muted-foreground text-center max-w-md mb-6">
                No organizations match your search. Try adjusting your search criteria.
              </p>
              <Button
                variant="outline"
                size="lg"
                className="gap-2"
                onClick={() => setSearchQuery("")}
              >
                <X className="h-4 w-4" />
                Clear Search
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <div className="px-6 py-3 bg-muted/30 border-b">
                <p className="text-sm text-muted-foreground">
                  Showing <strong className="text-foreground">{filteredOrgs.length}</strong> of{" "}
                  <strong className="text-foreground">{totalOrgs}</strong> organizations
                  {searchQuery && " (filtered)"}
                </p>
              </div>
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead className="font-semibold">Organization</TableHead>
                    <TableHead className="font-semibold">Code</TableHead>
                    <TableHead className="font-semibold">Timezone</TableHead>
                    <TableHead className="font-semibold">Created</TableHead>
                    <TableHead className="font-semibold text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredOrgs.map((org) => (
                    <TableRow key={org._id} className="hover:bg-muted/30 transition-colors">
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="p-2 rounded-lg bg-primary/10">
                            <Building2 className="h-4 w-4 text-primary" />
                          </div>
                          <div>
                            <div className="font-semibold">{org.name}</div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="font-mono font-semibold">
                          <Hash className="h-3 w-3 mr-1" />
                          {org.code}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {org.timezone ? (
                          <div className="flex items-center gap-1.5 text-sm">
                            <Globe className="h-3.5 w-3.5 text-muted-foreground" />
                            <span className="font-medium">{org.timezone}</span>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {org.createdAt ? (
                          <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                            <Calendar className="h-3.5 w-3.5" />
                            <span>{format(new Date(org.createdAt), "MMM d, yyyy")}</span>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="ghost" size="icon" asChild className="h-8 w-8">
                            <Link href={`/organizations/${org._id}/edit`}>
                              <Pencil className="h-4 w-4" />
                            </Link>
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDeleteClick(org)}
                            disabled={deleteMutation.isPending}
                            className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-destructive" />
              Delete Organization
            </DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>{orgToDelete?.name}</strong> ({orgToDelete?.code})? This action
              cannot be undone and will permanently remove the organization and all associated data from the system.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setDeleteDialogOpen(false);
                setOrgToDelete(null);
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleDeleteConfirm}
              disabled={deleteMutation.isPending}
              variant="destructive"
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete Organization"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
