"use client";

import { useQuery } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Car, MapPin, AlertCircle, ExternalLink } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface UberProduct {
  productId: string;
  displayName: string;
  description: string;
  capacity: number;
  image?: string;
  priceDetails?: {
    base?: number;
    costPerDistance?: number;
    costPerMinute?: number;
    minimum?: number;
    cancellationFee?: number;
    currencyCode: string;
    distanceUnit: string;
    serviceFees: Array<{ name?: string; fee?: number }>;
  };
}

async function fetchUberProducts(latitude: number, longitude: number) {
  const res = await fetch(
    `/api/uber/products?latitude=${encodeURIComponent(latitude)}&longitude=${encodeURIComponent(longitude)}`
  );
  if (!res.ok) throw new Error("Failed to fetch Uber products");
  return res.json() as Promise<{
    products: UberProduct[];
    error?: string;
    message?: string;
  }>;
}

function formatPrice(amount: number | undefined, currencyCode: string): string {
  if (amount === undefined) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currencyCode,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function DashboardUber() {
  const [location, setLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [locationLoading, setLocationLoading] = useState(true);

  useEffect(() => {
    if (!navigator.geolocation) {
      setLocationError("Geolocation is not supported by your browser");
      setLocationLoading(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
        setLocationLoading(false);
      },
      (error) => {
        setLocationError(
          error.message === "User denied Geolocation"
            ? "Location access denied. Please enable location permissions to see Uber options."
            : "Unable to get your location. Please check your browser settings."
        );
        setLocationLoading(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 300000, // Cache for 5 minutes
      }
    );
  }, []);

  const { data, isLoading } = useQuery({
    queryKey: ["uber-products", location?.latitude, location?.longitude],
    queryFn: () => fetchUberProducts(location!.latitude, location!.longitude),
    enabled: !!location && !locationLoading,
    refetchOnWindowFocus: false,
  });

  const products = data?.products ?? [];
  const hasError = data?.error || locationError;
  
  // Hide component completely if unauthorized or unconfigured (don't show errors)
  if (data?.error === "uber_unauthorized" || data?.error === "uber_unconfigured") {
    return null;
  }

  if (locationLoading) {
    return (
      <Card className="border shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Car className="h-5 w-5 text-muted-foreground" />
            Uber Ride Options
          </CardTitle>
          <CardDescription>Available rides near your location</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-16 w-full rounded-lg" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  // Hide component if there's a configuration error (don't show errors to users)
  if (hasError && data?.error === "uber_unconfigured") {
    return null; // Don't render the component if not configured
  }

  if (hasError) {
    return (
      <Card className="border shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Car className="h-5 w-5 text-muted-foreground" />
            Uber Ride Options
          </CardTitle>
          <CardDescription>Available rides near your location</CardDescription>
        </CardHeader>
        <CardContent>
          <Alert variant={locationError ? "default" : "destructive"}>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              {locationError || data?.message || "Unable to load Uber products"}
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  if (products.length === 0) {
    return (
      <Card className="border shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Car className="h-5 w-5 text-muted-foreground" />
            Uber Ride Options
          </CardTitle>
          <CardDescription>Available rides near your location</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border border-dashed bg-muted/30 p-6 text-center">
            <Car className="mx-auto h-10 w-10 text-muted-foreground/60" />
            <p className="text-sm font-medium text-muted-foreground mt-2">No Uber products available</p>
            <p className="text-xs text-muted-foreground mt-0.5">Try again later or check your location</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border shadow-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Car className="h-5 w-5 text-muted-foreground" />
          Uber Ride Options
        </CardTitle>
        <CardDescription className="flex items-center gap-1">
          <MapPin className="h-3 w-3" />
          Available rides near your location
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {isLoading ? (
            <>
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-16 w-full rounded-lg" />
              ))}
            </>
          ) : (
            products.slice(0, 5).map((product) => (
              <div
                key={product.productId}
                className="flex items-start gap-4 rounded-lg border p-3 transition-colors hover:bg-muted/50 hover:border-primary/30"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Car className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{product.displayName}</p>
                  {product.description && (
                    <p className="text-xs text-muted-foreground mt-0.5">{product.description}</p>
                  )}
                  {product.priceDetails && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      {product.priceDetails.minimum !== undefined && (
                        <span>
                          From {formatPrice(product.priceDetails.minimum, product.priceDetails.currencyCode)}
                        </span>
                      )}
                      {product.capacity > 0 && <span>· {product.capacity} seats</span>}
                    </div>
                  )}
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  className="shrink-0"
                  onClick={() => {
                    window.open("https://m.uber.com/", "_blank", "noopener,noreferrer");
                  }}
                >
                  <ExternalLink className="h-4 w-4" />
                </Button>
              </div>
            ))
          )}
        </div>
        <Button
          variant="outline"
          size="sm"
          className="mt-4 w-full"
          onClick={() => {
            window.open("https://m.uber.com/", "_blank", "noopener,noreferrer");
          }}
        >
          Open Uber App
          <ExternalLink className="ml-2 h-4 w-4" />
        </Button>
      </CardContent>
    </Card>
  );
}
