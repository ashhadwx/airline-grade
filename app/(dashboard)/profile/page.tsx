"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { profileSchema, changePasswordSchema, type ProfileInput, type ChangePasswordInput } from "@/lib/validations/auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { ROLE_LABELS } from "@/lib/constants";
import { UserAvatar } from "@/components/ui/avatar";
import { ImageUploadField } from "@/components/ui/image-upload-field";
import Link from "next/link";
import { ShieldCheck, ShieldOff, User, Lock, KeyRound, AlertCircle, ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utils";

async function fetchProfile() {
  const res = await fetch("/api/profile");
  if (res.status === 401) {
    const e = new Error("Unauthorized") as Error & { status?: number };
    e.status = 401;
    throw e;
  }
  if (!res.ok) throw new Error("Failed to fetch profile");
  return res.json();
}

async function fetchSettings() {
  const res = await fetch("/api/settings");
  if (!res.ok) throw new Error("Failed to fetch settings");
  return res.json() as Promise<{ settings?: { bases?: string[] } }>;
}

export default function ProfilePage() {
  const router = useRouter();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: user, isLoading, isError, error } = useQuery({
    queryKey: ["profile"],
    queryFn: fetchProfile,
    retry: (_, error) => (error as Error & { status?: number })?.status !== 401,
  });

  const { data: settings } = useQuery({
    queryKey: ["settings"],
    queryFn: fetchSettings,
  });
  const bases = settings?.settings?.bases ?? [];

  useEffect(() => {
    if (isError && (error as Error & { status?: number })?.status === 401) {
      toast({ title: "Please sign in again", variant: "destructive" });
      router.replace("/auth/login?callbackUrl=/profile");
    }
  }, [isError, error, router, toast]);

  const profileForm = useForm<ProfileInput>({
    resolver: zodResolver(profileSchema),
    values: user ? { name: user.name, phone: user.phone, base: user.base, emergencyContact: user.emergencyContact, image: (user as { image?: string }).image ?? "" } : undefined,
  });
  const { setValue: setProfileValue } = profileForm;
  const passwordForm = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
  });

  const updateProfileMutation = useMutation({
    mutationFn: async (data: ProfileInput) => {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to update");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      toast({ title: "Profile updated" });
    },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const changePasswordMutation = useMutation({
    mutationFn: async (data: ChangePasswordInput) => {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to change password");
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Password changed" });
      passwordForm.reset();
    },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const [twoFaSetupQr, setTwoFaSetupQr] = useState<string | null>(null);
  const [twoFaSetupCode, setTwoFaSetupCode] = useState("");
  const [disable2FaPassword, setDisable2FaPassword] = useState("");
  const [disable2FaOpen, setDisable2FaOpen] = useState(false);
  const disable2FaPasswordRef = useRef<HTMLInputElement>(null);
  const twoFaCodeRef = useRef<HTMLInputElement>(null);

  const setup2FaMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/auth/2fa/setup", { method: "POST" });
      if (!res.ok) throw new Error("Setup failed");
      return res.json();
    },
    onSuccess: (data) => {
      setTwoFaSetupQr(data.qrDataUrl);
      setTwoFaSetupCode("");
    },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const enable2FaMutation = useMutation({
    mutationFn: async (code: string) => {
      const res = await fetch("/api/auth/2fa/enable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: String(code).replace(/\s/g, "").replace(/\D/g, "").padStart(6, "0").slice(0, 6) }),
      });
      if (!res.ok) {
        const j = await res.json();
        throw new Error(j?.error?.message || "Invalid code");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      setTwoFaSetupQr(null);
      toast({ title: "Two-factor authentication enabled" });
    },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const disable2FaMutation = useMutation({
    mutationFn: async (password: string) => {
      const res = await fetch("/api/auth/2fa/disable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (!res.ok) {
        const j = await res.json();
        throw new Error(j?.error?.message || "Failed to disable");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      setDisable2FaOpen(false);
      setDisable2FaPassword("");
      toast({ title: "Two-factor authentication disabled" });
    },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const totpEnabled = !!(user as { totpEnabled?: boolean } | undefined)?.totpEnabled;

  useEffect(() => {
    if (disable2FaOpen) {
      const t = setTimeout(() => disable2FaPasswordRef.current?.focus(), 100);
      return () => clearTimeout(t);
    }
  }, [disable2FaOpen]);

  if (isError && (error as Error & { status?: number })?.status === 401) {
    return (
      <div className="max-w-2xl space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  }
  if (isError) {
    return (
      <div className="max-w-2xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Profile</h1>
          <p className="text-sm text-muted-foreground mt-1">Manage your account details and settings.</p>
        </div>
        <Card className="border-destructive/50">
          <CardContent className="flex flex-col items-center justify-center py-12 px-6 text-center">
            <div className="rounded-full bg-destructive/10 p-3 mb-3">
              <AlertCircle className="h-8 w-8 text-destructive" />
            </div>
            <p className="font-medium text-foreground">Could not load profile</p>
            <p className="text-sm text-muted-foreground mt-1 max-w-sm">
              {(error as Error)?.message ?? "Something went wrong. Please try again."}
            </p>
            <Button
              className="mt-4"
              variant="outline"
              onClick={() => queryClient.invalidateQueries({ queryKey: ["profile"] })}
            >
              Try again
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }
  if (isLoading || !user) {
    return (
      <div className="max-w-2xl space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-72" />
        </div>
        <div className="flex gap-4 rounded-xl border bg-card p-6">
          <Skeleton className="h-20 w-20 rounded-full shrink-0" />
          <div className="space-y-2 flex-1">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-4 w-56" />
            <Skeleton className="h-5 w-24 rounded-full" />
          </div>
        </div>
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  const userImage = (user as { image?: string }).image;
  const roleLabel = ROLE_LABELS[user.role as keyof typeof ROLE_LABELS] ?? user.role;

  function FormField({
    label,
    error,
    description,
    optional,
    children,
    className,
  }: {
    label: string;
    error?: string;
    description?: string;
    optional?: boolean;
    children: React.ReactNode;
    className?: string;
  }) {
    return (
      <div className={cn("space-y-2", className)}>
        <Label className={optional ? "font-normal" : undefined}>
          {label}
          {optional && <span className="ml-1.5 text-muted-foreground font-normal">(optional)</span>}
        </Label>
        {description && <p className="text-xs text-muted-foreground -mt-1">{description}</p>}
        {children}
        {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
      </div>
    );
  }

  return (
    <div className="max-w-2xl space-y-6 pb-8">
      <div className="space-y-1">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ChevronLeft className="h-4 w-4" />
          Dashboard
        </Link>
        <h1 className="text-2xl font-bold tracking-tight">Profile</h1>
        <p className="text-sm text-muted-foreground">
          Manage your account details, password, and security settings.
        </p>
      </div>

      {/* Hero */}
      <div className="rounded-xl border border-border/80 bg-card p-6 shadow-sm ring-1 ring-black/5 overflow-hidden transition-shadow hover:shadow-md">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <UserAvatar
            src={userImage}
            name={user.name}
            size="lg"
            className="h-20 w-20 shrink-0 ring-2 ring-border shadow-sm"
          />
          <div className="min-w-0 space-y-1.5">
            <h2 className="text-lg font-semibold truncate">{user.name}</h2>
            <p className="text-sm text-muted-foreground truncate">{user.email}</p>
            <span className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
              {roleLabel}
            </span>
          </div>
        </div>
      </div>

      <Card className="overflow-hidden shadow-sm">
        <CardContent className="p-0">
          <Tabs defaultValue="profile" className="w-full">
            <TabsList className="w-full h-auto flex flex-wrap gap-0 p-0 rounded-none border-b bg-muted/20" aria-label="Profile sections">
              <TabsTrigger
                value="profile"
                className="flex items-center gap-2 rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-background data-[state=active]:shadow-[0_1px_0_0_hsl(var(--background))] px-4 py-3 text-sm font-medium transition-colors duration-200"
              >
                <User className="h-4 w-4 shrink-0" />
                Profile
              </TabsTrigger>
              <TabsTrigger
                value="password"
                className="flex items-center gap-2 rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-background data-[state=active]:shadow-[0_1px_0_0_hsl(var(--background))] px-4 py-3 text-sm font-medium transition-colors duration-200"
              >
                <Lock className="h-4 w-4 shrink-0" />
                Password
              </TabsTrigger>
              <TabsTrigger
                value="security"
                className="flex items-center gap-2 rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-background data-[state=active]:shadow-[0_1px_0_0_hsl(var(--background))] px-4 py-3 text-sm font-medium transition-colors duration-200"
              >
                <KeyRound className="h-4 w-4 shrink-0" />
                Security
              </TabsTrigger>
            </TabsList>
            <TabsContent value="profile" className="p-6 pt-6 space-y-6 focus-visible:outline-none">
              <form onSubmit={profileForm.handleSubmit((d) => updateProfileMutation.mutate(d))} className="space-y-6">
                <div className="space-y-3">
                  <h3 id="profile-photo-heading" className="text-sm font-medium text-foreground flex items-center gap-2 after:flex-1 after:h-px after:bg-border after:max-w-[120px] sm:after:max-w-[200px]">
                    Profile photo
                  </h3>
                  <ImageUploadField
                    label=""
                    ariaLabelledBy="profile-photo-heading"
                    value={profileForm.watch("image") ?? ""}
                    onChange={(url) => setProfileValue("image", url)}
                    avatarName={profileForm.watch("name")}
                    size="lg"
                    showUrlInput
                    error={profileForm.formState.errors.image?.message}
                    onUploadError={(err) => toast({ title: "Upload failed", description: err.message, variant: "destructive" })}
                  />
                </div>
                <div className="border-t border-border/80 pt-6 space-y-4">
                  <h3 className="text-sm font-medium text-foreground flex items-center gap-2 after:flex-1 after:h-px after:bg-border after:max-w-[120px] sm:after:max-w-[200px]">
                    Personal details
                  </h3>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <FormField label="Name" error={profileForm.formState.errors.name?.message}>
                      <Input {...profileForm.register("name")} placeholder="Your name" aria-invalid={!!profileForm.formState.errors.name} />
                    </FormField>
                    <FormField label="Phone" optional>
                      <Input {...profileForm.register("phone")} placeholder="Phone number" />
                    </FormField>
                  </div>
                  <FormField label="Base" optional>
                    {bases.length > 0 ? (
                      <Controller
                        control={profileForm.control}
                        name="base"
                        render={({ field }) => (
                          <Select value={field.value ?? ""} onValueChange={field.onChange}>
                            <SelectTrigger>
                              <SelectValue placeholder="Select base" />
                            </SelectTrigger>
                            <SelectContent>
                              {bases.map((b) => (
                                <SelectItem key={b} value={b}>{b}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                      />
                    ) : (
                      <Input {...profileForm.register("base")} placeholder="e.g. DEL" />
                    )}
                  </FormField>
                  <FormField label="Emergency contact" optional>
                    <Input {...profileForm.register("emergencyContact")} placeholder="Name and phone" />
                  </FormField>
                </div>
                <div className="border-t border-border/80 pt-6">
                  <Button type="submit" disabled={updateProfileMutation.isPending}>
                    {updateProfileMutation.isPending ? "Saving…" : "Save profile"}
                  </Button>
                  <p className="text-xs text-muted-foreground mt-2">Changes apply to your account immediately.</p>
                </div>
              </form>
            </TabsContent>
            <TabsContent value="password" className="p-6 pt-6 focus-visible:outline-none">
              <p className="text-sm text-muted-foreground mb-6">
                Update your password. You’ll need your current password to set a new one.
              </p>
              <form onSubmit={passwordForm.handleSubmit((d) => changePasswordMutation.mutate(d))} className="space-y-4 max-w-md">
                <div className="rounded-lg border border-border/80 bg-muted/20 p-4 space-y-4">
                  <FormField label="Current password" error={passwordForm.formState.errors.currentPassword?.message}>
                    <Input type="password" placeholder="••••••••" {...passwordForm.register("currentPassword")} aria-invalid={!!passwordForm.formState.errors.currentPassword} />
                  </FormField>
                  <FormField label="New password" description="At least 8 characters." error={passwordForm.formState.errors.newPassword?.message}>
                    <Input type="password" placeholder="••••••••" {...passwordForm.register("newPassword")} aria-invalid={!!passwordForm.formState.errors.newPassword} />
                  </FormField>
                  <FormField label="Confirm new password" error={passwordForm.formState.errors.confirmNewPassword?.message}>
                    <Input type="password" placeholder="••••••••" {...passwordForm.register("confirmNewPassword")} aria-invalid={!!passwordForm.formState.errors.confirmNewPassword} />
                  </FormField>
                </div>
                <Button type="submit" disabled={changePasswordMutation.isPending}>
                  {changePasswordMutation.isPending ? "Updating…" : "Change password"}
                </Button>
              </form>
            </TabsContent>
            <TabsContent value="security" className="p-6 pt-6 space-y-6 focus-visible:outline-none">
              <p className="text-sm text-muted-foreground -mt-1">
                Control how you sign in and protect your account.
              </p>
              <div
                className={cn(
                  "flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border p-4 transition-colors hover:shadow-sm",
                  totpEnabled ? "border-primary/20 bg-primary/5" : "border-border/80 bg-muted/30"
                )}
              >
                <div className="flex items-start gap-3">
                  <span className={cn(
                    "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg",
                    totpEnabled ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
                  )}>
                    {totpEnabled ? (
                      <ShieldCheck className="h-5 w-5" />
                    ) : (
                      <ShieldOff className="h-5 w-5" />
                    )}
                  </span>
                  <div>
                    <p className="font-medium text-foreground">Two-factor authentication (2FA)</p>
                    <p className="text-sm text-muted-foreground mt-0.5">
                      {totpEnabled
                        ? "Your account is protected with an authenticator app."
                        : "Add an extra layer of security using Google Authenticator or any TOTP app."}
                    </p>
                  </div>
                </div>
                {totpEnabled ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setDisable2FaOpen(true)}
                    disabled={disable2FaMutation.isPending}
                    className="shrink-0"
                  >
                    Disable 2FA
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setup2FaMutation.mutate()}
                    disabled={setup2FaMutation.isPending || !!twoFaSetupQr}
                    className="shrink-0"
                  >
                    {twoFaSetupQr ? "Scan QR below" : "Enable 2FA"}
                  </Button>
                )}
              </div>
              {twoFaSetupQr && (
                <Card className="border-primary/20 bg-primary/5 shadow-sm">
                  <CardHeader className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/20 text-xs font-semibold text-primary">1</span>
                      <CardTitle className="text-base flex items-center gap-2">
                        <KeyRound className="h-4 w-4" />
                        Scan with Google Authenticator
                      </CardTitle>
                    </div>
                    <CardDescription>
                      Open your authenticator app and scan the QR code below.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="flex justify-center p-4 rounded-lg bg-background border border-border/80">
                      <img src={twoFaSetupQr} alt="QR code for 2FA" className="h-44 w-44" />
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/20 text-xs font-semibold text-primary">2</span>
                        <span className="text-sm font-medium">Enter verification code</span>
                      </div>
                    <FormField label="Verification code">
                      <Input
                        ref={twoFaCodeRef}
                        type="text"
                        inputMode="numeric"
                        placeholder="000000"
                        maxLength={6}
                        value={twoFaSetupCode}
                        onChange={(e) => setTwoFaSetupCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                        className="font-mono text-lg tracking-[0.35em] text-center max-w-[180px]"
                        aria-label="6-digit verification code"
                      />
                    </FormField>
                    <div className="flex gap-2">
                      <Button
                        onClick={() => enable2FaMutation.mutate(twoFaSetupCode)}
                        disabled={twoFaSetupCode.length !== 6 || enable2FaMutation.isPending}
                      >
                        {enable2FaMutation.isPending ? "Enabling…" : "Confirm and enable"}
                      </Button>
                      <Button type="button" variant="ghost" onClick={() => setTwoFaSetupQr(null)}>
                        Cancel
                      </Button>
                    </div>
                    </div>
                  </CardContent>
                </Card>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      <Dialog open={disable2FaOpen} onOpenChange={setDisable2FaOpen}>
        <DialogContent className="sm:rounded-xl">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                <ShieldOff className="h-5 w-5" />
              </span>
              <div className="space-y-1.5">
                <DialogTitle>Disable two-factor authentication</DialogTitle>
                <DialogDescription>
                  Enter your account password to turn off 2FA. You will sign in with only your password after this.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          <FormField label="Password" className="mt-4">
            <Input
              ref={disable2FaPasswordRef}
              type="password"
              value={disable2FaPassword}
              onChange={(e) => setDisable2FaPassword(e.target.value)}
              placeholder="Your account password"
              autoComplete="current-password"
            />
          </FormField>
          <DialogFooter className="gap-2 sm:gap-0 mt-6">
            <Button variant="outline" onClick={() => setDisable2FaOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => disable2FaMutation.mutate(disable2FaPassword)}
              disabled={!disable2FaPassword.trim() || disable2FaMutation.isPending}
            >
              {disable2FaMutation.isPending ? "Disabling…" : "Disable 2FA"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
