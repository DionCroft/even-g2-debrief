import { describe, expect, it } from "vitest";
import type { PublicSourceSnapshot } from "../src/api/public-sources";
import {
  buildRankedOverviewSummary,
  overviewPeriodAt,
  overviewPeriodLabel
} from "../src/brief/overview-ranking";

describe("smart overview ranking", () => {
  it("classifies local time periods in the configured timezone", () => {
    expect(overviewPeriodAt(new Date("2026-07-10T07:30:00Z"), "Europe/London")).toBe("morning");
    expect(overviewPeriodAt(new Date("2026-07-10T12:30:00Z"), "Europe/London")).toBe("afternoon");
    expect(overviewPeriodAt(new Date("2026-07-10T18:30:00Z"), "Europe/London")).toBe("evening");
    expect(overviewPeriodAt(new Date("2026-07-10T23:30:00Z"), "Europe/London")).toBe("night");
    expect(overviewPeriodLabel("afternoon")).toBe("Afternoon");
  });

  it("leads with travel on an ordinary morning and weather in the afternoon", () => {
    const snapshot = createSnapshot();

    expect(buildRankedOverviewSummary(snapshot, "morning")[0]).toMatch(/^TfL:/);
    expect(buildRankedOverviewSummary(snapshot, "afternoon")[0]).toMatch(/^Weather:/);
  });

  it("promotes critical disruption above heavy rain and poor air", () => {
    const snapshot = createSnapshot({
      rainRisk: "85%",
      tflSeverity: "critical",
      aqi: "Poor - European AQI 78"
    });

    expect(buildRankedOverviewSummary(snapshot, "afternoon")[0]).toMatch(/^TfL:/);
  });

  it("promotes very poor air when transport and weather are routine", () => {
    const snapshot = createSnapshot({ aqi: "Very poor - European AQI 92" });

    expect(buildRankedOverviewSummary(snapshot, "afternoon")[0]).toMatch(/^Air:/);
  });

  it("includes meaningful rain risk in a promoted weather summary", () => {
    const snapshot = createSnapshot({ rainRisk: "75%" });
    const summary = buildRankedOverviewSummary(snapshot, "afternoon");

    expect(summary[0]).toBe("Weather: 18C cloudy; rain 15:00 75%");
    expect(summary).toHaveLength(4);
  });
});

function createSnapshot(options: {
  readonly rainRisk?: string;
  readonly tflSeverity?: "normal" | "warning" | "critical";
  readonly aqi?: string;
} = {}): PublicSourceSnapshot {
  return {
    weather: {
      temperature: "18C",
      condition: "cloudy",
      feelsLike: "17C",
      minimum: "14C",
      maximum: "20C",
      rainRisk: options.rainRisk ?? "10%",
      precipitation: "0 mm",
      wind: "12 km/h",
      later: "15:00 19C cloudy",
      rainOutlook: Number.parseFloat(options.rainRisk ?? "10%") >= 40
        ? `15:00 ${options.rainRisk}`
        : "Dry next 6h",
      sunlight: "set 21:12 | UV 4 mod",
      weatherCode: 3,
      isDay: true,
      precipitationMm: 0,
      rainRiskPercent: Number.parseFloat(options.rainRisk ?? "10%"),
      windSpeedKph: 12,
      windGustKph: 18,
      sunrise: "2026-07-10T04:53",
      sunset: "2026-07-10T21:12"
    },
    tfl: {
      issueCount: options.tflSeverity === "normal" || !options.tflSeverity ? 0 : 2,
      lineCount: 20,
      affectedLines: [],
      severity: options.tflSeverity ?? "normal",
      travelState: options.tflSeverity === "critical"
        ? "major"
        : options.tflSeverity === "warning"
          ? "minor"
          : "good"
    },
    environment: {
      aqi: options.aqi ?? "Good - European AQI 18",
      pm25: "5 ug/m3",
      pm10: "8 ug/m3",
      pollen: "Low",
      topPollen: "Grass (4 grains/m3)",
      aqiValue: Number((options.aqi ?? "18").match(/\d+/)?.[0] ?? 18),
      topPollenType: "grass",
      topPollenValue: 4,
      pollenLevel: "low"
    },
    news: ["Headline one", "Headline two"],
    sourceStatus: {
      weather: "ok",
      tfl: "ok",
      air_quality: "ok",
      news: "ok"
    },
    errors: []
  };
}
