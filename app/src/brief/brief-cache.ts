import { Debrief, DebriefCard } from "../api/types";
import { buildFallbackVisualContext } from "../visual/scene-context";

export const BRIEF_CACHE_KEY = "debrief:last-successful-brief:v1";
export const BRIEF_CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1000;

const CACHE_VERSION = 1;

export interface BriefStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

interface BriefCacheEnvelope {
  readonly version: number;
  readonly savedAt: string;
  readonly brief: Debrief;
}

export interface CachedBrief {
  readonly brief: Debrief;
  readonly savedAt: string;
}

export function saveCachedBrief(
  brief: Debrief,
  storage: BriefStorage | null = browserStorage(),
  now = new Date()
): boolean {
  if (!storage || !isDebrief(brief)) {
    return false;
  }

  const envelope: BriefCacheEnvelope = {
    version: CACHE_VERSION,
    savedAt: now.toISOString(),
    brief
  };

  try {
    storage.setItem(BRIEF_CACHE_KEY, JSON.stringify(envelope));
    return true;
  } catch (error) {
    console.warn("Debrief could not save its offline brief.", error);
    return false;
  }
}

export function loadCachedBrief(
  storage: BriefStorage | null = browserStorage(),
  now = new Date(),
  maxAgeMs = BRIEF_CACHE_MAX_AGE_MS,
  visualFallback: { readonly timezone: string; readonly latitude: number } = {
    timezone: "Europe/London",
    latitude: 51.5072
  }
): CachedBrief | null {
  if (!storage) {
    return null;
  }

  try {
    const raw = storage.getItem(BRIEF_CACHE_KEY);
    if (!raw) {
      return null;
    }

    const parsed: unknown = JSON.parse(raw);
    if (!isCacheEnvelope(parsed) || isExpired(parsed.brief.generatedAt, now, maxAgeMs)) {
      storage.removeItem(BRIEF_CACHE_KEY);
      return null;
    }

    return {
      savedAt: parsed.savedAt,
      brief: markCached({
        ...parsed.brief,
        visualContext: isVisualContext(parsed.brief.visualContext)
          ? parsed.brief.visualContext
          : buildFallbackVisualContext(
            parsed.brief,
            visualFallback.timezone,
            visualFallback.latitude
          )
      })
    };
  } catch (error) {
    console.warn("Debrief could not restore its offline brief.", error);
    safelyRemove(storage);
    return null;
  }
}

function markCached(brief: Debrief): Debrief {
  return {
    ...brief,
    status: brief.status === "error" ? "error" : "partial",
    stale: true,
    sourceStatus: {
      ...brief.sourceStatus,
      connectivity: "cached"
    }
  };
}

function isExpired(generatedAt: string, now: Date, maxAgeMs: number): boolean {
  const generatedTime = new Date(generatedAt).getTime();
  if (!Number.isFinite(generatedTime)) {
    return true;
  }
  return now.getTime() - generatedTime > Math.max(0, maxAgeMs);
}

function isCacheEnvelope(value: unknown): value is BriefCacheEnvelope {
  if (!isRecord(value)) {
    return false;
  }
  return value.version === CACHE_VERSION &&
    typeof value.savedAt === "string" &&
    Number.isFinite(new Date(value.savedAt).getTime()) &&
    isDebrief(value.brief);
}

function isDebrief(value: unknown): value is Debrief {
  if (!isRecord(value)) {
    return false;
  }

  return typeof value.generatedAt === "string" &&
    Number.isFinite(new Date(value.generatedAt).getTime()) &&
    typeof value.locationLabel === "string" &&
    (value.locationSource === "configured" || value.locationSource === "live") &&
    typeof value.title === "string" &&
    (value.status === "ok" || value.status === "partial" || value.status === "error") &&
    typeof value.stale === "boolean" &&
    isStringArray(value.summary) &&
    Array.isArray(value.cards) && value.cards.every(isDebriefCard) &&
    isStringRecord(value.sourceStatus);
}

function isDebriefCard(value: unknown): value is DebriefCard {
  if (!isRecord(value)) {
    return false;
  }
  return typeof value.id === "string" &&
    typeof value.title === "string" &&
    (value.severity === "normal" || value.severity === "info" || value.severity === "warning" || value.severity === "critical") &&
    isStringArray(value.lines);
}

function isVisualContext(value: unknown): value is NonNullable<Debrief["visualContext"]> {
  if (!isRecord(value)) return false;
  return typeof value.timezone === "string" &&
    typeof value.latitude === "number" &&
    (value.hemisphere === "northern" || value.hemisphere === "southern") &&
    ["spring", "summer", "autumn", "winter"].includes(String(value.season)) &&
    ["dawn", "day", "evening", "night"].includes(String(value.timePeriod)) &&
    typeof value.isDay === "boolean" &&
    ["clear", "cloud", "rain", "storm", "snow", "fog"].includes(String(value.weather)) &&
    ["calm", "breezy", "windy"].includes(String(value.windLevel)) &&
    ["none", "light", "heavy"].includes(String(value.rainLevel)) &&
    ["none", "grass", "birch", "mugwort", "ragweed"].includes(String(value.pollenType)) &&
    ["none", "low", "moderate", "high", "very-high"].includes(String(value.pollenLevel)) &&
    ["good", "minor", "major", "suspended"].includes(String(value.travelState));
}

function isStringArray(value: unknown): value is readonly string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isStringRecord(value: unknown): value is Record<string, string> {
  return isRecord(value) && Object.values(value).every((item) => typeof item === "string");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function browserStorage(): BriefStorage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function safelyRemove(storage: BriefStorage): void {
  try {
    storage.removeItem(BRIEF_CACHE_KEY);
  } catch {
    // Storage may be disabled in a restricted WebView; the app remains usable.
  }
}
