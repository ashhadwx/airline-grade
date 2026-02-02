import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { Duty, User } from "@/lib/models";
import { requireRole, apiError } from "@/lib/api";
import { ROLES } from "@/lib/constants";
import { formatDateTime } from "@/lib/utils";

function escapeCSV(s: string): string {
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function GET(req: NextRequest) {
  const { session, orgId, error } = await requireRole([
    ROLES.SUPER_ADMIN,
    ROLES.ORG_ADMIN,
    ROLES.SCHEDULER,
    ROLES.MANAGER,
  ]);
  if (error) return error;
  if (!orgId) return apiError("Org required", "FORBIDDEN", undefined, 403);
  const startParam = req.nextUrl.searchParams.get("start");
  const endParam = req.nextUrl.searchParams.get("end");
  const base = req.nextUrl.searchParams.get("base");
  if (!startParam || !endParam) {
    return apiError("start and end (YYYY-MM-DD) required", "BAD_REQUEST", undefined, 400);
  }
  const start = new Date(startParam);
  const end = new Date(endParam);
  await connectDB();
  const query: Record<string, unknown> = {
    orgId: new mongoose.Types.ObjectId(orgId),
    start: { $gte: start },
    end: { $lte: end },
  };
  if (base) query.base = base;
  const duties = await Duty.find(query)
    .populate("assignedUserIds", "name email employeeId base")
    .sort({ start: 1 })
    .lean();
  const header = [
    "Duty Type",
    "Base",
    "Start",
    "End",
    "Crew Name",
    "Crew Email",
    "Employee ID",
    "Flight No",
    "Origin",
    "Destination",
  ];
  const rows: string[][] = [header];
  for (const d of duties) {
    const meta = d.metadata as { flightNo?: string; origin?: string; destination?: string } | undefined;
    const crew = (d.assignedUserIds as { name?: string; email?: string; employeeId?: string }[]) || [];
    if (crew.length === 0) {
      rows.push([
        d.type,
        d.base,
        formatDateTime(d.start),
        formatDateTime(d.end),
        "",
        "",
        "",
        meta?.flightNo ?? "",
        meta?.origin ?? "",
        meta?.destination ?? "",
      ].map(escapeCSV));
    } else {
      for (const c of crew) {
        rows.push([
          d.type,
          d.base,
          formatDateTime(d.start),
          formatDateTime(d.end),
          c.name ?? "",
          c.email ?? "",
          c.employeeId ?? "",
          meta?.flightNo ?? "",
          meta?.origin ?? "",
          meta?.destination ?? "",
        ].map(escapeCSV));
      }
    }
  }
  const csv = rows.map((r) => r.join(",")).join("\n");
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": `attachment; filename="roster-${startParam}-${endParam}.csv"`,
    },
  });
}
