import type { PublicSourceSnapshot } from "../api/public-sources";

export type OverviewPeriod = "morning" | "afternoon" | "evening" | "night";
type OverviewSource = "weather" | "tfl" | "air" | "news";

interface OverviewItem {
  readonly source: OverviewSource;
  readonly line: string;
  readonly score: number;
  readonly order: number;
}

const PERIOD_BONUS: Record<OverviewPeriod, Record<OverviewSource, number>> = {
  morning: { weather: 25, tfl: 35, air: 10, news: 0 },
  afternoon: { weather: 35, tfl: 10, air: 25, news: 0 },
  evening: { weather: 25, tfl: 35, air: 10, news: 5 },
  night: { weather: 30, tfl: 5, air: 10, news: 10 }
};

export function overviewPeriodAt(date: Date, timeZone: string): OverviewPeriod {
  const hour = hourInTimeZone(date, timeZone);
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "afternoon";
  if (hour >= 17 && hour < 23) return "evening";
  return "night";
}

export function overviewPeriodLabel(period: OverviewPeriod): string {
  return period[0].toUpperCase() + period.slice(1);
}

export function buildRankedOverviewSummary(
  snapshot: PublicSourceSnapshot,
  period: OverviewPeriod
): string[] {
  return createItems(snapshot)
    .map((item) => ({
      ...item,
      score: item.score + PERIOD_BONUS[period][item.source]
    }))
    .sort((left, right) => right.score - left.score || left.order - right.order)
    .map((item) => item.line);
}

function createItems(snapshot: PublicSourceSnapshot): OverviewItem[] {
  const weather = snapshot.weather;
  const tfl = snapshot.tfl;
  const environment = snapshot.environment;
  const rainRisk = percentage(weather?.rainRisk);

  return [
    {
      source: "weather",
      line: weather
        ? `Weather: ${join(weather.temperature, weather.condition)}${weatherSummarySuffix(weather, rainRisk)}`
        : "Weather unavailable",
      score: weather ? rainScore(rainRisk) : 0,
      order: 0
    },
    {
      source: "tfl",
      line: tfl ? `TfL: ${tfl.issueCount}/${tfl.lineCount} affected` : "TfL unavailable",
      score: tfl ? severityScore(tfl.severity) : 0,
      order: 1
    },
    {
      source: "air",
      line: environment?.aqi ? `Air: ${environment.aqi}` : "Air quality unavailable",
      score: environment ? environmentScore(environment.aqi, environment.pollen) : 0,
      order: 2
    },
    {
      source: "news",
      line: snapshot.news.length > 0
        ? `News: ${snapshot.news.length} current headline(s)`
        : "News unavailable",
      score: snapshot.news.length > 0 ? 5 : 0,
      order: 3
    }
  ];
}

function weatherSummarySuffix(
  weather: NonNullable<PublicSourceSnapshot["weather"]>,
  rainRisk: number
): string {
  if (rainRisk < 40) {
    return "";
  }
  if (weather.rainOutlook.toLowerCase().startsWith("dry")) {
    return `; ${weather.rainOutlook.toLowerCase()}`;
  }
  return `; rain ${weather.rainOutlook || weather.rainRisk}`;
}

function severityScore(severity: "normal" | "warning" | "critical"): number {
  if (severity === "critical") return 130;
  if (severity === "warning") return 75;
  return 15;
}

function rainScore(rainRisk: number): number {
  if (rainRisk >= 70) return 80;
  if (rainRisk >= 40) return 50;
  return 20;
}

function environmentScore(aqi: string, pollen: string): number {
  const combined = `${aqi} ${pollen}`.toLowerCase();
  if (combined.includes("extremely poor") || combined.includes("very poor")) return 120;
  if (combined.includes("poor")) return 85;
  if (combined.includes("pollen high") || combined.includes(" high")) return 55;
  if (combined.includes("moderate")) return 40;
  if (combined.includes("fair")) return 25;
  return 10;
}

function percentage(value: string | undefined): number {
  const parsed = Number.parseFloat(value ?? "");
  return Number.isFinite(parsed) ? parsed : 0;
}

function hourInTimeZone(date: Date, timeZone: string): number {
  try {
    const hour = new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      hourCycle: "h23",
      timeZone
    }).formatToParts(date).find((part) => part.type === "hour")?.value;
    const parsed = Number(hour);
    return Number.isInteger(parsed) ? parsed : date.getHours();
  } catch {
    return date.getHours();
  }
}

function join(...parts: readonly string[]): string {
  return parts.filter(Boolean).join(" ");
}
