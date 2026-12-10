import type { AnimationMode } from "../visual/animation-policy";

export type { AnimationMode } from "../visual/animation-policy";

export const PREFERENCES_STORAGE_KEY = "debrief:preferences:v2";
export const LEGACY_PREFERENCES_STORAGE_KEY = "debrief:preferences:v1";

export const DETAIL_CARD_IDS = ["weather", "travel", "environment", "news"] as const;
export type DetailCardId = typeof DETAIL_CARD_IDS[number];

export const NEWS_FOCUS_OPTIONS = [
  "uk-world",
  "uk",
  "world",
  "technology",
  "business",
  "science"
] as const;
export type NewsFocus = typeof NEWS_FOCUS_OPTIONS[number];

export type TemperatureUnit = "celsius" | "fahrenheit";
export type DisplayDensity = "standard" | "focused";
export type RefreshSeconds = 120 | 300 | 600 | 900;

export const REFRESH_OPTIONS: readonly RefreshSeconds[] = [120, 300, 600, 900];
export const ANIMATION_MODE_OPTIONS: readonly AnimationMode[] = [
  "reduced",
  "calm",
  "standard",
  "expressive"
];

export const TFL_LINE_OPTIONS = [
  "Bakerloo",
  "Central",
  "Circle",
  "District",
  "DLR",
  "Elizabeth line",
  "Hammersmith & City",
  "Jubilee",
  "Liberty",
  "Lioness",
  "Metropolitan",
  "Mildmay",
  "Northern",
  "Piccadilly",
  "Suffragette",
  "Victoria",
  "Waterloo & City",
  "Weaver",
  "Windrush",
  "London Tram"
] as const;

export interface DebriefPreferences {
  readonly temperatureUnit: TemperatureUnit;
  readonly newsFocus: NewsFocus;
  readonly refreshSeconds: RefreshSeconds;
  readonly displayDensity: DisplayDensity;
  readonly animationMode: AnimationMode;
  readonly visibleCards: readonly DetailCardId[];
  readonly cardOrder: readonly DetailCardId[];
  readonly preferredTflLines: readonly string[];
}

export interface PreferenceStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

interface PreferenceEnvelopeV2 {
  readonly version: 2;
  readonly preferences: DebriefPreferences;
}

export function createDefaultPreferences(refreshSeconds = 300): DebriefPreferences {
  return {
    temperatureUnit: "celsius",
    newsFocus: "uk-world",
    refreshSeconds: closestRefreshOption(refreshSeconds),
    displayDensity: "standard",
    animationMode: "standard",
    visibleCards: [...DETAIL_CARD_IDS],
    cardOrder: [...DETAIL_CARD_IDS],
    preferredTflLines: []
  };
}

export function normalizePreferences(
  value: unknown,
  defaults = createDefaultPreferences()
): DebriefPreferences {
  if (!isRecord(value)) {
    return clonePreferences(defaults);
  }

  return {
    temperatureUnit: isTemperatureUnit(value.temperatureUnit)
      ? value.temperatureUnit
      : defaults.temperatureUnit,
    newsFocus: isNewsFocus(value.newsFocus) ? value.newsFocus : defaults.newsFocus,
    refreshSeconds: isRefreshSeconds(value.refreshSeconds)
      ? value.refreshSeconds
      : defaults.refreshSeconds,
    displayDensity: isDisplayDensity(value.displayDensity)
      ? value.displayDensity
      : defaults.displayDensity,
    animationMode: isAnimationMode(value.animationMode)
      ? value.animationMode
      : typeof value.reducedMotion === "boolean"
        ? value.reducedMotion ? "reduced" : "standard"
        : defaults.animationMode,
    visibleCards: normalizeCardList(value.visibleCards, defaults.visibleCards),
    cardOrder: normalizeCardOrder(value.cardOrder, defaults.cardOrder),
    preferredTflLines: normalizeTflLines(value.preferredTflLines)
  };
}

export function loadDebriefPreferences(
  defaults = createDefaultPreferences(),
  storage: PreferenceStorage | null = browserStorage()
): DebriefPreferences {
  if (!storage) {
    return clonePreferences(defaults);
  }

  try {
    const current = readEnvelope(storage.getItem(PREFERENCES_STORAGE_KEY));
    if (current?.version === 2) {
      return normalizePreferences(current.preferences, defaults);
    }

    if (storage.getItem(PREFERENCES_STORAGE_KEY)) {
      safelyRemove(storage, PREFERENCES_STORAGE_KEY);
    }

    const legacy = readEnvelope(storage.getItem(LEGACY_PREFERENCES_STORAGE_KEY));
    if (legacy?.version === 1) {
      const migrated = normalizePreferences(legacy.preferences, defaults);
      if (saveDebriefPreferences(migrated, storage)) {
        safelyRemove(storage, LEGACY_PREFERENCES_STORAGE_KEY);
      }
      return migrated;
    }

    if (storage.getItem(LEGACY_PREFERENCES_STORAGE_KEY)) {
      safelyRemove(storage, LEGACY_PREFERENCES_STORAGE_KEY);
    }
    return clonePreferences(defaults);
  } catch (error) {
    console.warn("Debrief could not restore its preferences.", error);
    safelyRemove(storage, PREFERENCES_STORAGE_KEY);
    return clonePreferences(defaults);
  }
}

export function saveDebriefPreferences(
  preferences: DebriefPreferences,
  storage: PreferenceStorage | null = browserStorage()
): boolean {
  if (!storage) {
    return false;
  }

  const envelope: PreferenceEnvelopeV2 = {
    version: 2,
    preferences: normalizePreferences(preferences)
  };
  try {
    storage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(envelope));
    return true;
  } catch (error) {
    console.warn("Debrief could not save its preferences.", error);
    return false;
  }
}

export function newsSectionForFocus(focus: NewsFocus): string {
  switch (focus) {
    case "uk": return "uk-news";
    case "world": return "world";
    case "technology": return "technology";
    case "business": return "business";
    case "science": return "science";
    default: return "uk-news|world";
  }
}

export function newsFocusLabel(focus: NewsFocus): string {
  switch (focus) {
    case "uk-world": return "UK and world";
    case "uk": return "UK";
    case "world": return "World";
    case "technology": return "Technology";
    case "business": return "Business";
    case "science": return "Science";
  }
}

function readEnvelope(raw: string | null): Record<string, unknown> | null {
  if (!raw) return null;
  const parsed: unknown = JSON.parse(raw);
  return isRecord(parsed) ? parsed : null;
}

function normalizeCardList(value: unknown, fallback: readonly DetailCardId[]): DetailCardId[] {
  if (!Array.isArray(value)) return [...fallback];
  return DETAIL_CARD_IDS.filter((cardId) => value.includes(cardId));
}

function normalizeCardOrder(value: unknown, fallback: readonly DetailCardId[]): DetailCardId[] {
  const supplied = Array.isArray(value)
    ? value.filter((cardId, index): cardId is DetailCardId =>
      isDetailCardId(cardId) && value.indexOf(cardId) === index
    )
    : [...fallback];
  return [
    ...supplied,
    ...DETAIL_CARD_IDS.filter((cardId) => !supplied.includes(cardId))
  ];
}

function isDetailCardId(value: unknown): value is DetailCardId {
  return typeof value === "string" && DETAIL_CARD_IDS.includes(value as DetailCardId);
}

function normalizeTflLines(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return TFL_LINE_OPTIONS.filter((line) => value.includes(line));
}

function clonePreferences(preferences: DebriefPreferences): DebriefPreferences {
  return {
    ...preferences,
    visibleCards: [...preferences.visibleCards],
    cardOrder: [...preferences.cardOrder],
    preferredTflLines: [...preferences.preferredTflLines]
  };
}

function closestRefreshOption(value: number): RefreshSeconds {
  if (!Number.isFinite(value)) return 300;
  return REFRESH_OPTIONS.reduce((closest, option) =>
    Math.abs(option - value) < Math.abs(closest - value) ? option : closest
  );
}

function isTemperatureUnit(value: unknown): value is TemperatureUnit {
  return value === "celsius" || value === "fahrenheit";
}

function isNewsFocus(value: unknown): value is NewsFocus {
  return typeof value === "string" && NEWS_FOCUS_OPTIONS.includes(value as NewsFocus);
}

function isRefreshSeconds(value: unknown): value is RefreshSeconds {
  return typeof value === "number" && REFRESH_OPTIONS.includes(value as RefreshSeconds);
}

function isDisplayDensity(value: unknown): value is DisplayDensity {
  return value === "standard" || value === "focused";
}

function isAnimationMode(value: unknown): value is AnimationMode {
  return typeof value === "string" && ANIMATION_MODE_OPTIONS.includes(value as AnimationMode);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function browserStorage(): PreferenceStorage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function safelyRemove(storage: PreferenceStorage, key: string): void {
  try {
    storage.removeItem(key);
  } catch {
    // Restricted WebViews can disable storage; defaults keep the app usable.
  }
}
