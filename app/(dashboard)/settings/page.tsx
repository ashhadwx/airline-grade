"use client";

import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSession } from "next-auth/react";
import { settingsSchema, type SettingsInput } from "@/lib/validations/settings";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ROLES } from "@/lib/constants";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TimezoneSelect } from "@/components/ui/timezone-select";
import {
  Settings2,
  Clock,
  Calendar,
  Building2,
  Plane,
  Shield,
  Globe,
  Save,
  Loader2,
  Info,
  CreditCard,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import Link from "next/link";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";

async function fetchSettings(orgId?: string | null) {
  const url = orgId ? `/api/settings?orgId=${encodeURIComponent(orgId)}` : "/api/settings";
  const res = await fetch(url);
  if (!res.ok) throw new Error("Failed to fetch settings");
  return res.json();
}

async function fetchOrganizations() {
  const res = await fetch("/api/organizations");
  if (!res.ok) throw new Error("Failed to fetch organizations");
  return res.json() as Promise<{ _id: string; name: string; code: string }[]>;
}

async function fetchSubscriptions(orgId?: string | null) {
  const url = orgId ? `/api/subscriptions?orgId=${encodeURIComponent(orgId)}` : "/api/subscriptions";
  const res = await fetch(url);
  if (!res.ok) throw new Error("Failed to fetch subscriptions");
  return res.json() as Promise<{ subscriptions: Array<{
    _id: string;
    plan: string;
    billingPeriod: string;
    status: string;
    paymentGateway: string;
    amount: number;
    currency: string;
    startDate: string;
    endDate: string;
    cancelledAt?: string;
  }> }>;
}

function formatAmount(amount: number, currency: string): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount / 100); // Convert from paise/cents to main currency unit
}

export default function SettingsPage() {
  const { data: session } = useSession();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const isSuperAdmin = session?.user?.role === ROLES.SUPER_ADMIN;
  const [selectedOrgId, setSelectedOrgId] = useState<string>("");
  
  // Set default to user's organization if available
  useEffect(() => {
    if (session?.user?.orgId && !selectedOrgId) {
      setSelectedOrgId(session.user.orgId);
    }
  }, [session?.user?.orgId, selectedOrgId]);
  
  const effectiveOrgId = isSuperAdmin && selectedOrgId ? selectedOrgId : null;

  const { data: orgs } = useQuery({
    queryKey: ["organizations"],
    queryFn: fetchOrganizations,
    enabled: isSuperAdmin,
  });

  const { data: org, isLoading } = useQuery({
    queryKey: ["settings", effectiveOrgId ?? "session"],
    queryFn: () => fetchSettings(effectiveOrgId),
  });

  const { data: subscriptionsData, isLoading: subscriptionsLoading } = useQuery({
    queryKey: ["subscriptions", effectiveOrgId ?? "session"],
    queryFn: () => fetchSubscriptions(effectiveOrgId),
    enabled: !!org,
  });

  const activeSubscription = subscriptionsData?.subscriptions?.find((s) => s.status === "active");

  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm<SettingsInput>({
    resolver: zodResolver(settingsSchema),
    values: org
      ? {
          minRestHours: org.settings?.minRestHours ?? 12,
          maxDutyHoursPerDay: org.settings?.maxDutyHoursPerDay ?? 14,
          maxDutyHoursPerWeek: org.settings?.maxDutyHoursPerWeek ?? 60,
          allowOverride: org.settings?.allowOverride ?? true,
          timezone: org.timezone ?? "Asia/Kolkata",
          bases: org.settings?.bases ?? [],
          dutyTypes: org.settings?.dutyTypes ?? [],
        }
      : undefined,
  });

  const [basesStr, setBasesStr] = useState("");
  const [dutyTypesStr, setDutyTypesStr] = useState("");
  const allowOverride = watch("allowOverride");
  const timezoneValue = watch("timezone");

  useEffect(() => {
    if (org?.settings?.bases) setBasesStr(org.settings.bases.join(", "));
    if (org?.settings?.dutyTypes) setDutyTypesStr(org.settings.dutyTypes.join(", "));
  }, [org]);

  const updateMutation = useMutation({
    mutationFn: async (data: SettingsInput & { basesStr?: string; dutyTypesStr?: string }) => {
      const payload: SettingsInput = { ...data };
      if (data.basesStr !== undefined) payload.bases = data.basesStr.split(",").map((s) => s.trim()).filter(Boolean);
      if (data.dutyTypesStr !== undefined) payload.dutyTypes = data.dutyTypesStr.split(",").map((s) => s.trim()).filter(Boolean);
      delete (payload as Record<string, unknown>).basesStr;
      delete (payload as Record<string, unknown>).dutyTypesStr;
      const url = effectiveOrgId ? `/api/settings?orgId=${encodeURIComponent(effectiveOrgId)}` : "/api/settings";
      const res = await fetch(url, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Failed to update");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings"] });
      toast({ title: "Settings saved", description: "Organization settings have been updated successfully." });
    },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  if (isLoading || !org) {
    return (
      <div className="max-w-4xl space-y-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  const submitSettings = (d: SettingsInput) => {
    updateMutation.mutate({
      ...d,
      basesStr: basesStr,
      dutyTypesStr: dutyTypesStr,
    } as SettingsInput & { basesStr: string; dutyTypesStr: string });
  };

  return (
    <div className="max-w-4xl space-y-6 opacity-0 animate-fade-in-up animate-fill-forwards">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
            <Settings2 className="h-8 w-8 text-primary" />
            Organization Settings
          </h1>
          <p className="text-muted-foreground">
            Configure duty limits, rest requirements, and organization details
          </p>
        </div>
        {isSuperAdmin && orgs && orgs.length > 0 && (
          <div className="w-full sm:w-[280px]">
            <Label className="text-xs text-muted-foreground mb-2 block">Select Organization</Label>
            <Select value={selectedOrgId} onValueChange={setSelectedOrgId}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select organization" />
              </SelectTrigger>
              <SelectContent>
                {orgs.map((o) => (
                  <SelectItem key={o._id} value={o._id}>
                    {o.name} ({o.code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {/* Organization Info Card */}
      <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-background">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <Building2 className="h-5 w-5 text-primary" />
            </div>
            <div>
              <CardTitle className="text-xl">{org.name}</CardTitle>
              <CardDescription>Organization code: {org.code}</CardDescription>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Subscription Details Card */}
      <Card className="opacity-0 animate-fade-in-up animate-fill-forwards border shadow-sm" style={{ animationDelay: "25ms" }}>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-purple-500/10">
                <CreditCard className="h-5 w-5 text-purple-600 dark:text-purple-400" />
              </div>
              <div>
                <CardTitle>Subscription Details</CardTitle>
                <CardDescription>Current subscription plan and billing information</CardDescription>
              </div>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href="/subscriptions">
                Manage Subscription
                <ExternalLink className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {subscriptionsLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-4 w-64" />
              <Skeleton className="h-4 w-56" />
            </div>
          ) : activeSubscription ? (
            <div className="space-y-4">
              <div className="flex items-start justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-semibold capitalize">
                      {activeSubscription.plan} Plan
                    </h3>
                    <Badge variant={activeSubscription.status === "active" ? "default" : "secondary"}>
                      {activeSubscription.status === "active" ? (
                        <>
                          <CheckCircle2 className="mr-1 h-3 w-3" />
                          Active
                        </>
                      ) : (
                        <>
                          <AlertCircle className="mr-1 h-3 w-3" />
                          {activeSubscription.status}
                        </>
                      )}
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground capitalize">
                    {activeSubscription.billingPeriod} billing cycle
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold">
                    {formatAmount(activeSubscription.amount, activeSubscription.currency)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    per {activeSubscription.billingPeriod === "weekly" ? "week" : activeSubscription.billingPeriod === "monthly" ? "month" : "year"}
                  </p>
                </div>
              </div>

              <div className="grid gap-4 pt-4 border-t md:grid-cols-2">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Expires On
                  </p>
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <p className="font-medium">
                      {format(new Date(activeSubscription.endDate), "MMM d, yyyy")}
                    </p>
                  </div>
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Payment Gateway
                  </p>
                  <div className="flex items-center gap-2">
                    <CreditCard className="h-4 w-4 text-muted-foreground" />
                    <p className="font-medium capitalize">{activeSubscription.paymentGateway}</p>
                  </div>
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Started On
                  </p>
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <p className="font-medium">
                      {format(new Date(activeSubscription.startDate), "MMM d, yyyy")}
                    </p>
                  </div>
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Status
                  </p>
                  <div className="flex items-center gap-2">
                    {activeSubscription.status === "active" ? (
                      <CheckCircle2 className="h-4 w-4 text-green-500" />
                    ) : (
                      <AlertCircle className="h-4 w-4 text-amber-500" />
                    )}
                    <p className="font-medium capitalize">{activeSubscription.status}</p>
                  </div>
                </div>
              </div>

              {activeSubscription.status === "active" && (() => {
                const endDate = new Date(activeSubscription.endDate);
                const now = new Date();
                const sevenDaysFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
                const expiresSoon = endDate > now && endDate < sevenDaysFromNow;
                return expiresSoon ? (
                  <Alert className="mt-4">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>
                      Your subscription expires on {format(endDate, "MMM d, yyyy")}. Please renew to continue using all features.
                    </AlertDescription>
                  </Alert>
                ) : null;
              })()}
            </div>
          ) : (
            <div className="rounded-lg border border-dashed bg-muted/30 p-6 text-center">
              <CreditCard className="mx-auto h-10 w-10 text-muted-foreground/60" />
              <p className="text-sm font-medium text-muted-foreground mt-2">No active subscription</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Subscribe to unlock all features and remove limitations
              </p>
              <Button asChild variant="default" size="sm" className="mt-4">
                <Link href="/subscriptions">
                  View Plans
                  <ExternalLink className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <form onSubmit={handleSubmit(submitSettings)} className="space-y-6">
        {/* General Settings */}
        <Card className="opacity-0 animate-fade-in-up animate-fill-forwards" style={{ animationDelay: "50ms" }}>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-500/10">
                <Globe className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <CardTitle>General Settings</CardTitle>
                <CardDescription>Basic organization configuration</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="timezone" className="flex items-center gap-2">
                <Globe className="h-4 w-4 text-muted-foreground" />
                Timezone
              </Label>
              <TimezoneSelect
                value={timezoneValue}
                onValueChange={(value) => setValue("timezone", value)}
              />
              <input
                type="hidden"
                {...register("timezone")}
              />
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <Info className="h-3 w-3" />
                Used for scheduling and reporting. Search and select your timezone from the list.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Duty Limits */}
        <Card className="opacity-0 animate-fade-in-up animate-fill-forwards" style={{ animationDelay: "100ms" }}>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-orange-500/10">
                <Clock className="h-5 w-5 text-orange-600 dark:text-orange-400" />
              </div>
              <div>
                <CardTitle>Duty Limits & Rest Requirements</CardTitle>
                <CardDescription>Configure maximum duty hours and minimum rest periods</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid gap-6 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="minRestHours" className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-muted-foreground" />
                  Minimum Rest Hours
                </Label>
                <Input
                  id="minRestHours"
                  type="number"
                  {...register("minRestHours", { valueAsNumber: true })}
                  className="max-w-xs"
                />
                {errors.minRestHours && (
                  <p className="text-sm text-destructive">{errors.minRestHours.message}</p>
                )}
                <p className="text-xs text-muted-foreground">
                  Minimum hours of rest required between consecutive duties
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="maxDutyHoursPerDay" className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  Max Duty Hours Per Day
                </Label>
                <Input
                  id="maxDutyHoursPerDay"
                  type="number"
                  {...register("maxDutyHoursPerDay", { valueAsNumber: true })}
                  className="max-w-xs"
                />
                <p className="text-xs text-muted-foreground">
                  Maximum total duty hours allowed in a single day
                </p>
              </div>

              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="maxDutyHoursPerWeek" className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  Max Duty Hours Per Week
                </Label>
                <Input
                  id="maxDutyHoursPerWeek"
                  type="number"
                  {...register("maxDutyHoursPerWeek", { valueAsNumber: true })}
                  className="max-w-xs"
                />
                <p className="text-xs text-muted-foreground">
                  Maximum total duty hours allowed in a week (7 days)
                </p>
              </div>
            </div>

            <div className="h-px bg-border my-2" />

            <div className="flex items-start gap-4 p-4 rounded-lg border bg-muted/30">
              <div className="pt-0.5">
                <Shield className="h-5 w-5 text-muted-foreground" />
              </div>
              <div className="flex-1 space-y-2">
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    id="allowOverride"
                    {...register("allowOverride")}
                    className="mt-1 h-4 w-4 rounded border-input bg-background text-primary focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  />
                  <div className="flex-1">
                    <Label htmlFor="allowOverride" className="text-base font-medium cursor-pointer">
                      Allow Override with Reason
                    </Label>
                    <p className="text-xs text-muted-foreground mt-1">
                      When enabled, schedulers can override duty limits by providing a reason
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Bases & Duty Types */}
        <Card className="opacity-0 animate-fade-in-up animate-fill-forwards" style={{ animationDelay: "150ms" }}>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-green-500/10">
                <Plane className="h-5 w-5 text-green-600 dark:text-green-400" />
              </div>
              <div>
                <CardTitle>Bases & Duty Types</CardTitle>
                <CardDescription>Configure available bases and duty type categories</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="bases" className="flex items-center gap-2">
                <Plane className="h-4 w-4 text-muted-foreground" />
                Bases
              </Label>
              <Input
                id="bases"
                value={basesStr}
                onChange={(e) => setBasesStr(e.target.value)}
                placeholder="COK, CCJ, MAA, BOM"
                className="font-mono"
              />
              <p className="text-xs text-muted-foreground">
                Comma-separated list of airport IATA codes (e.g., COK, CCJ, MAA)
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="dutyTypes" className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                Duty Types
              </Label>
              <Input
                id="dutyTypes"
                value={dutyTypesStr}
                onChange={(e) => setDutyTypesStr(e.target.value)}
                placeholder="flight, standby, off, rest, training"
                className="font-mono"
              />
              <p className="text-xs text-muted-foreground">
                Comma-separated list of duty type categories
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Save Button */}
        <div className="flex justify-end gap-3 opacity-0 animate-fade-in-up animate-fill-forwards" style={{ animationDelay: "200ms" }}>
          <Button
            type="submit"
            disabled={updateMutation.isPending}
            size="lg"
            className="gap-2 min-w-[140px]"
          >
            {updateMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                Save Settings
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
