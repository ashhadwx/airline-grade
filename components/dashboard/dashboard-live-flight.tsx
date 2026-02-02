"use client";

import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { format, formatDistanceToNow } from "date-fns";
import { Plane, Gauge, Mountain, MapPin, Clock, ChevronRight, TrendingUp, Compass } from "lucide-react";
import Link from "next/link";

async function fetchCurrentFlight(orgId?: string | null) {
  const url = orgId ? `/api/dashboard/current-flight?orgId=${encodeURIComponent(orgId)}` : "/api/dashboard/current-flight";
  const res = await fetch(url);
  if (!res.ok) throw new Error("Failed to fetch");
  return res.json() as Promise<{
    currentFlight: {
      dutyId: string;
      flightIata: string;
      flightNumber: string;
      airlineName: string;
      depIata: string;
      depAirport: string;
      arrIata: string;
      arrAirport: string;
      depScheduled: string;
      arrScheduled: string;
      depActual: string;
      arrEstimated: string;
      status: string;
      live: {
        altitude?: number;
        speedHorizontal?: number;
        speedVertical?: number;
        direction?: number;
        latitude?: number;
        longitude?: number;
        updated?: string;
        isGround?: boolean;
      } | null;
    } | null;
  }>;
}

function metersToFeet(m: number | undefined): number | null {
  if (m == null || typeof m !== "number") return null;
  return Math.round(m * 3.28084);
}

/** Flight level from altitude in feet (e.g. 35000 ft → FL350) */
function toFlightLevel(ft: number | null): string | null {
  if (ft == null || !Number.isFinite(ft)) return null;
  return `FL${Math.round(ft / 100)}`;
}

/** Vertical speed: km/h → ft/min (approx). Aviationstack uses km/h. */
function verticalSpeedToFpm(kmh: number | undefined): number | null {
  if (kmh == null || typeof kmh !== "number") return null;
  return Math.round(kmh * 54.68);
}

function formatDuration(ms: number): string {
  if (ms < 0 || !Number.isFinite(ms)) return "—";
  const totalMins = Math.round(ms / 60_000);
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

function getStatusLabel(status: string): string {
  switch (status) {
    case "active":
      return "En route";
    case "landed":
      return "Landed";
    case "scheduled":
    default:
      return "Scheduled";
  }
}

export function DashboardLiveFlight() {
  const searchParams = useSearchParams();
  const orgId = searchParams.get("orgId");
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard-current-flight", orgId ?? ""],
    queryFn: () => fetchCurrentFlight(orgId),
    refetchInterval: 45_000,
    staleTime: 30_000,
  });

  const flight = data?.currentFlight ?? null;
  if (isLoading || !flight) return null;

  const depTime = flight.depActual || flight.depScheduled;
  const arrTime = flight.arrEstimated || flight.arrScheduled;
  const depMs = depTime ? new Date(depTime).getTime() : 0;
  const arrMs = arrTime ? new Date(arrTime).getTime() : 0;
  const now = Date.now();
  const isActive = flight.status === "active" && flight.live;
  const progress =
    arrMs > depMs && now >= depMs && now <= arrMs
      ? Math.min(100, Math.max(0, ((now - depMs) / (arrMs - depMs)) * 100))
      : now > arrMs
        ? 100
        : 0;

  const totalDurationMs = arrMs > depMs ? arrMs - depMs : 0;
  const elapsedMs = depMs > 0 && now >= depMs ? now - depMs : 0;
  const remainingMs = arrMs > 0 && now <= arrMs ? arrMs - now : 0;

  const altitudeFt = metersToFeet(flight.live?.altitude);
  const flightLevel = toFlightLevel(altitudeFt ?? null);
  const speedKnots =
    flight.live?.speedHorizontal != null
      ? Math.round(flight.live.speedHorizontal * 0.539957)
      : null;
  const speedKmh =
    flight.live?.speedHorizontal != null
      ? Math.round(flight.live.speedHorizontal)
      : null;
  const verticalFpm = verticalSpeedToFpm(flight.live?.speedVertical);
  const heading = flight.live?.direction != null && Number.isFinite(flight.live.direction)
    ? Math.round(flight.live.direction)
    : null;
  const hasPosition =
    flight.live?.latitude != null &&
    flight.live?.longitude != null &&
    Number.isFinite(flight.live.latitude) &&
    Number.isFinite(flight.live.longitude);

  return (
    <div
      className={`rounded-xl border overflow-hidden shadow-sm transition-all duration-300 ${
        isActive
          ? "bg-card border-primary/30 shadow-primary/5 shadow-lg"
          : "bg-card"
      }`}
    >
      {/* Header with gradient when live */}
      <div
        className={`relative border-b px-4 py-3 flex items-center justify-between overflow-hidden ${
          isActive
            ? "bg-gradient-to-r from-primary/15 via-primary/10 to-primary/5"
            : "bg-primary/10"
        }`}
      >
        {isActive && (
          <div
            className="absolute inset-0 opacity-30"
            style={{
              background:
                "linear-gradient(90deg, transparent, hsl(var(--primary) / 0.08), transparent)",
              backgroundSize: "200% 100%",
              animation: "live-flight-shimmer 3s ease-in-out infinite",
            }}
          />
        )}
        <div className="flex items-center gap-3 relative">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 text-primary shrink-0">
            <Plane className="h-5 w-5" />
          </div>
          <div>
            <p className="font-semibold text-foreground">Your current flight</p>
            <p className="text-xs text-muted-foreground">
              {getStatusLabel(flight.status)}
              {flight.live?.updated && (
                <span className="ml-1">
                  · Updated {formatDistanceToNow(new Date(flight.live.updated), { addSuffix: true })}
                </span>
              )}
            </p>
          </div>
          {isActive && (
            <span className="relative inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 animate-ping opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              Live
            </span>
          )}
        </div>
        <Link
          href="/roster"
          className="relative inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline shrink-0"
        >
          View roster
          <ChevronRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="p-4 space-y-5">
        {/* Flight identity & route */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <span className="font-mono text-xl font-bold tracking-tight">
            {flight.flightIata || flight.flightNumber || "—"}
          </span>
          {flight.airlineName && (
            <span className="text-sm text-muted-foreground">{flight.airlineName}</span>
          )}
          <span className="flex items-center gap-2 text-sm font-medium">
            <span className="rounded bg-muted px-2 py-0.5 font-mono">{flight.depIata || "—"}</span>
            <span className="text-muted-foreground">→</span>
            <span className="rounded bg-muted px-2 py-0.5 font-mono">{flight.arrIata || "—"}</span>
          </span>
        </div>
        {(flight.depAirport || flight.arrAirport) && (
          <p className="text-xs text-muted-foreground">
            {flight.depAirport && flight.arrAirport
              ? `${flight.depAirport} → ${flight.arrAirport}`
              : flight.depAirport || flight.arrAirport}
          </p>
        )}

        {/* Time details */}
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <Clock className="h-4 w-4 shrink-0" />
            <span>{depTime ? format(new Date(depTime), "HH:mm") : "—"} Dep</span>
          </div>
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <Clock className="h-4 w-4 shrink-0" />
            <span>{arrTime ? format(new Date(arrTime), "HH:mm") : "—"} ETA</span>
          </div>
          {totalDurationMs > 0 && (
            <span className="text-muted-foreground">
              Total {formatDuration(totalDurationMs)}
            </span>
          )}
          {depMs > 0 && now >= depMs && (
            <span className="text-foreground font-medium">
              {formatDuration(elapsedMs)} elapsed
            </span>
          )}
          {arrMs > 0 && now <= arrMs && remainingMs > 0 && (
            <span className="text-foreground font-medium">
              {formatDuration(remainingMs)} remaining
            </span>
          )}
        </div>

        {/* Timeline with moving plane */}
        <div className="space-y-2">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>{depTime ? format(new Date(depTime), "HH:mm") : "—"}</span>
            <span>{arrTime ? format(new Date(arrTime), "HH:mm") : "—"}</span>
          </div>
          <div className="relative h-3 rounded-full bg-muted overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-primary to-primary/80 transition-all duration-700 ease-out"
              style={{ width: `${progress}%` }}
            />
            {progress > 0 && progress < 100 && (
              <div
                className="absolute top-1/2 -translate-y-1/2 flex items-center justify-center w-6 h-6 rounded-full bg-primary text-primary-foreground shadow-md border-2 border-background transition-all duration-700 ease-out"
                style={{ left: `calc(${progress}% - 12px)` }}
              >
                <Plane className="h-3 w-3 rotate-90" />
              </div>
            )}
          </div>
        </div>

        {/* Live flight details: height, speed, altitude, vertical speed, heading, position */}
        {isActive && flight.live && (
          <div className="pt-3 border-t border-border/50 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Live flight details
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {/* Height / Altitude */}
              {(altitudeFt != null || flightLevel) && (
                <div
                  className="flex items-center gap-3 rounded-xl border bg-muted/30 p-3 transition-all hover:bg-muted/50 hover:border-primary/20"
                  style={{
                    animation: "live-flight-fade-up 0.4s ease-out forwards",
                    opacity: 0,
                    animationDelay: "0ms",
                    animationFillMode: "forwards",
                  }}
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
                    <Mountain className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-muted-foreground">Height / Altitude</p>
                    <p className="font-semibold tabular-nums text-sm">
                      {altitudeFt != null ? altitudeFt.toLocaleString() : "—"} ft
                    </p>
                    {flightLevel && (
                      <p className="text-xs text-muted-foreground font-mono">{flightLevel}</p>
                    )}
                  </div>
                </div>
              )}
              {/* Speed */}
              {(speedKnots != null || speedKmh != null) && (
                <div
                  className="flex items-center gap-3 rounded-xl border bg-muted/30 p-3 transition-all hover:bg-muted/50 hover:border-primary/20"
                  style={{
                    animation: "live-flight-fade-up 0.4s ease-out forwards",
                    opacity: 0,
                    animationDelay: "80ms",
                    animationFillMode: "forwards",
                  }}
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
                    <Gauge className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-muted-foreground">Speed</p>
                    <p className="font-semibold tabular-nums text-sm">
                      {speedKnots != null ? speedKnots : "—"} kts
                    </p>
                    {speedKmh != null && (
                      <p className="text-xs text-muted-foreground">{speedKmh} km/h</p>
                    )}
                  </div>
                </div>
              )}
              {/* Vertical speed (climb/descent) */}
              {verticalFpm != null && (
                <div
                  className="flex items-center gap-3 rounded-xl border bg-muted/30 p-3 transition-all hover:bg-muted/50 hover:border-primary/20"
                  style={{
                    animation: "live-flight-fade-up 0.4s ease-out forwards",
                    opacity: 0,
                    animationDelay: "160ms",
                    animationFillMode: "forwards",
                  }}
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
                    <TrendingUp
                      className={`h-5 w-5 ${verticalFpm < 0 ? "rotate-180" : ""}`}
                    />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-muted-foreground">Vertical speed</p>
                    <p className="font-semibold tabular-nums text-sm">
                      {verticalFpm >= 0 ? "+" : ""}{verticalFpm} ft/min
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {verticalFpm >= 0 ? "Climbing" : "Descending"}
                    </p>
                  </div>
                </div>
              )}
              {/* Heading */}
              {heading != null && (
                <div
                  className="flex items-center gap-3 rounded-xl border bg-muted/30 p-3 transition-all hover:bg-muted/50 hover:border-primary/20"
                  style={{
                    animation: "live-flight-fade-up 0.4s ease-out forwards",
                    opacity: 0,
                    animationDelay: "240ms",
                    animationFillMode: "forwards",
                  }}
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
                    <Compass
                      className="h-5 w-5"
                      style={{ transform: `rotate(${heading}deg)` }}
                    />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-muted-foreground">Heading</p>
                    <p className="font-semibold tabular-nums text-sm">{heading}°</p>
                    <p className="text-xs text-muted-foreground">True heading</p>
                  </div>
                </div>
              )}
            </div>
            {/* Position (full width) */}
            {hasPosition && (
              <div
                className="flex items-center gap-3 rounded-xl border bg-muted/30 p-3 transition-all hover:bg-muted/50 hover:border-primary/20"
                style={{
                  animation: "live-flight-fade-up 0.4s ease-out forwards",
                  opacity: 0,
                  animationDelay: "320ms",
                  animationFillMode: "forwards",
                }}
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
                  <MapPin className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-muted-foreground">Position (lat, long)</p>
                  <p className="font-mono text-sm tabular-nums">
                    {flight.live?.latitude?.toFixed(4)}°, {flight.live?.longitude?.toFixed(4)}°
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {flight.status === "landed" && (
          <p className="text-sm text-muted-foreground flex items-center gap-2">
            <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
            Flight landed
          </p>
        )}
      </div>
    </div>
  );
}
