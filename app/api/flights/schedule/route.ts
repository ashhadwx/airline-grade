import { NextRequest } from "next/server";
import { requireAuth, apiError, apiSuccess } from "@/lib/api";

/**
 * SearchAPI Google Flights API (100 free requests, no credit card required).
 * Provides comprehensive flight data from Google Flights.
 * Docs: https://www.searchapi.io/docs/google-flights-api
 */
const SEARCHAPI_BASE = "https://www.searchapi.io/api/v1/search";

export interface ScheduleFlightItem {
  flightIata: string;
  flightNumber: string;
  airlineName: string;
  depIata: string;
  depAirport: string;
  depScheduled: string;
  arrIata: string;
  arrAirport: string;
  arrScheduled: string;
  status?: string;
}

type GoogleFlightsResponse = {
  best_flights?: Array<{
    flights: Array<{
      departure_airport: { id: string; name: string; date: string; time: string };
      arrival_airport: { id: string; name: string; date: string; time: string };
      airline: string;
      flight_number: string;
      duration: number;
      airplane?: string;
    }>;
    total_duration?: number;
    price?: number;
  }>;
  error?: string;
};

/** Normalize time to full ISO on the given date. Handles "HH:mm", "HH:mm:ss", or full ISO. */
function toScheduledIso(date: string, time: string | undefined): string {
  if (!time || !time.trim()) return "";
  const t = time.trim();
  if (t.includes("T")) {
    const iso = t.slice(0, 19).replace(" ", "T");
    return iso.length >= 19 ? iso : t;
  }
  const [h, m, s] = t.split(":");
  const hour = h?.padStart(2, "0") ?? "00";
  const min = m?.padStart(2, "0") ?? "00";
  const sec = (s ?? "00").padStart(2, "0");
  return `${date}T${hour}:${min}:${sec}`;
}

export async function GET(req: NextRequest) {
  const { session, error } = await requireAuth();
  if (error) return error;
  if (!session) return apiError("Unauthorized", "UNAUTHORIZED", undefined, 401);

  const apiKey = process.env.SEARCHAPI_API_KEY?.trim();
  if (!apiKey) {
    return apiSuccess({
      flights: [],
      error: "flights_unconfigured",
      message:
        "Add SEARCHAPI_API_KEY to .env.local to search flights. Get 100 free requests at https://www.searchapi.io/users/sign_up",
    });
  }

  const { searchParams } = req.nextUrl;
  const date = searchParams.get("date");
  const depIata = searchParams.get("dep_iata")?.toUpperCase().trim() || "";
  const arrIata = searchParams.get("arr_iata")?.toUpperCase().trim() || "";
  const limit = Math.min(parseInt(searchParams.get("limit") || "30", 10), 100);

  if (!date) {
    return apiError("Missing date", "VALIDATION_ERROR", undefined, 400);
  }

  const dateMatch = date.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!dateMatch) {
    return apiError("Date must be YYYY-MM-DD", "VALIDATION_ERROR", undefined, 400);
  }

  if (!depIata && !arrIata) {
    return apiSuccess({
      flights: [],
      error: "flights_airport_required",
      message: "Enter a departure or arrival airport (IATA code, e.g. JFK or LHR) to search flights.",
    });
  }

  try {
    const params = new URLSearchParams({
      api_key: apiKey,
      engine: "google_flights",
      flight_type: "one_way",
      outbound_date: date,
    });

    if (depIata) params.set("departure_id", depIata);
    if (arrIata) params.set("arrival_id", arrIata);

    const url = `${SEARCHAPI_BASE}?${params.toString()}`;
    const res = await fetch(url, { next: { revalidate: 300 } });
    const data = (await res.json()) as GoogleFlightsResponse;

    if (!res.ok) {
      return apiSuccess({
        flights: [],
        error: "flights_fetch_failed",
        message: data.error ?? "Could not fetch flights. Check your API key and try again.",
      });
    }

    if (data.error) {
      return apiSuccess({
        flights: [],
        error: "flights_fetch_failed",
        message: data.error,
      });
    }

    const bestFlights = data.best_flights ?? [];
    const allFlights: ScheduleFlightItem[] = [];

    for (const flightGroup of bestFlights.slice(0, limit)) {
      for (const flight of flightGroup.flights ?? []) {
        const depAirport = flight.departure_airport;
        const arrAirport = flight.arrival_airport;
        const depDate = depAirport.date || date;
        const arrDate = arrAirport.date || date;

        allFlights.push({
          flightIata: flight.flight_number?.replace(/\s+/g, "") || "—",
          flightNumber: flight.flight_number?.split(/\s+/)[1] || "",
          airlineName: flight.airline || "—",
          depIata: depAirport.id.toUpperCase(),
          depAirport: depAirport.name || depAirport.id,
          depScheduled: toScheduledIso(depDate, depAirport.time),
          arrIata: arrAirport.id.toUpperCase(),
          arrAirport: arrAirport.name || arrAirport.id,
          arrScheduled: toScheduledIso(arrDate, arrAirport.time),
        });
      }
    }

    let filtered = allFlights;
    if (depIata && arrIata) {
      filtered = allFlights.filter(
        (f) => f.depIata === depIata && f.arrIata === arrIata
      );
    } else if (depIata) {
      filtered = allFlights.filter((f) => f.depIata === depIata);
    } else if (arrIata) {
      filtered = allFlights.filter((f) => f.arrIata === arrIata);
    }

    return apiSuccess({
      flights: filtered.slice(0, limit),
      message:
        filtered.length > 0
          ? `Found ${filtered.length} scheduled flight(s) for ${date}.`
          : "No flights found for this date and airport. Try another date or airport.",
    });
  } catch (e) {
    console.error("[flights/schedule]", e);
    return apiSuccess({
      flights: [],
      error: "flights_fetch_failed",
      message: "Could not fetch flights. Try again or use manual entry.",
    });
  }
}
