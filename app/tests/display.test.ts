import { describe, expect, it } from "vitest";
import { expandedNewsLines, renderDebriefDisplay, renderDisplayText } from "../src/even/display";
import {
  G2_DISPLAY_HEIGHT,
  G2_DISPLAY_WIDTH,
  G2_IMAGE_CONTAINER_HEIGHT,
  G2_IMAGE_CONTAINER_WIDTH,
  G2_IMAGE_CONTAINER_X,
  G2_IMAGE_CONTAINER_Y,
  G2_STARTUP_TEXT_CONTAINER_HEIGHT,
  G2_STARTUP_TEXT_CONTAINER_WIDTH,
  G2_STARTUP_TEXT_CONTAINER_X,
  G2_STARTUP_TEXT_CONTAINER_Y,
  G2_TEXT_MAX_LINE_LENGTH,
  G2_TEXT_MAX_LINES,
  G2_TEXT_SAFE_WIDTH
} from "../src/even/g2-layout";
import { createInitialAppState } from "../src/state/app-state";
import { nextSceneFrame } from "../src/visual/animation-policy";
import { selectDebriefScene } from "../src/visual/scene-selection";
import { LIVE_TEST_DEBRIEF } from "./fixtures";

describe("G2 display", () => {
  it("shows the active refresh and saved age together on a detail card", () => {
    const state = {
      ...createInitialAppState("Direct public APIs"),
      brief: { ...LIVE_TEST_DEBRIEF, generatedAt: new Date(Date.now() - 7 * 60_000).toISOString() },
      connectionStatus: "offline" as const,
      cardIndex: LIVE_TEST_DEBRIEF.cards.findIndex((card) => card.id === "travel"),
      refreshing: true
    };
    expect(renderDebriefDisplay(state).split("\n")[0]).toMatch(/TRAVEL REFRESH.*STALE 7m/);
  });
  it("clips text to the hardware line and page limits", () => {
    const text = renderDisplayText([
      "This line is deliberately much longer than the G2 safe text width permits",
      "two",
      "three",
      "four",
      "five",
      "six",
      "seven",
      "eight",
      "nine"
    ]);
    const lines = text.split("\n");

    expect(lines).toHaveLength(G2_TEXT_MAX_LINES);
    expect(lines.every((line) => line.length <= G2_TEXT_MAX_LINE_LENGTH)).toBe(true);
  });

  it("shows reverse-geocoded live location provenance", () => {
    const state = {
      ...createInitialAppState("Direct public APIs"),
      brief: LIVE_TEST_DEBRIEF,
      connectionStatus: "online" as const,
      cardIndex: 0
    };
    const text = renderDebriefDisplay(state);

    expect(text).toContain("DEBRIEF //");
    expect(text).toContain("LIVE > Edmonton Green, London");
    expect(text).toContain("WEA > 21C cloudy");
    expect(text).toContain("TFL ! 1/20 lines affected");
    expect(text).toContain("AIR > Fair - European AQI 35");
    expect(text).toContain("NEWS > 5 current headline(s)");
    expect(text).not.toContain("TODO");
  });

  it("renders the ranked morning overview in builder order", () => {
    const cards = LIVE_TEST_DEBRIEF.cards.map((card) => card.id === "overview"
      ? { ...card, title: "Morning" }
      : card);
    const state = {
      ...createInitialAppState("Direct public APIs"),
      brief: {
        ...LIVE_TEST_DEBRIEF,
        summary: [
          "TfL: 3/20 affected",
          "Weather: 16C rain; rain 80%",
          "Air: Good - European AQI 18",
          "News: 5 current headline(s)"
        ],
        cards
      },
      connectionStatus: "online" as const,
      cardIndex: 0
    };
    const lines = renderDebriefDisplay(state).split("\n");

    expect(lines[0]).toContain("DEBRIEF MORNING");
    expect(lines[2]).toContain("TFL ! 3/20 affected");
    expect(lines[3]).toContain("WEA ! 16C rain; rain 80%");
  });

  it("marks cached data stale without losing its location", () => {
    const state = {
      ...createInitialAppState("Direct public APIs"),
      brief: { ...LIVE_TEST_DEBRIEF, stale: true },
      connectionStatus: "offline" as const,
      cardIndex: 0
    };

    const text = renderDebriefDisplay(state);
    expect(text).toContain("OFFLINE");
    expect(text).toContain("UPDATED");
    expect(text).toContain("Edmonton Green, London");
  });

  it("uses spare news rows for more headline text without repeating location", () => {
    const newsIndex = LIVE_TEST_DEBRIEF.cards.findIndex((card) => card.id === "news");
    const state = {
      ...createInitialAppState("Direct public APIs"),
      brief: LIVE_TEST_DEBRIEF,
      connectionStatus: "online" as const,
      cardIndex: newsIndex
    };
    const text = renderDebriefDisplay(state);
    const lines = text.split("\n");

    expect(lines).toHaveLength(8);
    expect(lines[0]).toContain("NEWS");
    expect(lines[1]).toContain("Current headline one");
    expect(text).toContain("wrap onto another");
    expect(text).toContain("Current headline five");
    expect(text).not.toContain("Edmonton Green");
  });

  it("scrolls Travel without changing its card identity", () => {
    const travelIndex = LIVE_TEST_DEBRIEF.cards.findIndex((card) => card.id === "travel");
    const firstPage = renderDebriefDisplay({
      ...createInitialAppState("Direct public APIs"),
      brief: LIVE_TEST_DEBRIEF,
      connectionStatus: "online",
      cardIndex: travelIndex,
      travelOffset: 0
    });
    const secondPage = renderDebriefDisplay({
      ...createInitialAppState("Direct public APIs"),
      brief: LIVE_TEST_DEBRIEF,
      connectionStatus: "online",
      cardIndex: travelIndex,
      travelOffset: 1
    });
    const finalWindow = renderDebriefDisplay({
      ...createInitialAppState("Direct public APIs"),
      brief: LIVE_TEST_DEBRIEF,
      connectionStatus: "online",
      cardIndex: travelIndex,
      travelOffset: 3
    });

    expect(firstPage).toContain("[ TRAVEL ]");
    expect(firstPage).toContain("3/5");
    expect(firstPage).toContain("Jubilee: Severe Delays");
    expect(firstPage).not.toContain("District: Minor Delays");
    expect(secondPage).toContain("[ TRAVEL ]");
    expect(secondPage).toContain("3/5");
    expect(secondPage).not.toContain("Jubilee: Severe Delays");
    expect(secondPage).toContain("District: Minor Delays");
    expect(finalWindow).toContain("Elizabeth line: Minor Delays");
    expect(finalWindow).toContain("London Tram: Minor Delays");
    expect(finalWindow).toContain("SCROLL [------#] 4-8/8");
  });

  it("uses text-native section styling for metrics", () => {
    const weatherIndex = LIVE_TEST_DEBRIEF.cards.findIndex((card) => card.id === "weather");
    const text = renderDebriefDisplay({
      ...createInitialAppState("Direct public APIs"),
      brief: LIVE_TEST_DEBRIEF,
      connectionStatus: "online",
      cardIndex: weatherIndex
    });

    expect(text).toContain("[ WEATHER ]");
    expect(text).toContain("NOW    21C cloudy");
    expect(text).toContain("FEELS  20C");
    expect(text).toContain("RAIN   [##-----] 30%");
  });

  it("uses focused density without changing container or navigation text", () => {
    const newsIndex = LIVE_TEST_DEBRIEF.cards.findIndex((card) => card.id === "news");
    const initial = createInitialAppState("Direct public APIs");
    const text = renderDebriefDisplay({
      ...initial,
      preferences: { ...initial.preferences, displayDensity: "focused" },
      brief: LIVE_TEST_DEBRIEF,
      connectionStatus: "online",
      cardIndex: newsIndex
    });

    expect(text.split("\n")).toHaveLength(6);
    expect(text.split("\n").every((line) => line.length <= G2_TEXT_MAX_LINE_LENGTH)).toBe(true);
  });

  it("wraps news into the seven available content rows", () => {
    const lines = expandedNewsLines(LIVE_TEST_DEBRIEF.cards.find((card) => card.id === "news")?.lines ?? []);

    expect(lines).toHaveLength(7);
    expect(lines.every((line) => line.length <= G2_TEXT_MAX_LINE_LENGTH)).toBe(true);
  });

  it("keeps the SDK text container inside the 576 by 288 display", () => {
    expect(G2_STARTUP_TEXT_CONTAINER_WIDTH).toBe(G2_TEXT_SAFE_WIDTH);
    expect(G2_STARTUP_TEXT_CONTAINER_X + G2_STARTUP_TEXT_CONTAINER_WIDTH).toBeLessThanOrEqual(G2_DISPLAY_WIDTH);
    expect(G2_STARTUP_TEXT_CONTAINER_Y + G2_STARTUP_TEXT_CONTAINER_HEIGHT).toBeLessThanOrEqual(G2_DISPLAY_HEIGHT);
  });

  it("keeps the pixel icon inside the G2 display without narrowing text", () => {
    expect(G2_STARTUP_TEXT_CONTAINER_WIDTH).toBe(G2_TEXT_SAFE_WIDTH);
    expect(G2_IMAGE_CONTAINER_X + G2_IMAGE_CONTAINER_WIDTH).toBeLessThanOrEqual(G2_DISPLAY_WIDTH);
    expect(G2_IMAGE_CONTAINER_Y + G2_IMAGE_CONTAINER_HEIGHT).toBeLessThanOrEqual(G2_DISPLAY_HEIGHT);
  });

  it("selects card-aware pixel scenes", () => {
    const initial = {
      ...createInitialAppState("Direct public APIs"),
      brief: LIVE_TEST_DEBRIEF,
      connectionStatus: "online" as const
    };
    const weatherIndex = LIVE_TEST_DEBRIEF.cards.findIndex((card) => card.id === "weather");
    const travelIndex = LIVE_TEST_DEBRIEF.cards.findIndex((card) => card.id === "travel");
    const newsIndex = LIVE_TEST_DEBRIEF.cards.findIndex((card) => card.id === "news");

    expect(selectDebriefScene(initial)).toMatchObject({ card: "overview", timePeriod: "night" });
    expect(selectDebriefScene({ ...initial, cardIndex: weatherIndex })).toMatchObject({
      card: "weather",
      weather: "cloud",
      isDay: false
    });
    expect(selectDebriefScene({ ...initial, cardIndex: travelIndex })).toMatchObject({
      card: "travel",
      travelState: "minor"
    });
    expect(selectDebriefScene({ ...initial, cardIndex: newsIndex }).card).toBe("news");
  });

  it("selects time, weather, and pollen scene variants", () => {
    const weatherIndex = LIVE_TEST_DEBRIEF.cards.findIndex((card) => card.id === "weather");
    const environmentIndex = LIVE_TEST_DEBRIEF.cards.findIndex((card) => card.id === "environment");
    const daylightBrief = {
      ...LIVE_TEST_DEBRIEF,
      generatedAt: "2026-07-09T12:00:00+01:00",
      visualContext: {
        ...LIVE_TEST_DEBRIEF.visualContext!,
        timePeriod: "day" as const,
        isDay: true,
        weather: "clear" as const,
        pollenType: "mugwort" as const,
        pollenLevel: "high" as const
      }
    };
    const state = {
      ...createInitialAppState("Direct public APIs"),
      brief: daylightBrief,
      connectionStatus: "online" as const
    };

    expect(selectDebriefScene(state)).toMatchObject({ card: "overview", timePeriod: "day" });
    expect(selectDebriefScene({ ...state, cardIndex: weatherIndex })).toMatchObject({
      card: "weather",
      weather: "clear",
      isDay: true
    });
    expect(selectDebriefScene({ ...state, cardIndex: environmentIndex })).toMatchObject({
      card: "environment",
      pollenType: "mugwort",
      pollenLevel: "high"
    });
  });

  it("cycles through all four animation frames", () => {
    expect(nextSceneFrame(0)).toBe(1);
    expect(nextSceneFrame(1)).toBe(2);
    expect(nextSceneFrame(2)).toBe(3);
    expect(nextSceneFrame(3)).toBe(0);
  });

  it("classifies every animated current-weather family without treating rain risk as rain", () => {
    const weatherIndex = LIVE_TEST_DEBRIEF.cards.findIndex((card) => card.id === "weather");
    const cases = [
      ["Now: 18C clear sky", "weather-clear-day"],
      ["Now: 18C overcast", "weather-cloud-day"],
      ["Now: 18C light rain", "weather-rain-day"],
      ["Now: 18C thunderstorm", "weather-storm-day"],
      ["Now: 2C snow showers", "weather-snow-day"],
      ["Now: 10C fog", "weather-fog-day"]
    ] as const;

    for (const [currentWeather, expected] of cases) {
      const cards = LIVE_TEST_DEBRIEF.cards.map((card) => card.id === "weather"
        ? { ...card, lines: [currentWeather, "Rain risk: 80%"] }
        : card);
      const state = {
        ...createInitialAppState("Direct public APIs"),
        brief: {
          ...LIVE_TEST_DEBRIEF,
          generatedAt: "2026-07-09T12:00:00+01:00",
          cards,
          visualContext: undefined
        },
        connectionStatus: "online" as const,
        cardIndex: weatherIndex
      };
      expect(selectDebriefScene(state)).toMatchObject({
        card: "weather",
        weather: expected.replace("weather-", "").replace("-day", "")
      });
    }
  });

  it("classifies clean, moderate, high-pollen, and poor air animations", () => {
    const environmentIndex = LIVE_TEST_DEBRIEF.cards.findIndex((card) => card.id === "environment");
    const cases = [
      [["AQI: Good - European AQI 12", "Pollen: Low"], "normal", "low"],
      [["AQI: Fair - European AQI 28", "Pollen: Low"], "info", "low"],
      [["AQI: Fair - European AQI 28", "Pollen: High", "Top: Grass"], "info", "high"],
      [["AQI: Poor - European AQI 68", "Pollen: Moderate"], "warning", "moderate"]
    ] as const;

    for (const [lines, severity, pollenLevel] of cases) {
      const cards = LIVE_TEST_DEBRIEF.cards.map((card) => card.id === "environment"
        ? { ...card, lines: [...lines], severity }
        : card);
      const state = {
        ...createInitialAppState("Direct public APIs"),
        brief: { ...LIVE_TEST_DEBRIEF, cards, visualContext: undefined },
        connectionStatus: "online" as const,
        cardIndex: environmentIndex
      };
      const scene = selectDebriefScene(state);
      expect(scene).toMatchObject({ card: "environment", severity, pollenLevel });
    }
  });
});
