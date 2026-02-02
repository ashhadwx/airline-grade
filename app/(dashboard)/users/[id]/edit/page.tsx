"use client";

import { useParams, useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { UserAvatar } from "@/components/ui/avatar";
import { ImageUploadField } from "@/components/ui/image-upload-field";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Loader2 } from "lucide-react";
import { crewUpdateSchema, type CrewUpdateInput } from "@/lib/validations/crew";
import { ROLES, ROLE_LABELS } from "@/lib/constants";
import { getAllowedRolesForCreation } from "@/lib/rbac";
import type { Role } from "@/lib/constants";

type UserDetail = {
  _id: string;
  name: string;
  email: string;
  role: string;
  status: string;
  base?: string;
  image?: string;
  phone?: string;
  employeeId?: string;
  seniority?: number;
  certifications?: string[];
};

async function fetchUser(id: string) {
  const res = await fetch(`/api/crew/${id}`);
  if (!res.ok) {
    if (res.status === 403) throw new Error("You cannot edit this user");
    if (res.status === 404) throw new Error("User not found");
    throw new Error("Failed to fetch user");
  }
  return res.json() as Promise<UserDetail>;
}

async function fetchSettings() {
  const res = await fetch("/api/settings");
  if (!res.ok) throw new Error("Failed to fetch settings");
  return res.json() as Promise<{ settings?: { bases?: string[] } }>;
}

export default function EditUserPage() {
  const params = useParams();
  const id = params.id as string;
  const router = useRouter();
  const { data: session } = useSession();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const role = (session?.user?.role as Role) ?? "crew";
  const allowedRoles = getAllowedRolesForCreation(role);
  const isSelf = session?.user?.id === id;

  const { data: user, isLoading, error } = useQuery({
    queryKey: ["crew", id],
    queryFn: () => fetchUser(id),
    enabled: !!id,
  });

  const { data: settings } = useQuery({
    queryKey: ["settings"],
    queryFn: fetchSettings,
  });
  const bases = settings?.settings?.bases ?? [];

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CrewUpdateInput>({
    resolver: zodResolver(crewUpdateSchema),
    values: user
      ? {
          name: user.name,
          email: user.email,
          role: user.role as CrewUpdateInput["role"],
          status: user.status as CrewUpdateInput["status"],
          base: user.base,
          image: user.image ?? "",
          phone: user.phone,
          employeeId: user.employeeId,
          seniority: user.seniority,
          certifications: user.certifications,
        }
      : undefined,
  });

  const updateMutation = useMutation({
    mutationFn: async (data: CrewUpdateInput) => {
      const res = await fetch(`/api/crew/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const j = await res.json();
        throw new Error(j?.error?.message || "Failed to update");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["crew", id] });
      queryClient.invalidateQueries({ queryKey: ["crew"] });
      queryClient.invalidateQueries({ queryKey: ["users"] });
      toast({ title: "User updated" });
    },
    onError: (e: Error) =>
      toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const canEditRole = allowedRoles.length > 0 && (isSelf ? false : true);
  const canEditStatus = !isSelf && (session?.user?.role === ROLES.SUPER_ADMIN || session?.user?.role === ROLES.ORG_ADMIN || session?.user?.role === ROLES.MANAGER);

  if (isLoading || !user) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/users" className="gap-2">
            <ArrowLeft className="h-4 w-4" />
            Back to Users
          </Link>
        </Button>
        {error && (
          <p className="text-destructive">{(error as Error).message}</p>
        )}
        {isLoading && <p className="text-muted-foreground">Loading…</p>}
      </div>
    );
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role as Role) && !isSelf) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/users" className="gap-2">
            <ArrowLeft className="h-4 w-4" />
            Back to Users
          </Link>
        </Button>
        <p className="text-destructive">You cannot edit this user.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4 max-w-xl">
      <Button variant="ghost" size="sm" asChild>
        <Link href="/users" className="gap-2">
          <ArrowLeft className="h-4 w-4" />
          Back to Users
        </Link>
      </Button>
      <Card>
        <CardHeader>
          <div className="flex items-center gap-4">
            <UserAvatar src={user.image} name={user.name} size="lg" />
            <div>
              <CardTitle>Edit user</CardTitle>
              <CardDescription>
                {user.email} {isSelf && "(you)"}
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleSubmit((d) => updateMutation.mutate(d))}
            className="space-y-4"
          >
            <ImageUploadField
              label="Profile image"
              value={watch("image") ?? ""}
              onChange={(url) => setValue("image", url)}
              avatarName={watch("name")}
              size="md"
              showUrlInput
              error={errors.image?.message}
              onUploadError={(err: Error) => toast({ title: "Upload failed", description: err.message, variant: "destructive" })}
            />
            <div>
              <Label>Name</Label>
              <Input {...register("name")} placeholder="Full name" />
              {errors.name && (
                <p className="text-sm text-destructive">{errors.name.message}</p>
              )}
            </div>
            <div>
              <Label>Email</Label>
              <Input type="email" {...register("email")} placeholder="email@example.com" />
              {errors.email && (
                <p className="text-sm text-destructive">{errors.email.message}</p>
              )}
            </div>
            {canEditRole && (
              <div>
                <Label>Role</Label>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  {...register("role")}
                >
                  {allowedRoles.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {canEditStatus && (
              <div>
                <Label>Status</Label>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  {...register("status")}
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="suspended">Suspended</option>
                </select>
              </div>
            )}
            <div>
              <Label>Base</Label>
              {bases.length > 0 ? (
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  {...register("base")}
                >
                  <option value="">Select base</option>
                  {bases.map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              ) : (
                <Input {...register("base")} placeholder="e.g. DEL" />
              )}
            </div>
            <div>
              <Label>Employee ID</Label>
              <Input {...register("employeeId")} />
            </div>
            <div>
              <Label>Phone</Label>
              <Input {...register("phone")} />
            </div>
            {!isSelf && (
              <div>
                <Label>New password (optional)</Label>
                <Input
                  type="password"
                  {...register("newPassword")}
                  placeholder="Leave blank to keep current"
                />
              </div>
            )}
            <div className="flex gap-2 pt-2">
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Save changes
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
