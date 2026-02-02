"use client";

import { useState, useEffect } from "react";

// Razorpay type declaration
declare global {
  interface Window {
    Razorpay: new (options: {
      key: string;
      amount: number;
      currency: string;
      name: string;
      description: string;
      order_id: string;
      handler: (response: unknown) => void;
      prefill?: {
        email?: string;
        name?: string;
      };
      theme?: {
        color: string;
      };
    }) => {
      open: () => void;
    };
  }
}
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { ROLES } from "@/lib/constants";
import {
  CreditCard,
  Check,
  X,
  Calendar,
  Loader2,
  AlertCircle,
  Building2,
  DollarSign,
  Info,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { format } from "date-fns";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import type { SubscriptionPlan, SubscriptionBillingPeriod, PaymentGateway } from "@/lib/models/Subscription";
import {
  getPlanTier,
  getBillingPeriodTier,
} from "@/lib/subscriptions/pricing";

interface SubscriptionData {
  _id: string;
  plan: SubscriptionPlan;
  billingPeriod: SubscriptionBillingPeriod;
  status: string;
  paymentGateway: PaymentGateway;
  amount: number;
  currency: string;
  startDate: string;
  endDate: string;
  cancelledAt?: string;
}

interface PlanData {
  plan: SubscriptionPlan;
  name: string;
  description: string;
  features: string[];
  pricing: Record<SubscriptionBillingPeriod, { amount: number; currency: string }>;
}

async function fetchSubscriptions(orgId?: string | null) {
  const url = orgId ? `/api/subscriptions?orgId=${encodeURIComponent(orgId)}` : "/api/subscriptions";
  const res = await fetch(url);
  if (!res.ok) throw new Error("Failed to fetch subscriptions");
  return res.json() as Promise<{ subscriptions: SubscriptionData[] }>;
}

async function fetchPlans() {
  const res = await fetch("/api/subscriptions", { method: "OPTIONS" });
  if (!res.ok) throw new Error("Failed to fetch plans");
  return res.json() as Promise<{ plans: PlanData[] }>;
}

async function createSubscription(
  plan: SubscriptionPlan,
  billingPeriod: SubscriptionBillingPeriod,
  paymentGateway: PaymentGateway,
  orgId?: string | null
) {
  const url = orgId ? `/api/subscriptions?orgId=${encodeURIComponent(orgId)}` : "/api/subscriptions";
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ plan, billingPeriod, paymentGateway }),
  });
  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.error?.message || "Failed to create subscription");
  }
  return res.json();
}

async function cancelSubscription(subscriptionId: string, orgId?: string | null) {
  const url = orgId
    ? `/api/subscriptions/${subscriptionId}?orgId=${encodeURIComponent(orgId)}`
    : `/api/subscriptions/${subscriptionId}`;
  const res = await fetch(url, { method: "DELETE" });
  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.error?.message || "Failed to cancel subscription");
  }
  return res.json();
}

async function fetchOrganizations() {
  const res = await fetch("/api/organizations");
  if (!res.ok) throw new Error("Failed to fetch organizations");
  return res.json() as Promise<{ _id: string; name: string; code: string }[]>;
}

function formatAmount(amount: number, currency: string): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount / 100); // Convert from paise/cents to main currency unit
}

export default function SubscriptionsPage() {
  const { data: session } = useSession();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const isSuperAdmin = session?.user?.role === ROLES.SUPER_ADMIN;
  const [selectedOrgId, setSelectedOrgId] = useState<string>("");
  const [selectedPlan, setSelectedPlan] = useState<{
    plan: SubscriptionPlan;
    billingPeriod: SubscriptionBillingPeriod;
    paymentGateway: PaymentGateway;
  } | null>(null);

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

  const { data: subscriptionsData, isLoading: subscriptionsLoading } = useQuery({
    queryKey: ["subscriptions", effectiveOrgId ?? "session"],
    queryFn: () => fetchSubscriptions(effectiveOrgId),
  });

  const { data: plansData, isLoading: plansLoading } = useQuery({
    queryKey: ["subscription-plans"],
    queryFn: fetchPlans,
  });

  const createMutation = useMutation({
    mutationFn: ({
      plan,
      billingPeriod,
      paymentGateway,
    }: {
      plan: SubscriptionPlan;
      billingPeriod: SubscriptionBillingPeriod;
      paymentGateway: PaymentGateway;
    }) => createSubscription(plan, billingPeriod, paymentGateway, effectiveOrgId),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["subscriptions"] });
      toast({
        title: "Subscription created",
        description: "Redirecting to payment...",
      });
      
      // Handle payment redirect based on gateway
      if (data.payment?.redirectUrl) {
        window.location.href = data.payment.redirectUrl;
      } else if (data.payment?.orderId) {
        // Razorpay - load checkout script
        const script = document.createElement("script");
        script.src = "https://checkout.razorpay.com/v1/checkout.js";
        script.onload = () => {
          const options = {
            key: data.payment.keyId,
            amount: data.subscription.amount,
            currency: data.subscription.currency,
            name: "Airline Grade",
            description: `${data.subscription.plan} - ${data.subscription.billingPeriod}`,
            order_id: data.payment.orderId,
            handler: function (response: unknown) {
              toast({
                title: "Payment successful",
                description: "Your subscription is now active.",
              });
              queryClient.invalidateQueries({ queryKey: ["subscriptions"] });
            },
            prefill: {
              email: session?.user?.email || "",
              name: session?.user?.name || "",
            },
            theme: {
              color: "#2563eb",
            },
          };
          // @ts-ignore - Razorpay global
          const razorpay = new window.Razorpay(options);
          razorpay.open();
        };
        document.body.appendChild(script);
      } else if (data.payment?.clientSecret) {
        // Stripe - redirect to Stripe checkout (would need Stripe.js integration)
        toast({
          title: "Stripe payment",
          description: "Stripe integration requires Stripe.js setup.",
        });
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (subscriptionId: string) => cancelSubscription(subscriptionId, effectiveOrgId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["subscriptions"] });
      toast({
        title: "Subscription cancelled",
        description: "Your subscription has been cancelled.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Get active subscription (only one should be active at a time)
  const activeSubscription = subscriptionsData?.subscriptions?.find((s) => s.status === "active");
  // Get all subscriptions sorted by creation date (newest first)
  const allSubscriptions = subscriptionsData?.subscriptions || [];
  const plans = plansData?.plans || [];

  // Helper functions to check if plan/billing period should be disabled
  const isPlanDisabled = (planType: SubscriptionPlan): boolean => {
    if (!activeSubscription) return false;
    const activePlan = activeSubscription.plan;
    // Disable if current plan is higher tier
    return getPlanTier(activePlan) > getPlanTier(planType);
  };

  const isBillingPeriodDisabled = (
    planType: SubscriptionPlan,
    period: SubscriptionBillingPeriod
  ): boolean => {
    if (!activeSubscription) return false;
    const activePlan = activeSubscription.plan;
    const activePeriod = activeSubscription.billingPeriod;
    
    // Only check billing period if it's the same plan or a lower tier plan
    if (getPlanTier(activePlan) > getPlanTier(planType)) {
      return true; // Plan itself is disabled
    }
    
    // If same plan, disable shorter billing periods
    if (activePlan === planType) {
      return getBillingPeriodTier(activePeriod) > getBillingPeriodTier(period);
    }
    
    return false;
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Subscriptions</h1>
          <p className="text-muted-foreground mt-2">
            Manage your organization's subscription and billing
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

      {/* Current Subscription */}
      {subscriptionsLoading ? (
        <Card>
          <CardHeader>
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-4 w-64 mt-2" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-20 w-full" />
          </CardContent>
        </Card>
      ) : activeSubscription ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5" />
              Current Subscription
            </CardTitle>
            <CardDescription>Your active subscription details</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold text-lg capitalize">{activeSubscription.plan} Plan</p>
                <p className="text-sm text-muted-foreground capitalize">
                  {activeSubscription.billingPeriod} billing
                </p>
              </div>
              <Badge variant={activeSubscription.status === "active" ? "default" : "secondary"}>
                {activeSubscription.status}
              </Badge>
            </div>
            <div className="grid grid-cols-2 gap-4 pt-4 border-t">
              <div>
                <p className="text-sm text-muted-foreground">Amount</p>
                <p className="font-semibold">
                  {formatAmount(activeSubscription.amount, activeSubscription.currency)}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Expires</p>
                <p className="font-semibold">
                  {format(new Date(activeSubscription.endDate), "MMM d, yyyy")}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Payment Gateway</p>
                <p className="font-semibold capitalize">{activeSubscription.paymentGateway}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Started</p>
                <p className="font-semibold">
                  {format(new Date(activeSubscription.startDate), "MMM d, yyyy")}
                </p>
              </div>
            </div>
            {activeSubscription.status === "active" && (
              <Button
                variant="destructive"
                onClick={() => {
                  if (confirm("Are you sure you want to cancel this subscription?")) {
                    cancelMutation.mutate(activeSubscription._id);
                  }
                }}
                disabled={cancelMutation.isPending}
              >
                {cancelMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Cancelling...
                  </>
                ) : (
                  <>
                    <X className="mr-2 h-4 w-4" />
                    Cancel Subscription
                  </>
                )}
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            No active subscription found. Please select a plan below to get started.
          </AlertDescription>
        </Alert>
      )}

      {/* Available Plans */}
      <div>
        <div className="flex items-start justify-between mb-4">
          <h2 className="text-2xl font-semibold tracking-tight">Available Plans</h2>
          {activeSubscription && (
            <Alert className="max-w-md">
              <Info className="h-4 w-4" />
              <AlertDescription className="text-xs">
                You can only upgrade to higher-tier plans or longer billing periods. Lower tiers and shorter periods are disabled.
              </AlertDescription>
            </Alert>
          )}
        </div>
        {plansLoading ? (
          <div className="grid gap-6 md:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <Card key={i}>
                <CardHeader>
                  <Skeleton className="h-6 w-32" />
                  <Skeleton className="h-4 w-48 mt-2" />
                </CardHeader>
                <CardContent>
                  <Skeleton className="h-32 w-full" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-3">
            {plans.map((plan) => {
              const planDisabled = isPlanDisabled(plan.plan);
              return (
                <Card
                  key={plan.plan}
                  className={`relative ${planDisabled ? "opacity-60" : ""}`}
                >
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle>{plan.name}</CardTitle>
                        <CardDescription>{plan.description}</CardDescription>
                      </div>
                      {planDisabled && (
                        <Badge variant="secondary" className="text-xs">
                          Unavailable
                        </Badge>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      <p className="text-sm font-medium">Billing Period</p>
                      <div className="flex gap-2">
                        {(["weekly", "monthly", "yearly"] as SubscriptionBillingPeriod[]).map((period) => {
                          const periodDisabled = isBillingPeriodDisabled(plan.plan, period);
                          return (
                            <Button
                              key={period}
                              variant={
                                selectedPlan?.plan === plan.plan && selectedPlan?.billingPeriod === period
                                  ? "default"
                                  : "outline"
                              }
                              size="sm"
                              disabled={planDisabled || periodDisabled}
                              onClick={() =>
                                setSelectedPlan({
                                  plan: plan.plan,
                                  billingPeriod: period,
                                  paymentGateway: "razorpay",
                                })
                              }
                              title={
                                planDisabled
                                  ? `This plan is disabled because you have an active ${activeSubscription?.plan} plan`
                                  : periodDisabled
                                  ? `This billing period is disabled because you have an active ${activeSubscription?.billingPeriod} billing`
                                  : undefined
                              }
                            >
                              {period.charAt(0).toUpperCase() + period.slice(1)}
                            </Button>
                          );
                        })}
                      </div>
                    </div>
                    {selectedPlan?.plan === plan.plan && (
                    <div className="space-y-2 pt-2 border-t">
                      <p className="text-2xl font-bold">
                        {formatAmount(
                          plan.pricing[selectedPlan.billingPeriod].amount,
                          plan.pricing[selectedPlan.billingPeriod].currency
                        )}
                        <span className="text-sm font-normal text-muted-foreground">
                          /{selectedPlan.billingPeriod === "weekly" ? "week" : selectedPlan.billingPeriod === "monthly" ? "month" : "year"}
                        </span>
                      </p>
                      <div className="space-y-2">
                        <p className="text-sm font-medium">Payment Gateway</p>
                        <div className="flex gap-2">
                          {(["razorpay", "stripe", "phonepe"] as PaymentGateway[]).map((gateway) => (
                            <Button
                              key={gateway}
                              variant={selectedPlan.paymentGateway === gateway ? "default" : "outline"}
                              size="sm"
                              onClick={() => setSelectedPlan({ ...selectedPlan, paymentGateway: gateway })}
                            >
                              {gateway.charAt(0).toUpperCase() + gateway.slice(1)}
                            </Button>
                          ))}
                        </div>
                      </div>
                      <Button
                        className="w-full mt-4"
                        onClick={() => {
                          if (selectedPlan) {
                            createMutation.mutate(selectedPlan);
                          }
                        }}
                        disabled={createMutation.isPending || planDisabled || isBillingPeriodDisabled(plan.plan, selectedPlan.billingPeriod)}
                      >
                        {createMutation.isPending ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Processing...
                          </>
                        ) : (
                          <>
                            <CreditCard className="mr-2 h-4 w-4" />
                            Subscribe Now
                          </>
                        )}
                      </Button>
                    </div>
                  )}
                  <div className="space-y-2 pt-2">
                    <p className="text-sm font-medium">Features</p>
                    <ul className="space-y-1 text-sm">
                      {plan.features.map((feature, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <Check className="h-4 w-4 text-green-500 mt-0.5 shrink-0" />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </CardContent>
              </Card>
            );
            })}
          </div>
        )}
      </div>

      {/* Subscription History */}
      {allSubscriptions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Subscription History</CardTitle>
            <CardDescription>
              All subscriptions for this organization. Only one subscription can be active at a time.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {allSubscriptions.map((sub) => {
                const isActive = sub.status === "active";
                const isExpired = sub.status === "expired" || sub.status === "cancelled";
                return (
                  <div
                    key={sub._id}
                    className={`flex items-center justify-between p-4 border rounded-lg transition-colors ${
                      isActive
                        ? "border-primary/30 bg-primary/5"
                        : isExpired
                        ? "opacity-60"
                        : ""
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <Building2
                        className={`h-5 w-5 ${
                          isActive ? "text-primary" : "text-muted-foreground"
                        }`}
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-medium capitalize">
                            {sub.plan} Plan - {sub.billingPeriod}
                          </p>
                          {isActive && (
                            <Badge variant="default" className="text-xs">
                              Current
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {format(new Date(sub.startDate), "MMM d, yyyy")} -{" "}
                          {format(new Date(sub.endDate), "MMM d, yyyy")}
                        </p>
                        {isExpired && sub.cancelledAt && (
                          <p className="text-xs text-muted-foreground mt-1">
                            Cancelled on {format(new Date(sub.cancelledAt), "MMM d, yyyy")}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <Badge
                        variant={
                          isActive
                            ? "default"
                            : isExpired
                            ? "secondary"
                            : "outline"
                        }
                      >
                        {isActive ? (
                          <>
                            <Check className="mr-1 h-3 w-3" />
                            Active
                          </>
                        ) : (
                          sub.status.charAt(0).toUpperCase() + sub.status.slice(1)
                        )}
                      </Badge>
                      <p className="font-semibold">
                        {formatAmount(sub.amount, sub.currency)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
            {activeSubscription && allSubscriptions.filter((s) => s.status !== "active").length > 0 && (
              <Alert className="mt-4">
                <Info className="h-4 w-4" />
                <AlertDescription>
                  When a new subscription becomes active, all previous subscriptions are automatically deactivated.
                  Only one subscription can be active at a time per organization.
                </AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
