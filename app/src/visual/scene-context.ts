import type {
  PublicSourceLocation,
  PublicSourceSnapshot,
  TflTravelState
} from "../api/public-sources";
import type { DebriefCard } from "../api/types";
import {
  hemisphereFromLatitude,
  seasonAt,
  type Hemisphere,
  type Season
} from "./season";

export type DebriefTimePeriod = "dawn" | "day" | "evening" | "night";
export type DebriefWeatherKind = "clear" | "cloud" | "rain" | "storm" | "snow" | "fog";
export type DebriefWindLevel = "calm" | "breezy" | "windy";
export type DebriefRainLevel = "none" | "light" | "heavy";
export type DebriefPollenType = "none" | "grass" | "birch" | "mugwort" | "ragweed";
export type DebriefPollenLevel = "none" | "low" | "moderate" | "high" | "very-high";

export interface DebriefVisualContext {
  readonly timezone: string;
  readonly latitude: number;
  readonly hemisphere: Hemisphere;
  readonly season: Season;
  readonly timePeriod: DebriefTimePeriod;
  readonly isDay: boolean;
  readonly weather: DebriefWeatherKind;
  readonly windLevel: DebriefWindLevel;
  readonly rainLevel: DebriefRainLevel;
  readonly pollenType: DebriefPollenType;
  readonly pollenLevel: DebriefPollenLevel;
  readonly travelState: TflTravelState;
}

export interface FallbackVisualBrief {
  readonly generatedAt: string;
  readonly cards: readonly DebriefCard[];
}

export function buildDebriefVisualContext(
  location: PublicSourceLocation,
  snapshot: PublicSourceSnapshot,
  generatedAt: Date
): DebriefVisualContext {
  const timePeriod = timePeriodAt(generatedAt, location.timezone);
  const weather = snapshot.weather;
  return {
    timezone: location.timezone,
    latitude: location.latitude,
    hemisphere: hemisphereFromLatitude(location.latitude),
    season: seasonAt(generatedAt, location.timezone, location.latitude),
    timePeriod,
    isDay: weather?.isDay ?? (timePeriod === "day" || timePeriod === "evening"),
    weather: weatherKindFromCode(weather?.weatherCode ?? null),
    windLevel: windLevelFromReadings(
      weather?.windSpeedKph ?? null,
      weather?.windGustKph ?? null
    ),
    rainLevel: rainLevelFromReadings(
      weather?.precipitationMm ?? null,
      weather?.rainRiskPercent ?? null,
      weather?.weatherCode ?? null
    ),
    pollenType: snapshot.environment?.topPollenType ?? "none",
    pollenLevel: snapshot.environment?.pollenLevel ?? "none",
    travelState: snapshot.tfl?.travelState ?? "good"
  };
}

export function buildFallbackVisualContext(
  brief: FallbackVisualBrief,
  timeZone: string,
  latitude: number
): DebriefVisualContext {
  const generatedAt = validDate(brief.generatedAt);
  const weatherCard = brief.cards.find((card) => card.id === "weather");
  const weatherText = weatherCard?.lines.join(" ") ?? "";
  const currentWeatherText = weatherCard?.lines.find((line) => /^now\s*:/i.test(line)) ??
    weatherCard?.lines[0] ?? "";
  const environmentText = cardText(brief.cards, "environment");
  const travel = brief.cards.find((card) => card.id === "travel");
  const timePeriod = timePeriodAt(generatedAt, timeZone);
  const rainRisk = readMetric(weatherText, /rain(?:\s+risk)?[^\d]*(\d+(?:\.\d+)?)/i);
  const precipitation = readMetric(weatherText, /precip(?:itation)?[^\d]*(\d+(?:\.\d+)?)/i);
  const wind = readMetric(weatherText, /wind[^\d]*(\d+(?:\.\d+)?)/i);
  const gust = readMetric(weatherText, /gusts?[^\d]*(\d+(?:\.\d+)?)/i);
  const pollen = pollenFromText(environmentText);

  return {
    timezone: timeZone,
    latitude,
    hemisphere: hemisphereFromLatitude(latitude),
    season: seasonAt(generatedAt, timeZone, latitude),
    timePeriod,
    isDay: timePeriod === "day" || timePeriod === "evening",
    weather: weatherKindFromText(currentWeatherText),
    windLevel: windLevelFromReadings(wind, gust),
    rainLevel: rainLevelFromReadings(precipitation, rainRisk, null),
    pollenType: pollen.type,
    pollenLevel: pollen.level,
    travelState: travelStateFromCard(travel)
  };
}

export function timePeriodAt(date: Date, timeZone: string): DebriefTimePeriod {
  const hour = hourInTimeZone(date, timeZone);
  if (hour >= 5 && hour < 9) return "dawn";
  if (hour >= 9 && hour < 17) return "day";
  if (hour >= 17 && hour < 21) return "evening";
  return "night";
}

export function weatherKindFromCode(code: number | null): DebriefWeatherKind {
  if (code === null) return "clear";
  if ([95, 96, 99].includes(code)) return "storm";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if (code === 45 || code === 48) return "fog";
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
  if (code >= 1 && code <= 3) return "cloud";
  return "clear";
}

export function windLevelFromReadings(
  speedKph: number | null,
  gustKph: number | null
): DebriefWindLevel {
  const peak = Math.max(speedKph ?? 0, gustKph ?? 0);
  if (peak >= 40) return "windy";
  if (peak >= 15) return "breezy";
  return "calm";
}

export function rainLevelFromReadings(
  precipitationMm: number | null,
  rainRiskPercent: number | null,
  weatherCode: number | null
): DebriefRainLevel {
  const kind = weatherKindFromCode(weatherCode);
  if ((precipitationMm ?? 0) >= 2.5 || kind === "storm" || weatherCode === 65 || weatherCode === 82) {
    return "heavy";
  }
  if ((precipitationMm ?? 0) > 0 || (rainRiskPercent ?? 0) >= 40 || kind === "rain") {
    return "light";
  }
  return "none";
}

function weatherKindFromText(value: string): DebriefWeatherKind {
  const text = value.toLowerCase();
  if (/thunder|lightning|storm/.test(text)) return "storm";
  if (/snow|sleet|hail|ice pellets/.test(text)) return "snow";
  if (/fog|mist|haze/.test(text)) return "fog";
  if (/rain|shower|drizzle/.test(text)) return "rain";
  if (/cloud|overcast/.test(text)) return "cloud";
  return "clear";
}

function pollenFromText(value: string): {
  type: DebriefPollenType;
  level: DebriefPollenLevel;
} {
  const text = value.toLowerCase();
  const type = (["grass", "birch", "mugwort", "ragweed"] as const)
    .find((candidate) => text.includes(candidate)) ?? "none";
  const level: DebriefPollenLevel = text.includes("very high")
    ? "very-high"
    : text.includes("high")
      ? "high"
      : text.includes("moderate")
        ? "moderate"
        : text.includes("low")
          ? "low"
          : "none";
  return { type, level };
}

function travelStateFromCard(card: DebriefCard | undefined): TflTravelState {
  const text = card?.lines.join(" ").toLowerCase() ?? "";
  if (/suspended|service closed/.test(text)) return "suspended";
  if (/severe delays|closure|closed/.test(text) || card?.severity === "critical") return "major";
  if (card?.severity === "warning" || /minor delays|part closure/.test(text)) return "minor";
  return "good";
}

function cardText(cards: readonly DebriefCard[], id: string): string {
  return cards.find((card) => card.id === id)?.lines.join(" ") ?? "";
}

function readMetric(value: string, pattern: RegExp): number | null {
  const match = value.match(pattern);
  const parsed = Number(match?.[1]);
  return Number.isFinite(parsed) ? parsed : null;
}

function validDate(value: string): Date {
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) ? parsed : new Date(0);
}

function hourInTimeZone(date: Date, timeZone: string): number {
  try {
    const value = new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      hourCycle: "h23",
      timeZone
    }).formatToParts(date).find((part) => part.type === "hour")?.value;
    const hour = Number(value);
    return Number.isInteger(hour) ? hour : date.getUTCHours();
  } catch {
    return date.getUTCHours();
  }
}
