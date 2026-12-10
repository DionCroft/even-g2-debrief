import { describe, expect, it, vi } from "vitest";
import { LIVE_TEST_DEBRIEF } from "./fixtures";
import { applyPreferencesToBrief } from "../src/preferences/apply-preferences";
import {
  createDefaultPreferences,
  LEGACY_PREFERENCES_STORAGE_KEY,
  loadDebriefPreferences,
  normalizePreferences,
  PREFERENCES_STORAGE_KEY,
  PreferenceStorage,
  saveDebriefPreferences
} from "../src/preferences/debrief-preferences";

describe("Debrief preferences", () => {
  it("uses safe defaults when storage is empty or malformed", () => {
    const warning = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const storage = memoryStorage();
    expect(loadDebriefPreferences(createDefaultPreferences(600), storage).refreshSeconds).toBe(600);

    storage.setItem(PREFERENCES_STORAGE_KEY, "not json");
    const restored = loadDebriefPreferences(createDefaultPreferences(), storage);
    expect(restored.temperatureUnit).toBe("celsius");
    expect(restored.visibleCards).toEqual(["weather", "travel", "environment", "news"]);
    expect(warning).toHaveBeenCalledOnce();
    warning.mockRestore();
  });

  it("round-trips validated settings and preserves card order", () => {
    const storage = memoryStorage();
    const preferences = normalizePreferences({
      ...createDefaultPreferences(),
      temperatureUnit: "fahrenheit",
      newsFocus: "technology",
      displayDensity: "focused",
      animationMode: "calm",
      cardOrder: ["news", "weather", "travel", "environment"],
      preferredTflLines: ["Victoria", "Central"]
    });

    expect(saveDebriefPreferences(preferences, storage)).toBe(true);
    expect(loadDebriefPreferences(createDefaultPreferences(), storage)).toEqual(preferences);
  });

  it("migrates version 1 reduced motion without losing unrelated settings", () => {
    const storage = memoryStorage();
    storage.setItem(LEGACY_PREFERENCES_STORAGE_KEY, JSON.stringify({
      version: 1,
      preferences: {
        ...createDefaultPreferences(),
        animationMode: undefined,
        reducedMotion: true,
        temperatureUnit: "fahrenheit",
        newsFocus: "technology",
        cardOrder: ["news", "weather", "travel", "environment"]
      }
    }));

    const migrated = loadDebriefPreferences(createDefaultPreferences(), storage);

    expect(migrated.animationMode).toBe("reduced");
    expect(migrated.temperatureUnit).toBe("fahrenheit");
    expect(migrated.newsFocus).toBe("technology");
    expect(migrated.cardOrder[0]).toBe("news");
    expect(storage.getItem(PREFERENCES_STORAGE_KEY)).toContain('"version":2');
    expect(storage.getItem(LEGACY_PREFERENCES_STORAGE_KEY)).toBeNull();
  });

  it("migrates version 1 motion false and missing values to standard", () => {
    for (const reducedMotion of [false, undefined]) {
      const storage = memoryStorage();
      storage.setItem(LEGACY_PREFERENCES_STORAGE_KEY, JSON.stringify({
        version: 1,
        preferences: {
          ...createDefaultPreferences(),
          animationMode: undefined,
          reducedMotion
        }
      }));
      expect(loadDebriefPreferences(createDefaultPreferences(), storage).animationMode).toBe("standard");
    }
  });

  it("keeps Overview mandatory while applying visibility and card order", () => {
    const preferences = normalizePreferences({
      ...createDefaultPreferences(),
      visibleCards: ["news", "weather"],
      cardOrder: ["news", "weather", "travel", "environment"]
    });
    const brief = applyPreferencesToBrief(LIVE_TEST_DEBRIEF, preferences);

    expect(brief.cards.map((card) => card.id)).toEqual(["overview", "news", "weather"]);
  });

  it("moves affected preferred TfL lines to the front without dropping lines", () => {
    const preferences = normalizePreferences({
      ...createDefaultPreferences(),
      preferredTflLines: ["District", "Victoria"]
    });
    const brief = applyPreferencesToBrief(LIVE_TEST_DEBRIEF, preferences);
    const travel = brief.cards.find((card) => card.id === "travel");

    expect(travel?.lines[0]).toBe("TfL: 8/20 affected");
    expect(travel?.lines[1]).toBe("District: Minor Delays");
    expect(travel?.lines).toHaveLength(9);
  });
});

function memoryStorage(): PreferenceStorage {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    },
    removeItem: (key) => {
      values.delete(key);
    }
  };
}
