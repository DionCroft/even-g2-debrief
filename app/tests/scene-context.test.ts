import { describe, expect, it } from "vitest";
import {
  pollenLevelFromValue,
  selectTopPollen,
  tflTravelState
} from "../src/api/public-sources";
import {
  rainLevelFromReadings,
  timePeriodAt,
  weatherKindFromCode,
  windLevelFromReadings
} from "../src/visual/scene-context";
import { seasonForMonth } from "../src/visual/season";

describe("season context", () => {
  it("maps northern and southern seasons, using northern at the equator", () => {
    expect([3, 6, 9, 12].map((month) => seasonForMonth(month, 51))).toEqual([
      "spring", "summer", "autumn", "winter"
    ]);
    expect([3, 6, 9, 12].map((month) => seasonForMonth(month, -33))).toEqual([
      "autumn", "winter", "spring", "summer"
    ]);
    expect(seasonForMonth(3, 0)).toBe("spring");
  });
});

describe("time and weather context", () => {
  it("uses the supplied timezone rather than the test machine timezone", () => {
    expect(timePeriodAt(new Date("2026-07-10T05:00:00Z"), "Europe/London")).toBe("dawn");
    expect(timePeriodAt(new Date("2026-07-10T10:00:00Z"), "Europe/London")).toBe("day");
    expect(timePeriodAt(new Date("2026-07-10T18:00:00Z"), "Europe/London")).toBe("evening");
    expect(timePeriodAt(new Date("2026-07-10T22:00:00Z"), "Europe/London")).toBe("night");
  });

  it("maps Open-Meteo weather families", () => {
    expect(weatherKindFromCode(0)).toBe("clear");
    expect(weatherKindFromCode(3)).toBe("cloud");
    expect(weatherKindFromCode(61)).toBe("rain");
    expect(weatherKindFromCode(95)).toBe("storm");
    expect(weatherKindFromCode(75)).toBe("snow");
    expect(weatherKindFromCode(45)).toBe("fog");
  });

  it("classifies rain amount and wind/gust strength", () => {
    expect(rainLevelFromReadings(0, 10, 0)).toBe("none");
    expect(rainLevelFromReadings(0.2, 50, 61)).toBe("light");
    expect(rainLevelFromReadings(3, 90, 65)).toBe("heavy");
    expect(windLevelFromReadings(5, 10)).toBe("calm");
    expect(windLevelFromReadings(16, 25)).toBe("breezy");
    expect(windLevelFromReadings(20, 50)).toBe("windy");
  });
});

describe("pollen and travel context", () => {
  it("selects the highest positive pollen reading and handles none", () => {
    const base = { grass: 0, birch: 0, mugwort: 0, ragweed: 0 };
    expect(selectTopPollen({ ...base, grass: 10 })?.type).toBe("grass");
    expect(selectTopPollen({ ...base, birch: 11 })?.type).toBe("birch");
    expect(selectTopPollen({ ...base, mugwort: 12 })?.type).toBe("mugwort");
    expect(selectTopPollen({ ...base, ragweed: 13 })?.type).toBe("ragweed");
    expect(selectTopPollen(base)).toBeNull();
  });

  it("maps pollen levels", () => {
    expect(pollenLevelFromValue(0)).toBe("none");
    expect(pollenLevelFromValue(5)).toBe("low");
    expect(pollenLevelFromValue(25)).toBe("moderate");
    expect(pollenLevelFromValue(75)).toBe("high");
    expect(pollenLevelFromValue(120)).toBe("very-high");
  });

  it("maps TfL status labels to visual travel states", () => {
    expect(tflTravelState([])).toBe("good");
    expect(tflTravelState(["Minor Delays"])).toBe("minor");
    expect(tflTravelState(["Severe Delays", "Closure"])).toBe("major");
    expect(tflTravelState(["Part Suspended"])).toBe("suspended");
  });
});
