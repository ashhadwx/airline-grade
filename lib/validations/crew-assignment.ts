import mongoose from "mongoose";
import { Duty, Organization } from "@/lib/models";
import { hoursBetween } from "@/lib/utils";

export interface CrewAssignmentValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

/**
 * Validates crew assignment to a duty.
 * Checks for time overlaps, rest time, and daily duty hours.
 */
export async function validateCrewAssignment(
  userId: mongoose.Types.ObjectId,
  dutyId: mongoose.Types.ObjectId,
  dutyStart: Date,
  dutyEnd: Date,
  orgId: mongoose.Types.ObjectId,
  overrideReason?: string
): Promise<CrewAssignmentValidationResult> {
  const errors: string[] = [];
  const warnings: string[] = [];

  // Get organization settings
  const org = await Organization.findById(orgId).lean();
  if (!org) {
    return { valid: false, errors: ["Organization not found"], warnings: [] };
  }

  const settings = org.settings || {};
  const minRestHours = settings.minRestHours ?? 12;
  const maxDutyHoursPerDay = settings.maxDutyHoursPerDay ?? 14;
  const allowOverride = settings.allowOverride ?? true;

  // Get all existing duties for this user in the same organization
  const existingDuties = await Duty.find({
    orgId,
    assignedUserIds: userId,
    _id: { $ne: dutyId }, // Exclude the current duty
  })
    .select("start end type")
    .sort({ start: 1 })
    .lean();

  const dutyHours = hoursBetween(dutyStart, dutyEnd);

  // 1. Check for time overlap
  for (const existing of existingDuties) {
    const existingStart = new Date(existing.start);
    const existingEnd = new Date(existing.end);

    // Check if duties overlap (one starts before the other ends)
    if (
      (dutyStart < existingEnd && dutyEnd > existingStart) ||
      (existingStart < dutyEnd && existingEnd > dutyStart)
    ) {
      errors.push(
        `Time conflict: Overlaps with existing ${existing.type} duty from ${existingStart.toLocaleString()} to ${existingEnd.toLocaleString()}`
      );
    }
  }

  // 2. Check rest time before this duty
  const dutiesBefore = existingDuties.filter((d) => new Date(d.end) <= dutyStart);
  if (dutiesBefore.length > 0) {
    const lastDutyEnd = new Date(
      dutiesBefore[dutiesBefore.length - 1].end
    );
    const restHours = hoursBetween(lastDutyEnd, dutyStart);

    if (restHours < minRestHours) {
      const requiredRest = minRestHours - restHours;
      errors.push(
        `Insufficient rest time: Only ${restHours.toFixed(1)} hours rest after previous duty (minimum ${minRestHours} hours required). Need ${requiredRest.toFixed(1)} more hours.`
      );
    } else if (restHours < minRestHours + 2) {
      warnings.push(
        `Rest time is close to minimum: ${restHours.toFixed(1)} hours (minimum ${minRestHours} hours)`
      );
    }
  }

  // 3. Check daily duty hours
  const dutyDateStart = new Date(dutyStart);
  dutyDateStart.setHours(0, 0, 0, 0);
  const dutyDateEnd = new Date(dutyDateStart);
  dutyDateEnd.setHours(23, 59, 59, 999);

  const dutiesOnSameDay = existingDuties.filter((d) => {
    const dStart = new Date(d.start);
    return dStart >= dutyDateStart && dStart <= dutyDateEnd;
  });

  let totalDailyHours = dutyHours;
  for (const d of dutiesOnSameDay) {
    totalDailyHours += hoursBetween(new Date(d.start), new Date(d.end));
  }

  if (totalDailyHours > maxDutyHoursPerDay) {
    errors.push(
      `Exceeds daily duty hours limit: Would be ${totalDailyHours.toFixed(1)} hours (maximum ${maxDutyHoursPerDay} hours per day). Current duties: ${totalDailyHours - dutyHours} hours.`
    );
  } else if (totalDailyHours > maxDutyHoursPerDay * 0.9) {
    warnings.push(
      `Daily duty hours approaching limit: ${totalDailyHours.toFixed(1)} hours (maximum ${maxDutyHoursPerDay} hours)`
    );
  }

  // Allow override if configured and reason provided
  const hasOverride = allowOverride && overrideReason && overrideReason.trim().length > 0;
  if (errors.length > 0 && !hasOverride) {
    const errorMessages = [...errors];
    if (allowOverride) {
      errorMessages.push("You can override these restrictions by providing an override reason.");
    }
    return {
      valid: false,
      errors: errorMessages,
      warnings,
    };
  }

  if (errors.length > 0 && hasOverride) {
    warnings.push(
      ...errors.map((e) => `OVERRIDDEN: ${e} (Reason: ${overrideReason})`)
    );
    return {
      valid: true,
      errors: [],
      warnings,
    };
  }

  return {
    valid: true,
    errors: [],
    warnings,
  };
}
