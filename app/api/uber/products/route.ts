import { NextRequest } from "next/server";
import { requireAuth, apiError, apiSuccess } from "@/lib/api";

// Use sandbox API for testing, production API for live apps
const UBER_API_BASE = process.env.UBER_SANDBOX === "true" 
  ? "https://sandbox-api.uber.com/v1.2" 
  : "https://api.uber.com/v1.2";

export async function GET(req: NextRequest) {
  const { session, error } = await requireAuth();
  if (error) return error;
  if (!session?.user?.id) return apiError("Unauthorized", "UNAUTHORIZED", undefined, 401);

  const latitude = req.nextUrl.searchParams.get("latitude");
  const longitude = req.nextUrl.searchParams.get("longitude");

  if (!latitude || !longitude) {
    return apiError("latitude and longitude are required", "BAD_REQUEST", undefined, 400);
  }

  // Use Server Token (simpler, no OAuth required)
  const serverToken = process.env.UBER_SERVER_TOKEN;
  const useSandbox = process.env.UBER_SANDBOX === "true";

  if (!serverToken?.trim()) {
    return apiSuccess({
      products: [],
      error: "uber_unconfigured",
      message: "Add UBER_SERVER_TOKEN to .env.local to show Uber ride options.",
    });
  }

  try {
    const params = new URLSearchParams({
      latitude,
      longitude,
    });

    // Try sandbox first if enabled, fallback to production
    let apiBase = useSandbox 
      ? "https://sandbox-api.uber.com/v1.2" 
      : "https://api.uber.com/v1.2";

    let res = await fetch(`${apiBase}/products?${params.toString()}`, {
      headers: {
        Authorization: `Token ${serverToken}`,
        "Content-Type": "application/json",
      },
      next: { revalidate: 300 }, // Cache for 5 minutes
    });

    // If sandbox fails with 401, try production API (sandbox may not support Server Tokens)
    if (!res.ok && res.status === 401 && useSandbox) {
      console.log("[uber/products] Sandbox failed, trying production API...");
      apiBase = "https://api.uber.com/v1.2";
      res = await fetch(`${apiBase}/products?${params.toString()}`, {
        headers: {
          Authorization: `Token ${serverToken}`,
          "Content-Type": "application/json",
        },
        next: { revalidate: 300 },
      });
    }

    if (!res.ok) {
      const text = await res.text();
      console.error("[uber/products] Uber API error:", res.status, text);
      
      // Hide component gracefully on auth errors (don't show errors to users)
      if (res.status === 401) {
        return apiSuccess({
          products: [],
          error: "uber_unauthorized",
          message: "", // Empty message so component hides gracefully
        });
      }
      
      return apiSuccess({
        products: [],
        error: "uber_fetch_failed",
        message: "Could not load Uber products. Try again later.",
      });
    }

    const data = (await res.json()) as {
      products?: Array<{
        product_id?: string;
        display_name?: string;
        description?: string;
        capacity?: number;
        image?: string;
        price_details?: {
          base?: number;
          cost_per_distance?: number;
          cost_per_minute?: number;
          minimum?: number;
          cancellation_fee?: number;
          currency_code?: string;
          distance_unit?: string;
          service_fees?: Array<{ name?: string; fee?: number }>;
        };
      }>;
    };

    const products = (data.products ?? []).map((p) => ({
      productId: p.product_id ?? "",
      displayName: p.display_name ?? "",
      description: p.description ?? "",
      capacity: p.capacity ?? 0,
      image: p.image,
      priceDetails: p.price_details
        ? {
            base: p.price_details.base,
            costPerDistance: p.price_details.cost_per_distance,
            costPerMinute: p.price_details.cost_per_minute,
            minimum: p.price_details.minimum,
            cancellationFee: p.price_details.cancellation_fee,
            currencyCode: p.price_details.currency_code ?? "USD",
            distanceUnit: p.price_details.distance_unit ?? "mile",
            serviceFees: p.price_details.service_fees ?? [],
          }
        : undefined,
    }));

    return apiSuccess({ products });
  } catch (e) {
    console.error("[uber/products]", e);
    return apiSuccess({
      products: [],
      error: "uber_fetch_failed",
      message: "Could not load Uber products. Try again later.",
    });
  }
}
