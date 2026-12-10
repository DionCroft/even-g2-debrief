import "./styles/app.css";
import { StandaloneBriefClient } from "./api/standalone-client";
import { LocationUpdate } from "./api/types";
import { currentCard, nextCardIndex, previousCardIndex, withBrief } from "./brief/card-state";
import { clampTravelOffset, travelMaxOffset } from "./brief/card-pages";
import {
  BRIEF_CACHE_MAX_AGE_MS,
  loadCachedBrief,
  saveCachedBrief
} from "./brief/brief-cache";
import { createDevelopmentFallbackBrief, RefreshController } from "./brief/refresh-controller";
import { createEvenClient } from "./even/even-client";
import { renderDebriefDisplay } from "./even/display";
import { bindEvenInputEvents } from "./even/input-events";
import {
  DebriefIconFrame,
  cachePixelSceneFrames
} from "./even/pixel-icons";
import { createInitialAppState, AppState } from "./state/app-state";
import { createCompanionUi } from "./ui/companion-ui";
import { formatAgeLabel } from "./utils/format";
import { applyPreferencesToBrief } from "./preferences/apply-preferences";
import {
  createDefaultPreferences,
  DebriefPreferences,
  loadDebriefPreferences,
  normalizePreferences,
  saveDebriefPreferences
} from "./preferences/debrief-preferences";
import {
  animationIntervalMs,
  frameAfterSceneSelection,
  nextSceneFrame
} from "./visual/animation-policy";
import { selectDebriefScene } from "./visual/scene-selection";
import { sceneDescriptorSignature } from "./visual/scene-signature";

const DEFAULT_LATITUDE = finiteEnvironmentNumber(import.meta.env.VITE_DEBRIEF_DEFAULT_LATITUDE, 51.5072);
const DEFAULT_LONGITUDE = finiteEnvironmentNumber(import.meta.env.VITE_DEBRIEF_DEFAULT_LONGITUDE, -0.1276);
const DEFAULT_LOCATION_LABEL = import.meta.env.VITE_DEBRIEF_DEFAULT_LOCATION_LABEL?.trim() || "London";
const DEFAULT_TIMEZONE = import.meta.env.VITE_DEBRIEF_TIMEZONE?.trim() || "Europe/London";
const NEWS_API_URL = import.meta.env.DEV
  ? import.meta.env.VITE_DEBRIEF_NEWS_API_URL?.trim() || undefined
  : undefined;
const REFRESH_SECONDS = Number(
  import.meta.env.VITE_DEBRIEF_REFRESH_SECONDS || 300
);
const SHOW_DEV_TOOLS = import.meta.env.DEV && import.meta.env.VITE_SHOW_DEV_TOOLS !== "false";
const ICON_ANIMATION_OVERRIDE_MS = import.meta.env.DEV
  ? Number(import.meta.env.VITE_DEBRIEF_ICON_ANIMATION_MS || "")
  : undefined;

function startDebriefApp(): void {
  const root = document.querySelector<HTMLDivElement>("#app");

  if (!root) {
    console.warn("Debrief could not find #app.");
    return;
  }

  const evenClient = createEvenClient();
  const preferenceDefaults = createDefaultPreferences(
    Number.isFinite(REFRESH_SECONDS) ? REFRESH_SECONDS : 300
  );
  const preferences = loadDebriefPreferences(preferenceDefaults);
  const client = new StandaloneBriefClient({
    defaultLocation: {
      latitude: DEFAULT_LATITUDE,
      longitude: DEFAULT_LONGITUDE,
      label: DEFAULT_LOCATION_LABEL,
      source: "configured",
      timezone: DEFAULT_TIMEZONE
    },
    newsApiUrl: NEWS_API_URL,
    preferences
  });
  const cachedBrief = loadCachedBrief(
    undefined,
    new Date(),
    BRIEF_CACHE_MAX_AGE_MS,
    { timezone: DEFAULT_TIMEZONE, latitude: DEFAULT_LATITUDE }
  );
  let sourceBrief = cachedBrief?.brief ?? null;
  let state: AppState = createInitialAppState("Direct public APIs", preferences);
  if (cachedBrief) {
    const restoredBrief = applyPreferencesToBrief(cachedBrief.brief, preferences);
    state = {
      ...state,
      ...withBrief(state, restoredBrief, "offline"),
      lastRefreshMessage: `Saved brief restored; updated ${formatAgeLabel(cachedBrief.brief.generatedAt)}.`
    };
  }
  let iconFrame: DebriefIconFrame = 0;
  let iconAnimationTimer: number | null = null;
  let activeSceneSignature = "";
  let pendingCard: "weather" | "travel" | null = null;

  const companionUi = createCompanionUi(root, {
    onRefresh: refreshNow,
    onNextPage: nextPage,
    onPreviousPage: previousPage,
    onSelectCard: selectCard,
    onUseLiveLocation: useLiveLocation,
    onPreferencesChange: updatePreferences,
    onResetPreferences: resetPreferences
  }, {
    showDevTools: SHOW_DEV_TOOLS
  });

  const refreshController = new RefreshController({
    client,
    refreshSeconds: preferences.refreshSeconds,
    initialBrief: cachedBrief?.brief,
    onBrief(brief, status, errorMessage) {
      if (status === "online") {
        saveCachedBrief(brief);
      }
      sourceBrief = brief;
      const personalizedBrief = applyPreferencesToBrief(brief, state.preferences);
      const cardState = withBrief(state, personalizedBrief, status);
      const requestedIndex = personalizedBrief.cards.findIndex((card) => card.id === pendingCard);
      if (requestedIndex >= 0) pendingCard = null;
      state = {
        ...state,
        ...cardState,
        cardIndex: requestedIndex >= 0 ? requestedIndex : cardState.cardIndex,
        travelOffset: requestedIndex >= 0 ? 0 : clampTravelOffset(currentCard(cardState), state.travelOffset),
        lastFetchError: errorMessage ?? "",
        lastRefreshMessage: status === "online"
          ? "Brief updated"
          : status === "offline"
            ? `Offline / stale: ${errorMessage ?? "public data unavailable"}`
            : `Development fallback: ${errorMessage ?? "public data unavailable"}`
      };
      render();
    },
    onError(message) {
      state = {
        ...state,
        connectionStatus: "offline",
        lastFetchError: message,
        lastRefreshMessage: `Offline / stale: ${message}`
      };
      render();
    },
    developmentFallback: import.meta.env.DEV ? createDevelopmentFallbackBrief() : undefined
  });

  bindEvenInputEvents(evenClient, {
    onNextCard: nextCard,
    onNextPage: nextPage,
    onPreviousPage: previousPage,
    onExit: requestSystemExit,
    onOpenCard: openMenuCard,
    onRefresh: refreshNow
  });

  syncPixelIconAnimation();
  document.addEventListener("visibilitychange", handleVisibilityChange);
  window.addEventListener("pagehide", cleanupApplication, { once: true });

  render();
  void initializeApplication();

  async function initializeApplication(): Promise<void> {
    // Put an available saved brief in the startup payload itself.
    const result = await evenClient.initialize(state.brief ? renderDebriefDisplay(state) : undefined);
    state = {
      ...state,
      bridgeAvailable: result.bridgeAvailable,
      lastRefreshMessage: state.lastFetchError || state.connectionStatus !== "loading"
        ? state.lastRefreshMessage
        : result.message
    };
    render();

    // Location permission, G2 location and reverse geocoding can take several
    // seconds in a phone WebView. Start with the configured city so the display
    // never remains stuck on the startup screen, then replace it with live data.
    refreshController.start();
    await usePreferredLocation(true);
  }

  async function refreshNow(): Promise<void> {
    if (state.refreshing) return;
    state = { ...state, refreshing: true };
    render();
    companionUi.setMessage("Refreshing brief...");
    try {
      await refreshController.refresh(true);
    } finally {
      state = { ...state, refreshing: false };
      render();
    }
  }

  function openMenuCard(id: "weather" | "travel"): void {
    const index = state.brief?.cards.findIndex((card) => card.id === id) ?? -1;
    if (index >= 0) {
      selectCard(index);
    } else if (state.preferences.visibleCards.includes(id)) {
      pendingCard = id;
    }
  }

  function nextCard(): void {
    pendingCard = null;
    const total = state.brief?.cards.length ?? 0;
    state = {
      ...state,
      cardIndex: nextCardIndex(state.cardIndex, total),
      travelOffset: 0
    };
    render();
  }

  function selectCard(index: number): void {
    const total = state.brief?.cards.length ?? 0;
    if (!Number.isInteger(index) || index < 0 || index >= total) {
      return;
    }
    pendingCard = null;
    state = { ...state, cardIndex: index, travelOffset: 0 };
    render();
  }

  function nextPage(): void {
    const card = currentCard(state);
    const maxOffset = travelMaxOffset(card);
    if (card?.id === "travel" && state.travelOffset < maxOffset) {
      state = { ...state, travelOffset: state.travelOffset + 1 };
      render();
      return;
    }
    nextCard();
  }

  function previousPage(): void {
    pendingCard = null;
    if (state.travelOffset > 0) {
      state = { ...state, travelOffset: state.travelOffset - 1 };
      render();
      return;
    }

    const total = state.brief?.cards.length ?? 0;
    const previousIndex = previousCardIndex(state.cardIndex, total);
    const previousCard = state.brief?.cards[previousIndex] ?? null;
    state = {
      ...state,
      cardIndex: previousIndex,
      travelOffset: travelMaxOffset(previousCard)
    };
    render();
  }

  async function useLiveLocation(): Promise<void> {
    await usePreferredLocation(true);
  }

  async function updatePreferences(nextValue: DebriefPreferences): Promise<void> {
    const previous = state.preferences;
    const next = normalizePreferences(nextValue, preferenceDefaults);
    const selectedCardId = currentCard(state)?.id ?? "overview";
    saveDebriefPreferences(next);
    client.updatePreferences(next);
    refreshController.setRefreshSeconds(next.refreshSeconds);

    const personalizedBrief = sourceBrief
      ? applyPreferencesToBrief(sourceBrief, next)
      : state.brief;
    const nextCardState = personalizedBrief
      ? withBrief(state, personalizedBrief, state.connectionStatus)
      : state;
    const selectedIndex = personalizedBrief?.cards.findIndex((card) => card.id === selectedCardId) ?? -1;
    state = {
      ...state,
      ...nextCardState,
      preferences: next,
      cardIndex: selectedIndex >= 0 ? selectedIndex : personalizedBrief ? 0 : -1,
      travelOffset: 0,
      lastRefreshMessage: "Preferences saved"
    };
    syncPixelIconAnimation();
    render();

    if (preferencesAffectSources(previous, next)) {
      companionUi.setMessage("Refreshing personalized sources...");
      await refreshController.refresh(true);
    }
  }

  async function resetPreferences(): Promise<void> {
    await updatePreferences(preferenceDefaults);
  }

  async function usePreferredLocation(refreshAfterLocation: boolean): Promise<void> {
    if (evenClient.bridgeAvailable) {
      companionUi.setMessage("Requesting G2 app location...");
      const g2Location = await evenClient.getCurrentLocation();
      if (g2Location) {
        const applied = await submitLocationForWeather({
          ...g2Location,
          label: "Live location",
          timezone: currentTimezone()
        }, refreshAfterLocation);
        if (applied) {
          return;
        }
      }
      await useConfiguredCityFallback(refreshAfterLocation, "G2 location unavailable");
      return;
    }

    if (!("geolocation" in navigator)) {
      await useConfiguredCityFallback(refreshAfterLocation, "Browser location unavailable");
      return;
    }
    companionUi.setMessage("Waiting for location permission...");
    try {
      const position = await requestBrowserPosition();
      const applied = await submitLocationForWeather({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracyM: Number.isFinite(position.coords.accuracy) ? position.coords.accuracy : null,
        label: "Live location",
        timezone: currentTimezone()
      }, refreshAfterLocation);
      if (!applied) {
        await useConfiguredCityFallback(refreshAfterLocation, "Location update failed");
      }
    } catch (error) {
      await useConfiguredCityFallback(refreshAfterLocation, locationErrorMessage(error));
    }
  }

  async function submitLocationForWeather(location: LocationUpdate, refreshAfterLocation: boolean): Promise<boolean> {
    const result = await client.updateLocation(location);
    if (!result.ok) {
      return false;
    }

    state = {
      ...state,
      lastFetchError: "",
      lastRefreshMessage: `Using live location: ${result.locationLabel ?? "current area"}.`
    };
    render();
    if (refreshAfterLocation) {
      await refreshController.refresh(true);
    }
    return true;
  }

  async function useConfiguredCityFallback(refreshAfterLocation: boolean, reason: string): Promise<void> {
    const result = await client.resetLocation();
    const label = result.locationLabel ?? "configured city";
    state = {
      ...state,
      lastFetchError: "",
      lastRefreshMessage: `${reason}; using ${label}.`
    };
    render();
    if (refreshAfterLocation) {
      await refreshController.refresh(true);
    }
  }

  async function requestSystemExit(): Promise<void> {
    companionUi.setMessage(
      evenClient.bridgeAvailable
        ? "Opening G2 exit confirmation."
        : "System exit is available on the G2 bridge."
    );
    stopPixelIconAnimation();
    refreshController.stop();
    companionUi.shutdown();
    await evenClient.shutdown();
    render();
  }

  function render(): void {
    const scene = selectDebriefScene(state);
    const descriptorSignature = sceneDescriptorSignature(scene);
    if (descriptorSignature !== activeSceneSignature) {
      iconFrame = frameAfterSceneSelection(
        iconFrame,
        activeSceneSignature,
        descriptorSignature
      );
      activeSceneSignature = descriptorSignature;
      cachePixelSceneFrames(scene);
      syncPixelIconAnimation();
    }
    companionUi.update(state);
    companionUi.setPixelScene(scene, iconFrame);
    evenClient.sendDisplayText(renderDebriefDisplay(state));
    evenClient.sendDisplayImage(scene, iconFrame);
  }

  function animatePixelIcon(): void {
    if (document.visibilityState === "hidden") {
      return;
    }

    iconFrame = nextSceneFrame(iconFrame);
    const scene = selectDebriefScene(state);
    companionUi.setPixelScene(scene, iconFrame);
    evenClient.sendDisplayImage(scene, iconFrame);
  }

  function syncPixelIconAnimation(): void {
    stopPixelIconAnimation();
    const interval = animationIntervalMs(
      state.preferences.animationMode,
      ICON_ANIMATION_OVERRIDE_MS,
      import.meta.env.PROD
    );
    if (interval === null || document.visibilityState === "hidden") {
      iconFrame = 0;
      return;
    }
    iconAnimationTimer = window.setInterval(animatePixelIcon, interval);
  }

  function stopPixelIconAnimation(): void {
    if (iconAnimationTimer !== null) {
      window.clearInterval(iconAnimationTimer);
      iconAnimationTimer = null;
    }
  }

  function handleVisibilityChange(): void {
    if (document.visibilityState === "hidden") {
      stopPixelIconAnimation();
      return;
    }
    syncPixelIconAnimation();
    render();
  }

  function cleanupApplication(): void {
    document.removeEventListener("visibilitychange", handleVisibilityChange);
    stopPixelIconAnimation();
    refreshController.stop();
    companionUi.shutdown();
  }
}

startDebriefApp();

function requestBrowserPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: false,
      maximumAge: 5 * 60 * 1000,
      timeout: 10000
    });
  });
}

function currentTimezone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/London";
}

function locationErrorMessage(error: unknown): string {
  if (isGeolocationPositionError(error)) {
    switch (error.code) {
      case error.PERMISSION_DENIED:
        return "Location permission denied.";
      case error.POSITION_UNAVAILABLE:
        return "Live location unavailable.";
      case error.TIMEOUT:
        return "Location request timed out.";
      default:
        return error.message || "Location request failed.";
    }
  }

  return error instanceof Error ? error.message : "Location request failed.";
}

function isGeolocationPositionError(error: unknown): error is GeolocationPositionError {
  return typeof error === "object" && error !== null && "code" in error && "message" in error;
}

function finiteEnvironmentNumber(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function preferencesAffectSources(
  previous: DebriefPreferences,
  next: DebriefPreferences
): boolean {
  return previous.temperatureUnit !== next.temperatureUnit ||
    previous.newsFocus !== next.newsFocus;
}
