import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { Duty } from "@/lib/models";
import { requireRole, apiError, apiSuccess } from "@/lib/api";
import { ROLES } from "@/lib/constants";

const AVIATIONSTACK_BASE = "https://api.aviationstack.com/v1";

type DutyDoc = {
  _id: unknown;
  metadata?: { flightNo?: string; origin?: string; destination?: string };
  start?: Date;
  end?: Date;
};

export async function GET(req: Request) {
  const { session, orgId, error } = await requireRole([
    ROLES.SUPER_ADMIN,
    ROLES.ORG_ADMIN,
    ROLES.SCHEDULER,
    ROLES.MANAGER,
    ROLES.CREW,
  ]);
  if (error) return error;
  if (!session?.user?.id) return apiError("Unauthorized", "UNAUTHORIZED", undefined, 401);
  const url = req.url ? new URL(req.url) : null;
  const scopeOrgId = session!.user.role === ROLES.SUPER_ADMIN && url?.searchParams.get("orgId")
    ? url.searchParams.get("orgId")
    : orgId;
  if (!scopeOrgId) return apiError("Org required", "FORBIDDEN", undefined, 403);

  const apiKey =
    process.env.AVIATIONSTACK_ACCESS_KEY ?? process.env.AVIATIONSTACK_API_KEY;

  try {
    await connectDB();
    const orgObj = new mongoose.Types.ObjectId(scopeOrgId);
    const userId = new mongoose.Types.ObjectId(session.user.id);
    const now = new Date();

    const dutyRaw = await Duty.findOne({
      orgId: orgObj,
      assignedUserIds: userId,
      type: "flight",
      start: { $lte: now },
      end: { $gte: now },
    })
      .sort({ start: -1 })
      .limit(1)
      .lean();
    const duty = dutyRaw as DutyDoc | null;

    if (!duty) {
      return apiSuccess({ currentFlight: null });
    }

    const dutyId = String(duty._id);
    const flightNo = duty.metadata?.flightNo?.toUpperCase().replace(/\s/g, "") ?? "";
    const origin = duty.metadata?.origin?.toUpperCase().slice(0, 3) ?? "";
    const destination = duty.metadata?.destination?.toUpperCase().slice(0, 3) ?? "";

    let liveData: {
      altitude?: number;
      speedHorizontal?: number;
      speedVertical?: number;
      direction?: number;
      latitude?: number;
      longitude?: number;
      updated?: string;
      isGround?: boolean;
    } | null = null;
    let flightIata = flightNo || "—";
    let flightNumber = "";
    let airlineName = "";
    let depIata = origin;
    let depAirport = "";
    let arrIata = destination;
    let arrAirport = "";
    let depScheduled = duty.start ? new Date(duty.start as Date).toISOString() : "";
    let arrScheduled = duty.end ? new Date(duty.end as Date).toISOString() : "";
    let depActual = "";
    let arrEstimated = "";
    let status = "scheduled";

    if (apiKey?.trim()) {
      const params = new URLSearchParams({
        access_key: apiKey,
        limit: "100",
      });
      if (origin) params.set("dep_iata", origin);
      const res = await fetch(`${AVIATIONSTACK_BASE}/flights?${params.toString()}`, {
        next: { revalidate: 30 },
      });
      const data = await res.json();

      if (!data.error && Array.isArray(data.data)) {
        const match = data.data.find((f: {
          flight?: { number?: string; iata?: string };
          airline?: { name?: string };
          departure?: { iata?: string; airport?: string; scheduled?: string; actual?: string };
          arrival?: { iata?: string; airport?: string; scheduled?: string; estimated?: string };
          flight_status?: string;
          live?: {
            altitude?: number;
            speed_horizontal?: number;
            speed_vertical?: number;
            direction?: number;
            latitude?: number;
            longitude?: number;
            updated?: string;
            is_ground?: boolean;
          };
        }) => {
          const dep = f.departure?.iata?.toUpperCase();
          const arr = f.arrival?.iata?.toUpperCase();
          const fiata = (f.flight?.iata ?? "").toUpperCase().replace(/\s/g, "");
          const fnum = f.flight?.number ?? "";
          const matchOrigin = !origin || dep === origin;
          const matchDest = !destination || arr === destination;
          const matchFlight = !flightNo || fiata.includes(flightNo) || flightNo.includes(fnum) || (flightNo && fiata.endsWith(flightNo));
          return matchOrigin && (matchDest || !destination) && (matchFlight || !flightNo);
        });

        if (match) {
          flightIata = match.flight?.iata ?? flightIata;
          flightNumber = match.flight?.number ?? "";
          airlineName = match.airline?.name ?? "";
          depIata = match.departure?.iata ?? depIata;
          depAirport = match.departure?.airport ?? "";
          arrIata = match.arrival?.iata ?? arrIata;
          arrAirport = match.arrival?.airport ?? "";
          depScheduled = match.departure?.scheduled ?? depScheduled;
          arrScheduled = match.arrival?.scheduled ?? arrScheduled;
          depActual = match.departure?.actual ?? "";
          arrEstimated = match.arrival?.estimated ?? "";
          status = match.flight_status ?? status;
          if (match.live && !match.live.is_ground) {
            liveData = {
              altitude: match.live.altitude,
              speedHorizontal: match.live.speed_horizontal,
              speedVertical: match.live.speed_vertical,
              direction: match.live.direction,
              latitude: match.live.latitude,
              longitude: match.live.longitude,
              updated: match.live.updated,
              isGround: match.live.is_ground,
            };
          }
        }
      }
    }

    return apiSuccess({
      currentFlight: {
        dutyId,
        flightIata,
        flightNumber,
        airlineName,
        depIata,
        depAirport,
        arrIata,
        arrAirport,
        depScheduled,
        arrScheduled,
        depActual,
        arrEstimated,
        status,
        live: liveData,
      },
    });
  } catch (e) {
    console.error("[dashboard/current-flight]", e);
    return apiError("Failed to load current flight", "INTERNAL_ERROR", undefined, 500);
  }
}
