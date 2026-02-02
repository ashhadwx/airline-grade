import { NextRequest } from "next/server";
import { requireAuth, apiError, apiSuccess } from "@/lib/api";

const GOOGLE_PLACES_API_BASE = "https://places.googleapis.com/v1/places:searchNearby";

export interface Hotel {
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

export async function GET(req: NextRequest) {
  const { session, error } = await requireAuth();
  if (error) return error;
  if (!session?.user?.id) return apiError("Unauthorized", "UNAUTHORIZED", undefined, 401);

  const latitude = req.nextUrl.searchParams.get("latitude");
  const longitude = req.nextUrl.searchParams.get("longitude");
  const radius = parseInt(req.nextUrl.searchParams.get("radius") || "5000", 10); // Default 5km

  if (!latitude || !longitude) {
    return apiError("latitude and longitude are required", "BAD_REQUEST", undefined, 400);
  }

  const apiKey = process.env.GOOGLE_MAPS_API_KEY?.trim();

  if (!apiKey) {
    return apiSuccess({
      hotels: [],
      error: "hotels_unconfigured",
      message: "Add GOOGLE_MAPS_API_KEY to .env.local to show nearby hotels.",
    });
  }

  try {
    const requestBody = {
      includedTypes: ["lodging"],
      maxResultCount: 10,
      locationRestriction: {
        circle: {
          center: {
            latitude: parseFloat(latitude),
            longitude: parseFloat(longitude),
          },
          radius: radius,
        },
      },
      rankPreference: "DISTANCE",
    };

    const res = await fetch(GOOGLE_PLACES_API_BASE, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress,places.rating,places.userRatingCount,places.priceLevel,places.websiteUri,places.googleMapsUri,places.photos",
      },
      body: JSON.stringify(requestBody),
      next: { revalidate: 3600 }, // Cache for 1 hour
    });

    if (!res.ok) {
      const text = await res.text();
      console.error("[hotels] Google Places API error:", res.status, text);

      if (res.status === 401 || res.status === 403) {
        return apiSuccess({
          hotels: [],
          error: "hotels_unauthorized",
          message: "",
        });
      }

      return apiSuccess({
        hotels: [],
        error: "hotels_fetch_failed",
        message: "Could not load hotels. Try again later.",
      });
    }

    const data = (await res.json()) as {
      places?: Array<{
        id?: string;
        displayName?: { text?: string; languageCode?: string };
        formattedAddress?: string;
        rating?: number;
        userRatingCount?: number;
        priceLevel?: string;
        websiteUri?: string;
        googleMapsUri?: string;
        photos?: Array<{
          name?: string;
          widthPx?: number;
          heightPx?: number;
          authorAttributions?: Array<{ displayName?: string; uri?: string; photoUri?: string }>;
        }>;
      }>;
    };

    const hotels: Hotel[] = (data.places ?? []).map((place) => {
      // Calculate distance (simple approximation)
      const lat1 = parseFloat(latitude);
      const lon1 = parseFloat(longitude);
      // Note: We don't have exact coordinates from the response, so we'll skip distance for now
      // In a real implementation, you'd need to include geometry in the field mask

      return {
        placeId: place.id ?? "",
        name: place.displayName?.text ?? "",
        address: place.formattedAddress,
        rating: place.rating,
        userRatingCount: place.userRatingCount,
        priceLevel: place.priceLevel, // PRICE_LEVEL_FREE, PRICE_LEVEL_INEXPENSIVE, PRICE_LEVEL_MODERATE, PRICE_LEVEL_EXPENSIVE, PRICE_LEVEL_VERY_EXPENSIVE
        websiteUri: place.websiteUri,
        googleMapsUri: place.googleMapsUri,
        photos: place.photos?.slice(0, 1).map((photo) => ({
          uri: photo.name
            ? `https://places.googleapis.com/v1/${photo.name}/media?maxHeightPx=400&maxWidthPx=400&key=${apiKey}`
            : "",
          width: photo.widthPx ?? 0,
          height: photo.heightPx ?? 0,
        })),
      };
    });

    return apiSuccess({ hotels });
  } catch (e) {
    console.error("[hotels]", e);
    return apiSuccess({
      hotels: [],
      error: "hotels_fetch_failed",
      message: "Could not load hotels. Try again later.",
    });
  }
}
