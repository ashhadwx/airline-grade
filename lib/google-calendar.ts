import { google } from "googleapis";

const SCOPES = ["https://www.googleapis.com/auth/calendar.events"];
const CALENDAR_ID = "primary";

export function getOAuth2Client() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.NEXTAUTH_URL
    ? `${process.env.NEXTAUTH_URL.replace(/\/$/, "")}/api/calendar/callback`
    : undefined;
  if (!clientId || !clientSecret || !redirectUri) {
    throw new Error("Google Calendar: missing GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, or NEXTAUTH_URL");
  }
  return new google.auth.OAuth2(clientId, clientSecret, redirectUri);
}

export function getCalendarAuthUrl(state: string): string {
  const oauth2 = getOAuth2Client();
  return oauth2.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: SCOPES,
    state,
  });
}

export async function getCalendarClient(refreshToken: string) {
  const oauth2 = getOAuth2Client();
  oauth2.setCredentials({ refresh_token: refreshToken });
  const calendar = google.calendar({ version: "v3", auth: oauth2 });
  return calendar;
}

export interface DutyForCalendar {
  _id: string;
  type: string;
  base: string;
  start: Date | string;
  end: Date | string;
  metadata?: { flightNo?: string; origin?: string; destination?: string };
  assignedUserIds?: { name?: string }[];
}

function dutyToEventBody(duty: DutyForCalendar) {
  const start = typeof duty.start === "string" ? new Date(duty.start) : duty.start;
  const end = typeof duty.end === "string" ? new Date(duty.end) : duty.end;
  const assignees =
    duty.assignedUserIds?.map((u) => u.name).filter(Boolean).join(", ") || "Unassigned";
  const parts: string[] = [];
  if (duty.metadata?.flightNo) parts.push(`Flight: ${duty.metadata.flightNo}`);
  if (duty.base) parts.push(`Base: ${duty.base}`);
  if (duty.metadata?.origin && duty.metadata?.destination) {
    parts.push(`Route: ${duty.metadata.origin} → ${duty.metadata.destination}`);
  }
  parts.push(`Crew: ${assignees}`);
  const description = parts.join("\n");
  const summary = duty.metadata?.flightNo
    ? `${duty.type} – ${duty.metadata.flightNo}`
    : `${duty.type}${duty.base ? ` (${duty.base})` : ""}`;
  return {
    summary,
    description,
    start: { dateTime: start.toISOString(), timeZone: "UTC" },
    end: { dateTime: end.toISOString(), timeZone: "UTC" },
  };
}

export async function createCalendarEvent(
  refreshToken: string,
  duty: DutyForCalendar
): Promise<string> {
  const calendar = await getCalendarClient(refreshToken);
  const resource = dutyToEventBody(duty);
  const res = await calendar.events.insert({
    calendarId: CALENDAR_ID,
    requestBody: resource,
  });
  const eventId = res.data.id;
  if (!eventId) throw new Error("Google Calendar: no event id returned");
  return eventId;
}

export async function updateCalendarEvent(
  refreshToken: string,
  eventId: string,
  duty: DutyForCalendar
): Promise<void> {
  const calendar = await getCalendarClient(refreshToken);
  const resource = dutyToEventBody(duty);
  await calendar.events.patch({
    calendarId: CALENDAR_ID,
    eventId,
    requestBody: resource,
  });
}

export async function deleteCalendarEvent(refreshToken: string, eventId: string): Promise<void> {
  const calendar = await getCalendarClient(refreshToken);
  await calendar.events.delete({
    calendarId: CALENDAR_ID,
    eventId,
  });
}

export interface CalendarEventItem {
  id: string;
  summary: string;
  description?: string;
  start: string;
  end: string;
  htmlLink?: string;
}

export async function listCalendarEvents(
  refreshToken: string,
  timeMin: Date,
  timeMax: Date
): Promise<CalendarEventItem[]> {
  const calendar = await getCalendarClient(refreshToken);
  const res = await calendar.events.list({
    calendarId: CALENDAR_ID,
    timeMin: timeMin.toISOString(),
    timeMax: timeMax.toISOString(),
    singleEvents: true,
    orderBy: "startTime",
  });
  const items = (res.data.items || []).map((e) => {
    const start = e.start?.dateTime || e.start?.date;
    const end = e.end?.dateTime || e.end?.date;
    return {
      id: e.id!,
      summary: e.summary || "(No title)",
      description: e.description,
      start: start || "",
      end: end || "",
      htmlLink: e.htmlLink,
    };
  });
  return items;
}
