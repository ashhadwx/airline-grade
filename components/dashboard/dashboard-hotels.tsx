"use client";

import { useQuery } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Hotel, MapPin, AlertCircle, ExternalLink, Star } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface HotelData {
  placeId: string;
  name: string;
  address?: string;
  rating?: number;
  userRatingCount?: number;
  priceLevel?: string;
  distance?: number;
  websiteUri?: string;
  googleMapsUri?: string;
  photos?: Array<{ uri: string; width: number; height: number }>;
}

async function fetchHotels(latitude: number, longitude: number) {
  const res = await fetch(
    `/api/hotels?latitude=${encodeURIComponent(latitude)}&longitude=${encodeURIComponent(longitude)}&radius=5000`
  );
  if (!res.ok) throw new Error("Failed to fetch hotels");
  return res.json() as Promise<{
    hotels: HotelData[];
    error?: string;
    message?: string;
  }>;
}

function formatPriceLevel(level: string | undefined): string {
  if (!level) return "";
  const levels: Record<string, string> = {
    PRICE_LEVEL_FREE: "Free",
    PRICE_LEVEL_INEXPENSIVE: "$",
    PRICE_LEVEL_MODERATE: "$$",
    PRICE_LEVEL_EXPENSIVE: "$$$",
    PRICE_LEVEL_VERY_EXPENSIVE: "$$$$",
  };
  return levels[level] || "";
}

function formatRating(rating: number | undefined): string {
  if (rating === undefined) return "";
  return rating.toFixed(1);
}

export function DashboardHotels() {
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
            ? "Location access denied. Please enable location permissions to see nearby hotels."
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
    queryKey: ["hotels", location?.latitude, location?.longitude],
    queryFn: () => fetchHotels(location!.latitude, location!.longitude),
    enabled: !!location && !locationLoading,
    refetchOnWindowFocus: false,
  });

  const hotels = data?.hotels ?? [];
  const hasError = data?.error || locationError;

  // Hide component completely if unauthorized or unconfigured (don't show errors)
  if (data?.error === "hotels_unauthorized" || data?.error === "hotels_unconfigured") {
    return null;
  }

  if (locationLoading) {
    return (
      <Card className="border shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Hotel className="h-5 w-5 text-muted-foreground" />
            Nearby Hotels
          </CardTitle>
          <CardDescription>Hotels near your location</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-20 w-full rounded-lg" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  // Hide component if there's a configuration error (don't show errors to users)
  if (hasError && data?.error === "hotels_unconfigured") {
    return null;
  }

  if (hasError) {
    return (
      <Card className="border shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Hotel className="h-5 w-5 text-muted-foreground" />
            Nearby Hotels
          </CardTitle>
          <CardDescription>Hotels near your location</CardDescription>
        </CardHeader>
        <CardContent>
          <Alert variant={locationError ? "default" : "destructive"}>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              {locationError || data?.message || "Unable to load hotels"}
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  if (hotels.length === 0) {
    return (
      <Card className="border shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Hotel className="h-5 w-5 text-muted-foreground" />
            Nearby Hotels
          </CardTitle>
          <CardDescription>Hotels near your location</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border border-dashed bg-muted/30 p-6 text-center">
            <Hotel className="mx-auto h-10 w-10 text-muted-foreground/60" />
            <p className="text-sm font-medium text-muted-foreground mt-2">No hotels found nearby</p>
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
          <Hotel className="h-5 w-5 text-muted-foreground" />
          Nearby Hotels
        </CardTitle>
        <CardDescription className="flex items-center gap-1">
          <MapPin className="h-3 w-3" />
          Hotels within 5km of your location
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {isLoading ? (
            <>
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-20 w-full rounded-lg" />
              ))}
            </>
          ) : (
            hotels.slice(0, 5).map((hotel) => (
              <div
                key={hotel.placeId}
                className="flex items-start gap-4 rounded-lg border p-3 transition-colors hover:bg-muted/50 hover:border-primary/30"
              >
                {hotel.photos && hotel.photos[0]?.uri ? (
                  <img
                    src={hotel.photos[0].uri}
                    alt={hotel.name}
                    className="h-16 w-16 shrink-0 rounded-lg object-cover"
                    loading="lazy"
                  />
                ) : (
                  <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Hotel className="h-6 w-6" />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-medium">{hotel.name}</p>
                    {hotel.priceLevel && (
                      <span className="text-xs font-medium text-muted-foreground shrink-0">
                        {formatPriceLevel(hotel.priceLevel)}
                      </span>
                    )}
                  </div>
                  {hotel.address && (
                    <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{hotel.address}</p>
                  )}
                  {hotel.rating !== undefined && (
                    <div className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                      <span className="font-medium">{formatRating(hotel.rating)}</span>
                      {hotel.userRatingCount !== undefined && hotel.userRatingCount > 0 && (
                        <span>({hotel.userRatingCount.toLocaleString()})</span>
                      )}
                    </div>
                  )}
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  className="shrink-0"
                  onClick={() => {
                    const url = hotel.googleMapsUri || hotel.websiteUri || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(hotel.name)}`;
                    window.open(url, "_blank", "noopener,noreferrer");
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
            if (location) {
              const url = `https://www.google.com/maps/search/hotels/@${location.latitude},${location.longitude},15z`;
              window.open(url, "_blank", "noopener,noreferrer");
            }
          }}
        >
          View All Hotels on Google Maps
          <ExternalLink className="ml-2 h-4 w-4" />
        </Button>
      </CardContent>
    </Card>
  );
}
