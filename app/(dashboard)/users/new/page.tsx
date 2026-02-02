"use client";

import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { ImageUploadField } from "@/components/ui/image-upload-field";
import { ArrowLeft, Loader2, UserPlus } from "lucide-react";
import { crewCreateSchema, type CrewCreateInput } from "@/lib/validations/crew";
import { ROLES, ROLE_LABELS } from "@/lib/constants";
import { getAllowedRolesForCreation } from "@/lib/rbac";
import type { Role } from "@/lib/constants";

/** Sentinel for "no base" – Radix Select does not allow empty string as SelectItem value. */
const BASE_NONE_VALUE = "__none__";

type FormData = CrewCreateInput & {
  orgId?: string;
  certificationsInput?: string;
};

async function fetchOrganizations() {
  const res = await fetch("/api/organizations");
  if (!res.ok) throw new Error("Failed to fetch organizations");
  return res.json() as Promise<{ _id: string; name: string; code: string }[]>;
}

async function fetchSettings() {
  const res = await fetch("/api/settings");
  if (!res.ok) throw new Error("Failed to fetch settings");
  return res.json() as Promise<{ settings?: { bases?: string[] } }>;
}

export default function NewUserPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const { toast } = useToast();
  const role = (session?.user?.role as Role) ?? "crew";
  const allowedRoles = getAllowedRolesForCreation(role);
  const isSuperAdmin = session?.user?.role === ROLES.SUPER_ADMIN;

  const orgsQuery = useQuery({
    queryKey: ["organizations"],
    queryFn: fetchOrganizations,
    enabled: isSuperAdmin,
  });

  const { data: settings } = useQuery({
    queryKey: ["settings"],
    queryFn: fetchSettings,
  });
  const bases = settings?.settings?.bases ?? [];
  const orgs = orgsQuery.data ?? [];

  const defaultRole = (allowedRoles[0] ?? "crew") as CrewCreateInput["role"];
  const {
    register,
    handleSubmit,
    control,
    getValues,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(crewCreateSchema),
    defaultValues: {
      role: defaultRole,
      orgId: "",
      base: "",
      image: "",
      certificationsInput: "",
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: FormData) => {
      const orgId = data.orgId?.trim() || undefined;
      if (isSuperAdmin && !orgId) {
        throw new Error("Please select an organization.");
      }
      const url =
        isSuperAdmin && orgId
          ? `/api/crew?orgId=${encodeURIComponent(orgId)}`
          : "/api/crew";
      const certifications = data.certificationsInput
        ? data.certificationsInput
            .split(/[,;]/)
            .map((s) => s.trim())
            .filter(Boolean)
        : undefined;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: data.name.trim(),
          email: data.email.trim().toLowerCase(),
          password: data.password || undefined,
          phone: data.phone?.trim() || undefined,
          role: data.role,
          base:
            data.base?.trim() && data.base !== BASE_NONE_VALUE
              ? data.base.trim()
              : undefined,
          image: data.image?.trim() || undefined,
          employeeId: data.employeeId?.trim() || undefined,
          seniority:
            data.seniority !== undefined && !Number.isNaN(Number(data.seniority))
              ? Number(data.seniority)
              : undefined,
          certifications,
        }),
      });
      if (!res.ok) {
        const j = await res.json();
        throw new Error(j?.error?.message || "Failed to create user");
      }
      return res.json();
    },
    onSuccess: (data: { _id: string }) => {
      toast({ title: "User created", description: "Redirecting to edit page." });
      router.push(`/users/${data._id}/edit`);
    },
    onError: (e: Error) =>
      toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const orgsLoading = isSuperAdmin && orgsQuery.isLoading;
  const canSubmit = !orgsLoading && (!isSuperAdmin || !!getValues("orgId")?.trim());

  if (allowedRoles.length === 0) {
    return (
      <div className="space-y-4 max-w-xl">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/users" className="gap-2">
            <ArrowLeft className="h-4 w-4" />
            Back to Users
          </Link>
        </Button>
        <Card>
          <CardContent className="pt-6">
            <p className="text-muted-foreground">You do not have permission to create users.</p>
            <Button variant="outline" className="mt-4" asChild>
              <Link href="/users">Back to Users</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-xl">
      <Button variant="ghost" size="sm" asChild>
        <Link href="/users" className="gap-2">
          <ArrowLeft className="h-4 w-4" />
          Back to Users
        </Link>
      </Button>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserPlus className="h-5 w-5" />
            Create user
          </CardTitle>
          <CardDescription>
            Add an Org Admin, Manager, or Crew member. Required fields are marked with an asterisk (*).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleSubmit((data: FormData) => {
              if (isSuperAdmin && !data.orgId?.trim()) {
                toast({
                  title: "Organization required",
                  description: "Please select an organization.",
                  variant: "destructive",
                });
                return;
              }
              createMutation.mutate(data);
            })}
            className="space-y-6"
          >
            {isSuperAdmin && (
              <div className="space-y-2">
                <Label htmlFor="orgId">
                  Organization <span className="text-destructive">*</span>
                </Label>
                <Controller
                  name="orgId"
                  control={control}
                  rules={{ required: isSuperAdmin ? "Select an organization" : false }}
                  render={({ field }) => (
                    <Select
                      value={field.value || ""}
                      onValueChange={field.onChange}
                      disabled={orgsLoading}
                    >
                      <SelectTrigger id="orgId">
                        <SelectValue placeholder={orgsLoading ? "Loading…" : "Select organization"} />
                      </SelectTrigger>
                      <SelectContent>
                        {orgs.map((org) => (
                          <SelectItem key={org._id} value={org._id}>
                            {org.name} ({org.code})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                {errors.orgId && (
                  <p className="text-sm text-destructive">{errors.orgId.message}</p>
                )}
              </div>
            )}

            <div className="space-y-4">
              <h3 className="text-sm font-medium text-muted-foreground border-b pb-1">Account</h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="name">
                    Name <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="name"
                    {...register("name")}
                    placeholder="Full name"
                    autoComplete="name"
                  />
                  {errors.name && (
                    <p className="text-sm text-destructive">{errors.name.message}</p>
                  )}
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="email">
                    Email <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    {...register("email")}
                    placeholder="email@example.com"
                    autoComplete="email"
                  />
                  {errors.email && (
                    <p className="text-sm text-destructive">{errors.email.message}</p>
                  )}
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="password">Password (optional)</Label>
                  <Input
                    id="password"
                    type="password"
                    {...register("password")}
                    placeholder="Min 8 characters; default: ChangeMe@123"
                    autoComplete="new-password"
                  />
                  {errors.password && (
                    <p className="text-sm text-destructive">{errors.password.message}</p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    Leave blank to use default password. If provided, must be at least 8 characters.
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="role">Role</Label>
                  <Controller
                    name="role"
                    control={control}
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger id="role">
                          <SelectValue placeholder="Select role" />
                        </SelectTrigger>
                        <SelectContent>
                          {allowedRoles.map((r) => (
                            <SelectItem key={r} value={r}>
                              {ROLE_LABELS[r]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-sm font-medium text-muted-foreground border-b pb-1">Work details</h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <ImageUploadField
                    label="Profile image (optional)"
                    value={watch("image") ?? ""}
                    onChange={(url) => setValue("image", url)}
                    avatarName={watch("name")}
                    size="md"
                    showUrlInput
                    error={errors.image?.message}
                    onUploadError={(err: Error) => toast({ title: "Upload failed", description: err.message, variant: "destructive" })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="base">Base</Label>
                  {bases.length > 0 ? (
                    <Controller
                      name="base"
                      control={control}
                      render={({ field }) => (
                        <Select
                          value={field.value === "" || !field.value ? BASE_NONE_VALUE : field.value}
                          onValueChange={(v) =>
                            field.onChange(v === BASE_NONE_VALUE ? "" : v)
                          }
                        >
                          <SelectTrigger id="base">
                            <SelectValue placeholder="Select base" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value={BASE_NONE_VALUE}>None</SelectItem>
                            {bases.map((b) => (
                              <SelectItem key={b} value={b}>
                                {b}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    />
                  ) : (
                    <Input
                      id="base"
                      {...register("base")}
                      placeholder="e.g. DEL, BOM"
                    />
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="employeeId">Employee ID</Label>
                  <Input
                    id="employeeId"
                    {...register("employeeId")}
                    placeholder="Optional"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">Phone</Label>
                  <Input
                    id="phone"
                    type="tel"
                    {...register("phone")}
                    placeholder="Optional"
                    autoComplete="tel"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="seniority">Seniority</Label>
                  <Input
                    id="seniority"
                    type="number"
                    min={0}
                    step={1}
                    {...register("seniority", {
                      setValueAs: (v) =>
                        v === "" || v === undefined ? undefined : (Number(v) || undefined),
                    })}
                    placeholder="Optional"
                  />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="certificationsInput">Certifications</Label>
                  <Input
                    id="certificationsInput"
                    {...register("certificationsInput")}
                    placeholder="e.g. B777, A320 (comma or semicolon separated)"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-2 border-t">
              <Button type="submit" disabled={createMutation.isPending || !canSubmit}>
                {createMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Create user
              </Button>
              <Button type="button" variant="outline" asChild>
                <Link href="/users">Cancel</Link>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
