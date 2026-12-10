export type Hemisphere = "northern" | "southern";
export type Season = "spring" | "summer" | "autumn" | "winter";

export function hemisphereFromLatitude(latitude: number): Hemisphere {
  return latitude < 0 ? "southern" : "northern";
}

export function seasonForMonth(month: number, latitude: number): Season {
  const northern = northernSeason(normalizeMonth(month));
  if (latitude >= 0) {
    return northern;
  }

  const reverse: Record<Season, Season> = {
    spring: "autumn",
    summer: "winter",
    autumn: "spring",
    winter: "summer"
  };
  return reverse[northern];
}

export function seasonAt(date: Date, timeZone: string, latitude: number): Season {
  return seasonForMonth(monthInTimeZone(date, timeZone), latitude);
}

export function monthInTimeZone(date: Date, timeZone: string): number {
  try {
    const value = new Intl.DateTimeFormat("en-GB", {
      month: "numeric",
      timeZone
    }).format(date);
    const month = Number(value);
    return Number.isInteger(month) ? month : date.getUTCMonth() + 1;
  } catch {
    return date.getUTCMonth() + 1;
  }
}

function northernSeason(month: number): Season {
  if (month >= 3 && month <= 5) return "spring";
  if (month >= 6 && month <= 8) return "summer";
  if (month >= 9 && month <= 11) return "autumn";
  return "winter";
}

function normalizeMonth(month: number): number {
  return Number.isInteger(month) && month >= 1 && month <= 12 ? month : 1;
}
