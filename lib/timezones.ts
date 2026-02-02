/**
 * Comprehensive list of IANA timezones grouped by region
 * Used for timezone selection in settings
 */

export interface TimezoneOption {
  value: string;
  label: string;
  group: string;
}

// Comprehensive timezone list grouped by region
export const TIMEZONES: TimezoneOption[] = [
  // Americas
  { value: "America/New_York", label: "New York (EST/EDT)", group: "Americas" },
  { value: "America/Chicago", label: "Chicago (CST/CDT)", group: "Americas" },
  { value: "America/Denver", label: "Denver (MST/MDT)", group: "Americas" },
  { value: "America/Los_Angeles", label: "Los Angeles (PST/PDT)", group: "Americas" },
  { value: "America/Phoenix", label: "Phoenix (MST)", group: "Americas" },
  { value: "America/Anchorage", label: "Anchorage (AKST/AKDT)", group: "Americas" },
  { value: "America/Honolulu", label: "Honolulu (HST)", group: "Americas" },
  { value: "America/Toronto", label: "Toronto (EST/EDT)", group: "Americas" },
  { value: "America/Vancouver", label: "Vancouver (PST/PDT)", group: "Americas" },
  { value: "America/Mexico_City", label: "Mexico City (CST)", group: "Americas" },
  { value: "America/Sao_Paulo", label: "São Paulo (BRT)", group: "Americas" },
  { value: "America/Buenos_Aires", label: "Buenos Aires (ART)", group: "Americas" },
  { value: "America/Lima", label: "Lima (PET)", group: "Americas" },
  { value: "America/Bogota", label: "Bogotá (COT)", group: "Americas" },
  
  // Europe
  { value: "Europe/London", label: "London (GMT/BST)", group: "Europe" },
  { value: "Europe/Paris", label: "Paris (CET/CEST)", group: "Europe" },
  { value: "Europe/Berlin", label: "Berlin (CET/CEST)", group: "Europe" },
  { value: "Europe/Rome", label: "Rome (CET/CEST)", group: "Europe" },
  { value: "Europe/Madrid", label: "Madrid (CET/CEST)", group: "Europe" },
  { value: "Europe/Amsterdam", label: "Amsterdam (CET/CEST)", group: "Europe" },
  { value: "Europe/Stockholm", label: "Stockholm (CET/CEST)", group: "Europe" },
  { value: "Europe/Vienna", label: "Vienna (CET/CEST)", group: "Europe" },
  { value: "Europe/Zurich", label: "Zurich (CET/CEST)", group: "Europe" },
  { value: "Europe/Dublin", label: "Dublin (GMT/IST)", group: "Europe" },
  { value: "Europe/Lisbon", label: "Lisbon (WET/WEST)", group: "Europe" },
  { value: "Europe/Athens", label: "Athens (EET/EEST)", group: "Europe" },
  { value: "Europe/Istanbul", label: "Istanbul (TRT)", group: "Europe" },
  { value: "Europe/Moscow", label: "Moscow (MSK)", group: "Europe" },
  { value: "Asia/Dubai", label: "Dubai (GST)", group: "Europe" },
  
  // Asia
  { value: "Asia/Kolkata", label: "Kolkata (IST)", group: "Asia" },
  { value: "Asia/Singapore", label: "Singapore (SGT)", group: "Asia" },
  { value: "Asia/Hong_Kong", label: "Hong Kong (HKT)", group: "Asia" },
  { value: "Asia/Shanghai", label: "Shanghai (CST)", group: "Asia" },
  { value: "Asia/Tokyo", label: "Tokyo (JST)", group: "Asia" },
  { value: "Asia/Seoul", label: "Seoul (KST)", group: "Asia" },
  { value: "Asia/Bangkok", label: "Bangkok (ICT)", group: "Asia" },
  { value: "Asia/Jakarta", label: "Jakarta (WIB)", group: "Asia" },
  { value: "Asia/Manila", label: "Manila (PHT)", group: "Asia" },
  { value: "Asia/Kuala_Lumpur", label: "Kuala Lumpur (MYT)", group: "Asia" },
  { value: "Asia/Dhaka", label: "Dhaka (BDT)", group: "Asia" },
  { value: "Asia/Karachi", label: "Karachi (PKT)", group: "Asia" },
  { value: "Asia/Riyadh", label: "Riyadh (AST)", group: "Asia" },
  { value: "Asia/Tel_Aviv", label: "Tel Aviv (IST)", group: "Asia" },
  { value: "Asia/Doha", label: "Doha (AST)", group: "Asia" },
  
  // Australia & Pacific
  { value: "Australia/Sydney", label: "Sydney (AEDT/AEST)", group: "Australia & Pacific" },
  { value: "Australia/Melbourne", label: "Melbourne (AEDT/AEST)", group: "Australia & Pacific" },
  { value: "Australia/Brisbane", label: "Brisbane (AEST)", group: "Australia & Pacific" },
  { value: "Australia/Perth", label: "Perth (AWST)", group: "Australia & Pacific" },
  { value: "Pacific/Auckland", label: "Auckland (NZDT/NZST)", group: "Australia & Pacific" },
  { value: "Pacific/Honolulu", label: "Honolulu (HST)", group: "Australia & Pacific" },
  { value: "Pacific/Fiji", label: "Fiji (FJT)", group: "Australia & Pacific" },
  
  // Africa
  { value: "Africa/Cairo", label: "Cairo (EET)", group: "Africa" },
  { value: "Africa/Johannesburg", label: "Johannesburg (SAST)", group: "Africa" },
  { value: "Africa/Lagos", label: "Lagos (WAT)", group: "Africa" },
  { value: "Africa/Nairobi", label: "Nairobi (EAT)", group: "Africa" },
  { value: "Africa/Casablanca", label: "Casablanca (WET)", group: "Africa" },
];

// Group timezones by region
export const TIMEZONES_BY_GROUP = TIMEZONES.reduce((acc, tz) => {
  if (!acc[tz.group]) {
    acc[tz.group] = [];
  }
  acc[tz.group].push(tz);
  return acc;
}, {} as Record<string, TimezoneOption[]>);

// Get timezone by value
export function getTimezone(value: string): TimezoneOption | undefined {
  return TIMEZONES.find((tz) => tz.value === value);
}

// Search timezones
export function searchTimezones(query: string): TimezoneOption[] {
  const lowerQuery = query.toLowerCase();
  return TIMEZONES.filter(
    (tz) =>
      tz.value.toLowerCase().includes(lowerQuery) ||
      tz.label.toLowerCase().includes(lowerQuery)
  );
}
