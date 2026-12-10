import type { Debrief, DebriefCard } from "../api/types";
import type {
  EnvironmentData,
  PublicSourceLocation,
  PublicSourceSnapshot,
  TflData,
  WeatherData
} from "../api/public-sources";
import {
  buildRankedOverviewSummary,
  overviewPeriodAt,
  overviewPeriodLabel
} from "./overview-ranking";
import { buildDebriefVisualContext } from "../visual/scene-context";

export function buildStandaloneBrief(
  location: PublicSourceLocation,
  snapshot: PublicSourceSnapshot,
  generatedAt = new Date()
): Debrief {
  const period = overviewPeriodAt(generatedAt, location.timezone);
  const summary = buildRankedOverviewSummary(snapshot, period);
  const cards = [
    buildOverview(summary, overviewPeriodLabel(period)),
    buildWeather(snapshot.weather),
    buildTravel(snapshot.tfl),
    buildEnvironment(snapshot.environment),
    buildNews(snapshot.news)
  ];
  const successfulSources = Object.values(snapshot.sourceStatus).filter((status) => status === "ok").length;

  return {
    generatedAt: generatedAt.toISOString(),
    locationLabel: location.label,
    locationSource: location.source,
    title: `${location.label} Brief`,
    status: successfulSources === 4 ? "ok" : successfulSources > 0 ? "partial" : "error",
    stale: false,
    summary,
    cards,
    sourceStatus: snapshot.sourceStatus,
    visualContext: buildDebriefVisualContext(location, snapshot, generatedAt)
  };
}

function buildOverview(summary: readonly string[], periodLabel: string): DebriefCard {
  return card("overview", periodLabel, summary);
}

function buildWeather(weather: WeatherData | null): DebriefCard {
  if (!weather) {
    return card("weather", "Weather", ["Weather unavailable"], "warning");
  }
  return card("weather", "Weather", compact([
    `Now: ${join(weather.temperature, weather.condition)}`,
    weather.feelsLike ? `Feels: ${weather.feelsLike}` : "",
    weather.minimum || weather.maximum ? `Range: ${join(weather.minimum, "to", weather.maximum)}` : "",
    weather.later ? `Next: ${weather.later}` : "",
    weather.rainOutlook ? `Rain: ${weather.rainOutlook}` : weather.rainRisk ? `Rain risk: ${weather.rainRisk}` : "",
    weather.sunlight ? `Sun: ${weather.sunlight}` : "",
    weather.wind ? `Wind: ${weather.wind}` : ""
  ]));
}

function buildTravel(tfl: TflData | null): DebriefCard {
  if (!tfl) {
    return card("travel", "Travel", ["TfL unavailable"], "warning");
  }
  return card("travel", "Travel", [
    tflSummary(tfl),
    ...(tfl.affectedLines.length > 0 ? tfl.affectedLines : ["All tracked lines: Good Service"])
  ], tfl.severity);
}

function buildEnvironment(environment: EnvironmentData | null): DebriefCard {
  if (!environment) {
    return card("environment", "Environment", ["Air quality unavailable"], "warning");
  }
  return card("environment", "Environment", compact([
    environment.aqi ? `AQI: ${environment.aqi}` : "AQI unavailable",
    environment.pm25 ? `PM2.5: ${environment.pm25}` : "",
    environment.pm10 ? `PM10: ${environment.pm10}` : "",
    environment.pollen ? `Pollen: ${environment.pollen}` : "",
    environment.topPollen ? `Top: ${environment.topPollen}` : ""
  ]), environmentSeverity(environment));
}

function buildNews(headlines: readonly string[]): DebriefCard {
  const lines = headlines.slice(0, 5).map((headline, index) => `${index + 1}. ${compactText(headline, 160)}`);
  return card("news", "News", lines.length > 0 ? lines : ["News unavailable"], lines.length > 0 ? "normal" : "warning");
}

function card(
  id: string,
  title: string,
  lines: readonly string[],
  severity: DebriefCard["severity"] = "normal"
): DebriefCard {
  return { id, title, lines: lines.map((line) => compactText(line, 160)), severity };
}

function tflSummary(tfl: TflData): string {
  return `TfL: ${tfl.issueCount}/${tfl.lineCount} affected`;
}

function environmentSeverity(environment: EnvironmentData): DebriefCard["severity"] {
  const aqi = environment.aqi.toLowerCase();
  if (aqi.includes("extremely poor") || aqi.includes("very poor")) return "critical";
  if (aqi.includes("poor")) return "warning";
  if (aqi.includes("moderate")) return "info";
  return "normal";
}

function compact(lines: readonly string[]): string[] {
  return lines.filter((line) => line.trim()).map((line) => compactText(line, 96));
}

function compactText(value: string, maximum: number): string {
  const clean = value.replace(/\s+/g, " ").trim();
  return clean.length <= maximum ? clean : `${clean.slice(0, maximum - 3).trimEnd()}...`;
}

function join(...parts: readonly string[]): string {
  return parts.filter(Boolean).join(" ");
}
