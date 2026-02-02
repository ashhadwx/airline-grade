"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { profileSchema, changePasswordSchema, type ProfileInput, type ChangePasswordInput } from "@/lib/validations/auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import { ShieldCheck, ShieldOff } from "lucide-react";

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

  if (isError && (error as Error & { status?: number })?.status === 401) {
    return <Skeleton className="h-64 w-full" />;
  }
  if (isLoading || !user) {
    return <Skeleton className="h-64 w-full" />;
  }

  const userImage = (user as { image?: string }).image;

  return (
    <div className="max-w-xl space-y-4">
      <h1 className="text-2xl font-bold">Profile</h1>
      <Card>
        <CardHeader>
          <div className="flex items-center gap-4">
            <UserAvatar src={userImage} name={user.name} size="lg" />
            <div>
              <CardTitle>{user.name}</CardTitle>
              <p className="text-sm text-muted-foreground">{user.email} · {ROLE_LABELS[user.role as keyof typeof ROLE_LABELS] ?? user.role}</p>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="profile">
            <TabsList>
              <TabsTrigger value="profile">Profile</TabsTrigger>
              <TabsTrigger value="password">Change password</TabsTrigger>
              <TabsTrigger value="security">Security</TabsTrigger>
            </TabsList>
            <TabsContent value="profile" className="pt-4">
              <form onSubmit={profileForm.handleSubmit((d) => updateProfileMutation.mutate(d))} className="space-y-4">
                <ImageUploadField
                  label="Profile image"
                  value={profileForm.watch("image") ?? ""}
                  onChange={(url) => setProfileValue("image", url)}
                  avatarName={profileForm.watch("name")}
                  size="lg"
                  showUrlInput
                  error={profileForm.formState.errors.image?.message}
                  onUploadError={(err) => toast({ title: "Upload failed", description: err.message, variant: "destructive" })}
                />
                <div>
                  <Label>Name</Label>
                  <Input {...profileForm.register("name")} />
                  {profileForm.formState.errors.name && <p className="text-sm text-destructive">{profileForm.formState.errors.name.message}</p>}
                </div>
                <div>
                  <Label>Phone</Label>
                  <Input {...profileForm.register("phone")} />
                </div>
                <div>
                  <Label>Base</Label>
                  {bases.length > 0 ? (
                    <select
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      {...profileForm.register("base")}
                    >
                      <option value="">Select base</option>
                      {bases.map((b) => (
                        <option key={b} value={b}>{b}</option>
                      ))}
                    </select>
                  ) : (
                    <Input {...profileForm.register("base")} placeholder="e.g. DEL" />
                  )}
                </div>
                <div>
                  <Label>Emergency contact</Label>
                  <Input {...profileForm.register("emergencyContact")} />
                </div>
                <Button type="submit" disabled={updateProfileMutation.isPending}>Save profile</Button>
              </form>
            </TabsContent>
            <TabsContent value="password" className="pt-4">
              <form onSubmit={passwordForm.handleSubmit((d) => changePasswordMutation.mutate(d))} className="space-y-4">
                <div>
                  <Label>Current password</Label>
                  <Input type="password" {...passwordForm.register("currentPassword")} />
                  {passwordForm.formState.errors.currentPassword && <p className="text-sm text-destructive">{passwordForm.formState.errors.currentPassword.message}</p>}
                </div>
                <div>
                  <Label>New password</Label>
                  <Input type="password" {...passwordForm.register("newPassword")} />
                  {passwordForm.formState.errors.newPassword && <p className="text-sm text-destructive">{passwordForm.formState.errors.newPassword.message}</p>}
                </div>
                <div>
                  <Label>Confirm new password</Label>
                  <Input type="password" {...passwordForm.register("confirmNewPassword")} />
                  {passwordForm.formState.errors.confirmNewPassword && <p className="text-sm text-destructive">{passwordForm.formState.errors.confirmNewPassword.message}</p>}
                </div>
                <Button type="submit" disabled={changePasswordMutation.isPending}>Change password</Button>
              </form>
            </TabsContent>
            <TabsContent value="security" className="pt-4">
              <div className="space-y-4">
                <div className="flex items-center justify-between rounded-lg border p-4">
                  <div className="flex items-center gap-3">
                    {totpEnabled ? (
                      <ShieldCheck className="h-5 w-5 text-green-600" />
                    ) : (
                      <ShieldOff className="h-5 w-5 text-muted-foreground" />
                    )}
                    <div>
                      <p className="font-medium">Google Authenticator (2FA)</p>
                      <p className="text-sm text-muted-foreground">
                        {totpEnabled ? "Two-factor authentication is enabled." : "Add an extra layer of security with an authenticator app."}
                      </p>
                    </div>
                  </div>
                  {totpEnabled ? (
                    <Button variant="outline" size="sm" onClick={() => setDisable2FaOpen(true)} disabled={disable2FaMutation.isPending}>
                      Disable 2FA
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setup2FaMutation.mutate()}
                      disabled={setup2FaMutation.isPending || !!twoFaSetupQr}
                    >
                      {twoFaSetupQr ? "Scan QR below" : "Enable 2FA"}
                    </Button>
                  )}
                </div>
                {twoFaSetupQr && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Scan with Google Authenticator</CardTitle>
                      <CardDescription>
                        Open Google Authenticator (or any TOTP app), scan the QR code, then enter the 6-digit code below to confirm.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="flex justify-center">
                        <img src={twoFaSetupQr} alt="QR code for 2FA" className="h-48 w-48" />
                      </div>
                      <div>
                        <Label>Verification code</Label>
                        <Input
                          type="text"
                          inputMode="numeric"
                          placeholder="000000"
                          maxLength={6}
                          value={twoFaSetupCode}
                          onChange={(e) => setTwoFaSetupCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                          className="mt-1 font-mono tracking-widest"
                        />
                      </div>
                      <div className="flex gap-2">
                        <Button
                          onClick={() => enable2FaMutation.mutate(twoFaSetupCode)}
                          disabled={twoFaSetupCode.length !== 6 || enable2FaMutation.isPending}
                        >
                          Confirm and enable
                        </Button>
                        <Button variant="ghost" onClick={() => setTwoFaSetupQr(null)}>
                          Cancel
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      <Dialog open={disable2FaOpen} onOpenChange={setDisable2FaOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Disable two-factor authentication</DialogTitle>
            <DialogDescription>
              Enter your password to disable 2FA. You will only need your password to sign in after this.
            </DialogDescription>
          </DialogHeader>
          <div>
            <Label>Password</Label>
            <Input
              type="password"
              value={disable2FaPassword}
              onChange={(e) => setDisable2FaPassword(e.target.value)}
              className="mt-1"
              placeholder="Your account password"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDisable2FaOpen(false)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={() => disable2FaMutation.mutate(disable2FaPassword)}
              disabled={!disable2FaPassword || disable2FaMutation.isPending}
            >
              Disable 2FA
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
