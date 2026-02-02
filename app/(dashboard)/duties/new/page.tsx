"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { dutyCreateSchema, type DutyCreateInput } from "@/lib/validations/duty";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import Link from "next/link";
import {
  Plane,
  Search,
  Calendar,
  ArrowRight,
  Loader2,
  ArrowLeft,
  MapPin,
  Clock,
  ClipboardList,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { differenceInMinutes } from "date-fns";

type ScheduleFlight = {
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
};

function toDatetimeLocal(iso: string): string {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    const h = String(d.getHours()).padStart(2, "0");
    const min = String(d.getMinutes()).padStart(2, "0");
    return `${y}-${m}-${day}T${h}:${min}`;
  } catch {
    return iso.slice(0, 16);
  }
}

function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

const DEFAULT_DUTY_TYPES = ["flight", "standby", "off", "rest", "training"];

const DUTY_TYPE_LABELS: Record<string, string> = {
  flight: "Flight",
  standby: "Standby",
  off: "Off",
  rest: "Rest",
  training: "Training",
};

async function fetchFlights(date: string, depIata: string, arrIata: string) {
  const params = new URLSearchParams({ date });
  if (depIata) params.set("dep_iata", depIata);
  if (arrIata) params.set("arr_iata", arrIata);
  params.set("limit", "30");
  const res = await fetch(`/api/flights/schedule?${params.toString()}`);
  if (!res.ok) throw new Error("Failed to fetch flights");
  return res.json() as Promise<{
    flights: ScheduleFlight[];
    error?: string;
    message?: string;
  }>;
}

async function fetchSettings() {
  const res = await fetch("/api/settings");
  if (!res.ok) throw new Error("Failed to fetch settings");
  return res.json() as Promise<{ settings?: { bases?: string[]; dutyTypes?: string[] } }>;
}

export default function NewDutyPage() {
  const router = useRouter();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchDate, setSearchDate] = useState(() => {
    const d = new Date();
    return d.toISOString().slice(0, 10);
  });
  const [searchDep, setSearchDep] = useState("");
  const [searchArr, setSearchArr] = useState("");
  const [runSearch, setRunSearch] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    control,
    formState: { errors },
  } = useForm<DutyCreateInput>({
    resolver: zodResolver(dutyCreateSchema),
    defaultValues: { type: "flight", base: "" },
  });

  const watchedType = watch("type");
  const watchedStart = watch("start");
  const watchedEnd = watch("end");
  const durationMins =
    watchedStart && watchedEnd
      ? differenceInMinutes(new Date(watchedEnd), new Date(watchedStart))
      : null;

  const { data: settings } = useQuery({
    queryKey: ["settings"],
    queryFn: fetchSettings,
  });

  const dutyTypes = (settings?.settings?.dutyTypes?.length
    ? settings.settings.dutyTypes
    : DEFAULT_DUTY_TYPES) as string[];
  const bases = settings?.settings?.bases ?? [];

  const flightsQuery = useQuery({
    queryKey: ["flights-schedule", searchDate, searchDep, searchArr],
    queryFn: () => fetchFlights(searchDate, searchDep, searchArr),
    enabled: runSearch,
    staleTime: 60_000,
  });

  const createMutation = useMutation({
    mutationFn: async (data: DutyCreateInput) => {
      const res = await fetch("/api/duties", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...data,
          start: new Date(data.start).toISOString(),
          end: new Date(data.end).toISOString(),
        }),
      });
      if (!res.ok) {
        const j = await res.json();
        const errorMsg = j?.error?.message || j?.error?.details?.message || "Failed to create duty";
        const error = new Error(errorMsg);
        (error as any).status = res.status;
        (error as any).details = j?.error?.details;
        throw error;
      }
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["duties"] });
      toast({ title: "Duty created" });
      router.push(`/duties/${data._id}`);
    },
    onError: (e: Error & { status?: number; details?: { existingDutyId?: string } }) => {
      const isDuplicate = e.status === 409;
      const existingId = e.details?.existingDutyId;
      
      toast({
        title: isDuplicate ? "Duplicate flight duty" : "Error",
        description: isDuplicate && existingId
          ? `${e.message} The existing duty ID is ${existingId.slice(-8)}.`
          : e.message,
        variant: "destructive",
      });
      
      // Navigate to existing duty if duplicate
      if (isDuplicate && existingId) {
        setTimeout(() => {
          router.push(`/duties/${existingId}`);
        }, 2000);
      }
    },
  });

  const flights = flightsQuery.data?.flights ?? [];
  const flightsError = flightsQuery.data?.error;
  const flightsMessage = flightsQuery.data?.message;
  const hasFlightsApi = !flightsError || flightsError !== "flights_unconfigured";

  function fillFromFlight(flight: ScheduleFlight) {
    setValue("type", "flight");
    setValue("start", toDatetimeLocal(flight.depScheduled) as unknown as Date);
    setValue("end", toDatetimeLocal(flight.arrScheduled) as unknown as Date);
    setValue("metadata.flightNo", flight.flightIata || flight.flightNumber);
    setValue("metadata.origin", flight.depIata || flight.depAirport);
    setValue("metadata.destination", flight.arrIata || flight.arrAirport);
    setValue("base", flight.depIata || "");
    toast({ title: "Flight details filled", description: "Review and click Create duty." });
  }

  return (
    <div className="max-w-3xl space-y-6">
      {/* Back + header */}
      <div className="opacity-0 animate-fade-in-up animate-fill-forwards">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/duties" className="gap-1.5 mb-4">
            <ArrowLeft className="h-4 w-4" />
            Duties
          </Link>
        </Button>
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Plane className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">New duty</h1>
            <p className="text-muted-foreground mt-0.5">
              Search real flights by date or enter duty details manually.
            </p>
          </div>
        </div>
      </div>

      {/* Search flights */}
      <Card className="overflow-hidden border shadow-sm opacity-0 animate-fade-in-up animate-fill-forwards" style={{ animationDelay: "50ms" }}>
        <div className="h-1 w-full bg-primary/50" />
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Search className="h-5 w-5 text-primary" />
            Search flights by date
          </CardTitle>
          <CardDescription>
            {hasFlightsApi
              ? "Enter date and at least one airport (IATA, e.g. JFK, LHR). Powered by Google Flights via SearchAPI."
              : "Add SEARCHAPI_API_KEY in .env.local to search flights. Get 100 free requests at searchapi.io."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-2">
              <Label htmlFor="search-date">Date</Label>
              <Input
                id="search-date"
                type="date"
                value={searchDate}
                onChange={(e) => setSearchDate(e.target.value)}
                className="w-full"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="search-dep">Departure (IATA)</Label>
              <Input
                id="search-dep"
                placeholder="e.g. JFK"
                value={searchDep}
                onChange={(e) => setSearchDep(e.target.value.toUpperCase().slice(0, 3))}
                className="w-full uppercase"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="search-arr">Arrival (IATA)</Label>
              <Input
                id="search-arr"
                placeholder="e.g. LHR"
                value={searchArr}
                onChange={(e) => setSearchArr(e.target.value.toUpperCase().slice(0, 3))}
                className="w-full uppercase"
              />
            </div>
            <div className="flex items-end">
              <Button
                type="button"
                onClick={() => setRunSearch(true)}
                disabled={flightsQuery.isFetching || !hasFlightsApi || (!searchDep && !searchArr)}
                className="gap-2 w-full sm:w-auto"
                title={!searchDep && !searchArr ? "Enter departure or arrival airport" : undefined}
              >
                {flightsQuery.isFetching ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
                Search
              </Button>
            </div>
          </div>

          {runSearch && hasFlightsApi && (
            <div className="rounded-lg border bg-muted/30 pt-3">
              {flightsQuery.isFetching && (
                <div className="space-y-2 p-4">
                  <Skeleton className="h-16 w-full rounded-lg" />
                  <Skeleton className="h-16 w-full rounded-lg" />
                  <Skeleton className="h-16 w-full rounded-lg" />
                </div>
              )}
              {!flightsQuery.isFetching && flightsQuery.data && (
                <div className="space-y-1 p-2 max-h-72 overflow-y-auto">
                  {flightsMessage && (
                    <p className="text-sm text-muted-foreground px-2 pb-2">{flightsMessage}</p>
                  )}
                  {flights.length === 0 && (
                    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-10 px-4 text-center">
                      <Plane className="h-10 w-10 text-muted-foreground/50 mb-2" />
                      <p className="text-sm text-muted-foreground">No flights found for this date.</p>
                      <p className="text-xs text-muted-foreground mt-0.5">Enter details manually below.</p>
                    </div>
                  )}
                  {flights.length > 0 &&
                    flights.map((f, i) => (
                      <div
                        key={`${f.flightIata}-${f.depScheduled}-${i}`}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-3 transition-colors hover:border-primary/30 hover:bg-primary/5"
                      >
                        <div className="flex flex-wrap items-center gap-4 min-w-0 flex-1">
                          <span className="font-mono text-sm font-semibold text-primary shrink-0">
                            {f.flightIata || f.flightNumber || "—"}
                          </span>
                          <span className="text-muted-foreground text-sm truncate shrink-0 max-w-[8rem]">
                            {f.airlineName}
                          </span>
                          <div className="flex items-center gap-2 text-sm shrink-0">
                            <span className="font-medium">{f.depIata || "—"}</span>
                            <ArrowRight className="h-4 w-4 text-muted-foreground" />
                            <span className="font-medium">{f.arrIata || "—"}</span>
                          </div>
                          <span className="text-xs text-muted-foreground shrink-0 tabular-nums">
                            {f.depScheduled?.slice(11, 16)} → {f.arrScheduled?.slice(11, 16)}
                          </span>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="shrink-0 gap-1.5"
                          onClick={() => fillFromFlight(f)}
                        >
                          <ClipboardList className="h-4 w-4" />
                          Use this flight
                        </Button>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create duty form */}
      <Card className="border shadow-sm opacity-0 animate-fade-in-up animate-fill-forwards" style={{ animationDelay: "100ms" }}>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Calendar className="h-5 w-5 text-primary" />
            Create duty
          </CardTitle>
          <CardDescription>
            Set type, base, schedule and optional flight details.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit((d) => createMutation.mutate(d))} className="space-y-6">
            {/* Type & base */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Duty type</Label>
                <Controller
                  name="type"
                  control={control}
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select type" />
                      </SelectTrigger>
                      <SelectContent>
                        {dutyTypes.map((t) => (
                          <SelectItem key={t} value={t}>
                            {DUTY_TYPE_LABELS[t] ?? t}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
              <div className="space-y-2">
                <Label>Base</Label>
                {bases.length > 0 ? (
                  <Controller
                    name="base"
                    control={control}
                    render={({ field }) => (
                      <Select value={field.value || undefined} onValueChange={field.onChange}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select base" />
                        </SelectTrigger>
                        <SelectContent>
                          {bases.map((b) => (
                            <SelectItem key={b} value={b}>
                              {b}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                ) : (
                  <Input {...register("base")} placeholder="e.g. COK, JFK" />
                )}
                {errors.base && (
                  <p className="text-sm text-destructive">{errors.base.message}</p>
                )}
              </div>
            </div>

            {/* Schedule */}
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-primary" />
                <Label className="text-base font-medium">Schedule</Label>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Start</Label>
                  <Input type="datetime-local" {...register("start")} />
                  {errors.start && (
                    <p className="text-sm text-destructive">{errors.start.message as string}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label>End</Label>
                  <Input type="datetime-local" {...register("end")} />
                  {errors.end && (
                    <p className="text-sm text-destructive">{errors.end.message as string}</p>
                  )}
                </div>
              </div>
              {durationMins !== null && durationMins >= 0 && (
                <p className="text-sm text-muted-foreground flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5" />
                  Duration: <span className="font-medium text-foreground">{formatDuration(durationMins)}</span>
                </p>
              )}
            </div>

            {/* Flight details (optional) - show for any type but most relevant for flight */}
            <div className="space-y-4 rounded-lg border bg-muted/20 p-4">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-primary" />
                <Label className="text-base font-medium">Flight details (optional)</Label>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-2">
                  <Label>Flight number</Label>
                  <Input {...register("metadata.flightNo")} placeholder="e.g. AA1004" />
                </div>
                <div className="space-y-2">
                  <Label>Origin</Label>
                  <Input {...register("metadata.origin")} placeholder="e.g. SFO" />
                </div>
                <div className="space-y-2">
                  <Label>Destination</Label>
                  <Input {...register("metadata.destination")} placeholder="e.g. DFW" />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <Button type="submit" disabled={createMutation.isPending} className="gap-2">
                {createMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plane className="h-4 w-4" />
                )}
                Create duty
              </Button>
              <Button type="button" variant="outline" asChild>
                <Link href="/duties">Cancel</Link>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
