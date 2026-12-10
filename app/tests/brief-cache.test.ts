import { describe, expect, it, vi } from "vitest";
import {
  BRIEF_CACHE_KEY,
  BriefStorage,
  loadCachedBrief,
  saveCachedBrief
} from "../src/brief/brief-cache";
import { formatAgeLabel, formatAgeShort } from "../src/utils/format";
import { LIVE_TEST_DEBRIEF } from "./fixtures";

describe("persistent brief cache", () => {
  it("restores the last successful brief as stale cached data", () => {
    const storage = new MemoryStorage();
    const saved = saveCachedBrief(
      LIVE_TEST_DEBRIEF,
      storage,
      new Date("2026-07-09T21:01:00+01:00")
    );
    const cached = loadCachedBrief(
      storage,
      new Date("2026-07-09T21:18:00+01:00")
    );

    expect(saved).toBe(true);
    expect(cached?.brief.locationLabel).toBe("Edmonton Green, London");
    expect(cached?.brief.stale).toBe(true);
    expect(cached?.brief.status).toBe("partial");
    expect(cached?.brief.sourceStatus.connectivity).toBe("cached");
  });

  it("removes malformed and expired cache entries", () => {
    const malformed = new MemoryStorage();
    malformed.setItem(BRIEF_CACHE_KEY, "{\"version\":1}");
    expect(loadCachedBrief(malformed)).toBeNull();
    expect(malformed.getItem(BRIEF_CACHE_KEY)).toBeNull();

    const expired = new MemoryStorage();
    saveCachedBrief(LIVE_TEST_DEBRIEF, expired, new Date("2026-07-09T21:01:00+01:00"));
    expect(loadCachedBrief(expired, new Date("2026-07-10T22:00:01+01:00"))).toBeNull();
    expect(expired.getItem(BRIEF_CACHE_KEY)).toBeNull();
  });

  it("remains safe when WebView storage is unavailable", () => {
    const warning = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const denied: BriefStorage = {
      getItem: () => { throw new Error("Storage denied"); },
      setItem: () => { throw new Error("Storage denied"); },
      removeItem: () => { throw new Error("Storage denied"); }
    };

    expect(saveCachedBrief(LIVE_TEST_DEBRIEF, denied)).toBe(false);
    expect(loadCachedBrief(denied)).toBeNull();
    expect(warning).toHaveBeenCalledTimes(2);
    warning.mockRestore();
  });

  it("formats compact and companion-friendly cache ages", () => {
    const now = new Date("2026-07-09T21:18:00+01:00");
    expect(formatAgeShort(LIVE_TEST_DEBRIEF.generatedAt, now)).toBe("18m");
    expect(formatAgeLabel(LIVE_TEST_DEBRIEF.generatedAt, now)).toBe("18 minutes ago");
  });

  it("adds a safe visual context to older cached briefs", () => {
    const storage = new MemoryStorage();
    saveCachedBrief({ ...LIVE_TEST_DEBRIEF, visualContext: undefined }, storage);

    const cached = loadCachedBrief(
      storage,
      new Date("2026-07-09T22:00:00+01:00"),
      24 * 60 * 60 * 1000,
      { timezone: "Europe/London", latitude: 51.5 }
    );

    expect(cached?.brief.visualContext).toMatchObject({
      timezone: "Europe/London",
      hemisphere: "northern",
      season: "summer"
    });
  });
});

class MemoryStorage implements BriefStorage {
  private readonly values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }

  removeItem(key: string): void {
    this.values.delete(key);
  }
}
