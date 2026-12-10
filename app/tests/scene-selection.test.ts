import { describe, expect, it } from "vitest";
import { createInitialAppState } from "../src/state/app-state";
import { selectDebriefScene } from "../src/visual/scene-selection";
import { LIVE_TEST_DEBRIEF } from "./fixtures";

describe("Debrief scene selection", () => {
  it("selects overview summer day and winter night", () => {
    const state = {
      ...createInitialAppState("Direct public APIs"),
      brief: LIVE_TEST_DEBRIEF,
      connectionStatus: "online" as const,
      cardIndex: 0
    };
    expect(selectDebriefScene({
      ...state,
      brief: {
        ...LIVE_TEST_DEBRIEF,
        visualContext: {
          ...LIVE_TEST_DEBRIEF.visualContext!,
          season: "summer",
          timePeriod: "day",
          isDay: true
        }
      }
    })).toMatchObject({ card: "overview", season: "summer", timePeriod: "day" });
    expect(selectDebriefScene({
      ...state,
      brief: {
        ...LIVE_TEST_DEBRIEF,
        visualContext: {
          ...LIVE_TEST_DEBRIEF.visualContext!,
          season: "winter",
          timePeriod: "night",
          isDay: false
        }
      }
    })).toMatchObject({ card: "overview", season: "winter", timePeriod: "night" });
  });

  it("selects rainy night, spring pollen, suspended winter travel, and news", () => {
    const base = {
      ...createInitialAppState("Direct public APIs"),
      brief: {
        ...LIVE_TEST_DEBRIEF,
        visualContext: {
          ...LIVE_TEST_DEBRIEF.visualContext!,
          season: "spring" as const,
          timePeriod: "night" as const,
          isDay: false,
          weather: "rain" as const,
          pollenType: "birch" as const,
          pollenLevel: "high" as const,
          travelState: "suspended" as const
        }
      },
      connectionStatus: "online" as const
    };
    const cardIndex = (id: string) => LIVE_TEST_DEBRIEF.cards.findIndex((card) => card.id === id);
    expect(selectDebriefScene({ ...base, cardIndex: cardIndex("weather") })).toMatchObject({
      card: "weather", weather: "rain", isDay: false
    });
    expect(selectDebriefScene({ ...base, cardIndex: cardIndex("environment") })).toMatchObject({
      card: "environment", season: "spring", pollenType: "birch", pollenLevel: "high"
    });
    expect(selectDebriefScene({
      ...base,
      brief: {
        ...base.brief,
        visualContext: { ...base.brief.visualContext, season: "winter" }
      },
      cardIndex: cardIndex("travel")
    })).toMatchObject({ card: "travel", season: "winter", travelState: "suspended" });
    expect(selectDebriefScene({ ...base, cardIndex: cardIndex("news") }).card).toBe("news");
  });

  it("derives a safe fallback for an old cached brief without visual context", () => {
    const scene = selectDebriefScene({
      ...createInitialAppState("Direct public APIs"),
      brief: { ...LIVE_TEST_DEBRIEF, visualContext: undefined },
      connectionStatus: "offline",
      cardIndex: 0
    });
    expect(scene.card).toBe("overview");
    expect(["spring", "summer", "autumn", "winter"]).toContain(scene.season);
    expect(["clear", "cloud", "rain", "storm", "snow", "fog"]).toContain(scene.weather);
  });
});
