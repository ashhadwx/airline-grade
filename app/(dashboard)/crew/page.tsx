"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogTrigger,
  DialogDescription,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { UserAvatar } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import {
  Plus,
  Upload,
  Trash2,
  Pencil,
  Users,
  UserCheck,
  UserX,
  Shield,
  Mail,
  MapPin,
  Phone,
  FileText,
  AlertCircle,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { crewCreateSchema, type CrewCreateInput } from "@/lib/validations/crew";
import { ROLE_LABELS, ROLES } from "@/lib/constants";
import { cn } from "@/lib/utils";

async function fetchCrew() {
  const res = await fetch("/api/crew");
  if (!res.ok) throw new Error("Failed to fetch crew");
  return res.json();
}

async function fetchSettings() {
  const res = await fetch("/api/settings");
  if (!res.ok) throw new Error("Failed to fetch settings");
  return res.json() as Promise<{ settings?: { bases?: string[] } }>;
}

export default function CrewPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);

  const { data: crew = [], isLoading } = useQuery({
    queryKey: ["crew"],
    queryFn: fetchCrew,
  });

  const { data: settings } = useQuery({
    queryKey: ["settings"],
    queryFn: fetchSettings,
  });
  const bases = settings?.settings?.bases ?? [];

  const createMutation = useMutation({
    mutationFn: async (data: CrewCreateInput) => {
      const res = await fetch("/api/crew", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const j = await res.json();
        throw new Error(j?.error?.message || "Failed to create");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["crew"] });
      toast({ title: "Crew member created" });
      setOpen(false);
      reset();
    },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/crew/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["crew"] });
      toast({ title: "Crew member deleted" });
    },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const importMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      const res = await fetch("/api/crew/import", { method: "POST", body: formData });
      if (!res.ok) throw new Error("Import failed");
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["crew"] });
      toast({ title: "Import done", description: `Created: ${data.created}, Skipped: ${data.skipped?.length ?? 0}` });
      setImportOpen(false);
      setFile(null);
    },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const formConfig = {
    resolver: zodResolver(crewCreateSchema),
    defaultValues: { role: "crew" as const },
  };
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CrewCreateInput>(formConfig);

  // Calculate statistics
  const activeCount = crew.filter((u: { status: string }) => u.status === "active").length;
  const inactiveCount = crew.length - activeCount;
  const crewRoleCount = crew.filter((u: { role: string }) => u.role === ROLES.CREW).length;
  const managerRoleCount = crew.filter((u: { role: string }) => u.role === ROLES.MANAGER || u.role === ROLES.SCHEDULER || u.role === ROLES.ORG_ADMIN).length;

  const getRoleColor = (role: string): string => {
    const colors: Record<string, string> = {
      [ROLES.CREW]: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 border-blue-200 dark:border-blue-800",
      [ROLES.MANAGER]: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400 border-purple-200 dark:border-purple-800",
      [ROLES.SCHEDULER]: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 border-amber-200 dark:border-amber-800",
      [ROLES.ORG_ADMIN]: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 border-green-200 dark:border-green-800",
      [ROLES.SUPER_ADMIN]: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 border-red-200 dark:border-red-800",
    };
    return colors[role] || "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300 border-gray-200 dark:border-gray-700";
  };

  return (
    <div className="space-y-6 opacity-0 animate-fade-in-up animate-fill-forwards">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <Users className="h-6 w-6 text-primary" />
            </div>
            Crew Management
          </h1>
          <p className="text-muted-foreground">
            Manage crew members, roles, and assignments
          </p>
        </div>
        <div className="flex gap-2">
          <Dialog open={importOpen} onOpenChange={setImportOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" size="lg" className="gap-2">
                <Upload className="h-5 w-5" />
                Import CSV
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px]">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Upload className="h-5 w-5" />
                  Import Crew from CSV
                </DialogTitle>
                <DialogDescription>
                  Upload a CSV file to bulk import crew members
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="rounded-lg border-2 border-dashed p-6 text-center">
                  <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
                  <p className="text-sm font-medium mb-1">CSV Format Requirements</p>
                  <p className="text-xs text-muted-foreground">
                    Required columns: <strong>name</strong>, <strong>email</strong>
                    <br />
                    Optional: role, base, phone, employeeid
                  </p>
                </div>
                <div>
                  <Label htmlFor="csv-file" className="mb-2 block">Select CSV File</Label>
                  <Input
                    id="csv-file"
                    type="file"
                    accept=".csv"
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                    className="cursor-pointer"
                  />
                  {file && (
                    <p className="text-sm text-muted-foreground mt-2 flex items-center gap-1">
                      <FileText className="h-3.5 w-3.5" />
                      {file.name}
                    </p>
                  )}
                </div>
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setImportOpen(false);
                    setFile(null);
                  }}
                >
                  Cancel
                </Button>
                <Button
                  onClick={() => {
                    if (!file) return;
                    const fd = new FormData();
                    fd.append("file", file);
                    importMutation.mutate(fd);
                  }}
                  disabled={!file || importMutation.isPending}
                  className="gap-2"
                >
                  {importMutation.isPending ? (
                    <>Importing...</>
                  ) : (
                    <>
                      <Upload className="h-4 w-4" />
                      Import
                    </>
                  )}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="lg" className="gap-2">
                <Plus className="h-5 w-5" />
                Add Crew Member
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Plus className="h-5 w-5" />
                  Add New Crew Member
                </DialogTitle>
                <DialogDescription>
                  Create a new crew member account with role and base assignment
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleSubmit((d) => createMutation.mutate(d))} className="space-y-4 py-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="name" className="flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5" />
                      Name <span className="text-destructive">*</span>
                    </Label>
                    <Input id="name" {...register("name")} placeholder="John Doe" />
                    {errors.name && (
                      <p className="text-sm text-destructive flex items-center gap-1">
                        <AlertCircle className="h-3.5 w-3.5" />
                        {errors.name.message}
                      </p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email" className="flex items-center gap-1.5">
                      <Mail className="h-3.5 w-3.5" />
                      Email <span className="text-destructive">*</span>
                    </Label>
                    <Input id="email" type="email" {...register("email")} placeholder="john@example.com" />
                    {errors.email && (
                      <p className="text-sm text-destructive flex items-center gap-1">
                        <AlertCircle className="h-3.5 w-3.5" />
                        {errors.email.message}
                      </p>
                    )}
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">Password (Optional)</Label>
                  <Input
                    id="password"
                    type="password"
                    {...register("password")}
                    placeholder="Default: ChangeMe@123"
                  />
                  <p className="text-xs text-muted-foreground">
                    Leave blank to use default password. User should change it on first login.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="role" className="flex items-center gap-1.5">
                      <Shield className="h-3.5 w-3.5" />
                      Role <span className="text-destructive">*</span>
                    </Label>
                    <select
                      id="role"
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      {...register("role")}
                    >
                      <option value="crew">Crew</option>
                      <option value="manager">Manager</option>
                      <option value="scheduler">Scheduler</option>
                      <option value="org_admin">Org Admin</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="base" className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5" />
                      Base
                    </Label>
                    {bases.length > 0 ? (
                      <select
                        id="base"
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        {...register("base")}
                      >
                        <option value="">Select base</option>
                        {bases.map((b) => (
                          <option key={b} value={b}>
                            {b}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <Input id="base" {...register("base")} placeholder="e.g. DEL, COK" />
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="employeeId" className="flex items-center gap-1.5">
                      <FileText className="h-3.5 w-3.5" />
                      Employee ID
                    </Label>
                    <Input id="employeeId" {...register("employeeId")} placeholder="EMP001" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="phone" className="flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5" />
                      Phone
                    </Label>
                    <Input id="phone" {...register("phone")} placeholder="+1 234 567 8900" />
                  </div>
                </div>
                <DialogFooter className="gap-2">
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={createMutation.isPending} className="gap-2">
                    {createMutation.isPending ? (
                      <>Creating...</>
                    ) : (
                      <>
                        <Plus className="h-4 w-4" />
                        Create Member
                      </>
                    )}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Stats Cards */}
      {!isLoading && crew.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-background">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Total Crew</p>
                  <p className="text-3xl font-bold mt-1">{crew.length}</p>
                </div>
                <div className="p-3 rounded-full bg-primary/10">
                  <Users className="h-6 w-6 text-primary" />
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="border-green-200 dark:border-green-800 bg-gradient-to-br from-green-50 to-background dark:from-green-950/20">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Active</p>
                  <p className="text-3xl font-bold mt-1 text-green-600 dark:text-green-400">{activeCount}</p>
                </div>
                <div className="p-3 rounded-full bg-green-100 dark:bg-green-900/30">
                  <UserCheck className="h-6 w-6 text-green-600 dark:text-green-400" />
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="border-amber-200 dark:border-amber-800 bg-gradient-to-br from-amber-50 to-background dark:from-amber-950/20">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Inactive</p>
                  <p className="text-3xl font-bold mt-1 text-amber-600 dark:text-amber-400">{inactiveCount}</p>
                </div>
                <div className="p-3 rounded-full bg-amber-100 dark:bg-amber-900/30">
                  <UserX className="h-6 w-6 text-amber-600 dark:text-amber-400" />
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="border-purple-200 dark:border-purple-800 bg-gradient-to-br from-purple-50 to-background dark:from-purple-950/20">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Managers</p>
                  <p className="text-3xl font-bold mt-1 text-purple-600 dark:text-purple-400">{managerRoleCount}</p>
                </div>
                <div className="p-3 rounded-full bg-purple-100 dark:bg-purple-900/30">
                  <Shield className="h-6 w-6 text-purple-600 dark:text-purple-400" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Crew Table */}
      <Card className="border-2">
        <CardHeader className="pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <CardTitle className="text-xl flex items-center gap-2">
                <Users className="h-5 w-5" />
                Crew Members
              </CardTitle>
              <CardDescription className="mt-1">
                {crew.length > 0
                  ? `${crew.length} crew member${crew.length === 1 ? "" : "s"} in your organization`
                  : "No crew members yet"}
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full rounded-lg" />
              ))}
            </div>
          ) : crew.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed bg-muted/30 py-16 px-4 m-6">
              <div className="p-4 rounded-full bg-muted mb-4">
                <Users className="h-12 w-12 text-muted-foreground" />
              </div>
              <h3 className="text-lg font-semibold mb-2">No crew members yet</h3>
              <p className="text-sm text-muted-foreground text-center max-w-md mb-6">
                Start building your crew by adding members individually or importing from a CSV file.
              </p>
              <div className="flex gap-2">
                <Button asChild size="lg" className="gap-2">
                  <Link href="#" onClick={(e) => { e.preventDefault(); setOpen(true); }}>
                    <Plus className="h-4 w-4" />
                    Add First Member
                  </Link>
                </Button>
                <Button asChild variant="outline" size="lg" className="gap-2">
                  <Link href="#" onClick={(e) => { e.preventDefault(); setImportOpen(true); }}>
                    <Upload className="h-4 w-4" />
                    Import CSV
                  </Link>
                </Button>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead className="font-semibold">Member</TableHead>
                    <TableHead className="font-semibold">Contact</TableHead>
                    <TableHead className="font-semibold">Role</TableHead>
                    <TableHead className="font-semibold">Base</TableHead>
                    <TableHead className="font-semibold">Status</TableHead>
                    <TableHead className="font-semibold text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {crew.map((u: { _id: string; name: string; email: string; role: string; base?: string; status: string; image?: string; phone?: string; employeeId?: string }) => (
                    <TableRow key={u._id} className="hover:bg-muted/30 transition-colors">
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <UserAvatar src={u.image} name={u.name} size="sm" />
                          <div>
                            <div className="font-medium">{u.name}</div>
                            {u.employeeId && (
                              <div className="text-xs text-muted-foreground">ID: {u.employeeId}</div>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 text-sm">
                            <Mail className="h-3.5 w-3.5 text-muted-foreground" />
                            {u.email}
                          </div>
                          {u.phone && (
                            <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                              <Phone className="h-3.5 w-3.5" />
                              {u.phone}
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge
                          className={cn(
                            "px-2.5 py-1 font-semibold border",
                            getRoleColor(u.role)
                          )}
                        >
                          {ROLE_LABELS[u.role as keyof typeof ROLE_LABELS] ?? u.role}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {u.base ? (
                          <div className="flex items-center gap-1.5 text-sm">
                            <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
                            <span className="font-medium">{u.base}</span>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={u.status === "active" ? "default" : "secondary"}
                          className={cn(
                            u.status === "active"
                              ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 border-green-200 dark:border-green-800"
                              : ""
                          )}
                        >
                          {u.status === "active" ? (
                            <span className="flex items-center gap-1">
                              <UserCheck className="h-3 w-3" />
                              Active
                            </span>
                          ) : (
                            <span className="flex items-center gap-1">
                              <UserX className="h-3 w-3" />
                              {u.status}
                            </span>
                          )}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="ghost" size="icon" asChild className="h-8 w-8">
                            <Link href={`/users/${u._id}/edit`}>
                              <Pencil className="h-4 w-4" />
                            </Link>
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => deleteMutation.mutate(u._id)}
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
    </div>
  );
}
