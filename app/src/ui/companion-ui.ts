import { renderDebriefDisplay } from "../even/display";
import {
  DebriefIconFrame,
  paintPixelScene
} from "../even/pixel-icons";
import { currentCard } from "../brief/card-state";
import { travelVisibleRange } from "../brief/card-pages";
import { AppState } from "../state/app-state";
import { formatAgeLabel, formatClock } from "../utils/format";
import {
  DebriefPreferences,
  ANIMATION_MODE_OPTIONS,
  DETAIL_CARD_IDS,
  DetailCardId,
  NEWS_FOCUS_OPTIONS,
  newsFocusLabel,
  REFRESH_OPTIONS,
  TFL_LINE_OPTIONS
} from "../preferences/debrief-preferences";
import type { DebriefSceneDescriptor } from "../visual/scene-selection";
import { nextSceneFrame } from "../visual/animation-policy";

export interface CompanionUiHandlers {
  readonly onRefresh: () => void | Promise<void>;
  readonly onNextPage: () => void;
  readonly onPreviousPage: () => void;
  readonly onSelectCard: (index: number) => void;
  readonly onUseLiveLocation: () => void | Promise<void>;
  readonly onPreferencesChange: (preferences: DebriefPreferences) => void | Promise<void>;
  readonly onResetPreferences: () => void | Promise<void>;
}

export interface CompanionUiOptions {
  readonly showDevTools?: boolean;
}

export interface CompanionUi {
  update(state: AppState): void;
  setMessage(message: string): void;
  setPixelScene(scene: DebriefSceneDescriptor, frame: DebriefIconFrame): void;
  shutdown(): void;
}

export function createCompanionUi(
  root: HTMLElement,
  handlers: CompanionUiHandlers,
  options: CompanionUiOptions = {}
): CompanionUi {
  let message = "";
  let activePreferences: DebriefPreferences | null = null;
  let liveScene: DebriefSceneDescriptor | null = null;
  let liveFrame: DebriefIconFrame = 0;
  let sceneLabScene: DebriefSceneDescriptor | null = null;
  let sceneLabFrame: DebriefIconFrame = 0;
  let sceneLabTimer: number | null = null;
  const showDevTools = options.showDevTools ?? true;

  root.innerHTML = `
    <main class="g2-workbench">
      <section class="g2-stage" aria-label="G2 display simulator">
        <div class="stage-heading">
          <p class="eyebrow">Debrief G2 view</p>
          <h1 data-field="brief-title">Loading brief</h1>
          <p data-field="message"></p>
        </div>
        <div class="g2-preview" aria-label="Simulated glasses field of view">
          <div class="g2-projection">
            <pre data-field="display"></pre>
            <canvas class="g2-pixel-icon" data-field="pixel-icon" aria-label="Current G2 pixel icon"></canvas>
          </div>
        </div>
        <p class="preview-note">Exact SDK text payload at 576 x 288; browser font rendering is approximate.</p>
      </section>

      <aside class="side-panel" aria-label="Debrief controls">
        <section class="control-card">
          <div class="readout-grid">
            <div><span>Data</span><strong data-field="api"></strong></div>
            <div><span>Status</span><strong data-field="status"></strong></div>
            <div><span>Updated</span><strong data-field="updated"></strong></div>
            <div><span>Stale</span><strong data-field="stale"></strong></div>
            <div><span>Card</span><strong data-field="card-index"></strong></div>
            <div><span>Bridge</span><strong data-field="bridge"></strong></div>
            <div class="wide-readout"><span>Location</span><strong data-field="location"></strong></div>
            <div class="wide-readout"><span>View</span><strong data-field="view-position"></strong></div>
          </div>
          <div class="scene-readout" data-field="scene-readout" aria-label="Current visual scene"></div>
          <div class="button-row">
            <button type="button" data-action="refresh">Refresh now</button>
            <button type="button" data-action="previous">Previous view</button>
            <button type="button" data-action="next">Next view</button>
            <button type="button" data-action="location">Refresh live location</button>
          </div>
          <p class="diagnostic-line" data-field="diagnostic"></p>
        </section>

        <section class="source-card">
          <span>Source status</span>
          <div data-field="sources"></div>
          <p class="source-credit">Weather: Open-Meteo. Air quality and pollen: CAMS via Open-Meteo. Travel: TfL Open Data. News: Guardian Open Platform.</p>
        </section>

        <section class="card-strip">
          <span>Cards</span>
          <div data-field="cards"></div>
        </section>

        <section class="preferences-card">
          <details open>
            <summary>
              <span>Personalization</span>
              <small>Saved on this device</small>
            </summary>
            <form class="preferences-form" data-field="preferences">
              <fieldset>
                <legend>Temperature</legend>
                <div class="segmented-control">
                  <label><input type="radio" name="temperature-unit" value="celsius"> <span>Celsius</span></label>
                  <label><input type="radio" name="temperature-unit" value="fahrenheit"> <span>Fahrenheit</span></label>
                </div>
              </fieldset>

              <fieldset>
                <legend>Display density</legend>
                <div class="segmented-control">
                  <label><input type="radio" name="display-density" value="standard"> <span>Standard</span></label>
                  <label><input type="radio" name="display-density" value="focused"> <span>Focused</span></label>
                </div>
                <p class="field-help">Focused mode keeps fewer secondary rows on the glasses.</p>
              </fieldset>

              <label class="select-field">
                <span>News focus</span>
                <select name="news-focus">
                  ${NEWS_FOCUS_OPTIONS.map((focus) => `<option value="${focus}">${escapeHtml(newsFocusLabel(focus))}</option>`).join("")}
                </select>
              </label>

              <label class="select-field">
                <span>Refresh cadence</span>
                <select name="refresh-seconds">
                  ${REFRESH_OPTIONS.map((seconds) => `<option value="${seconds}">${refreshLabel(seconds)}</option>`).join("")}
                </select>
              </label>

              <label class="select-field">
                <span>Pixel animation</span>
                <select name="animation-mode">
                  ${ANIMATION_MODE_OPTIONS.map((mode) => `<option value="${mode}">${animationModeLabel(mode)}</option>`).join("")}
                </select>
                <small>Slower modes reduce motion and image traffic.</small>
              </label>

              <fieldset>
                <legend>Cards and order</legend>
                <div class="preference-list" data-field="card-preferences"></div>
              </fieldset>

              <details class="preference-subsection">
                <summary>Preferred TfL lines</summary>
                <p class="field-help">Affected preferred lines appear first on Travel.</p>
                <div class="checkbox-grid">
                  ${TFL_LINE_OPTIONS.map((line) => `<label><input type="checkbox" name="preferred-tfl" value="${escapeHtml(line)}"> <span>${escapeHtml(line)}</span></label>`).join("")}
                </div>
              </details>

              <button type="button" class="secondary-button" data-action="reset-preferences">Reset preferences</button>
            </form>
          </details>
        </section>

        ${showDevTools ? sceneLabMarkup() : ""}
        ${showDevTools ? '<details class="debug-card"><summary>JSON debug</summary><pre data-field="json"></pre></details>' : ""}
      </aside>
    </main>
  `;

  bindButton(root, "refresh", () => {
    void handlers.onRefresh();
  });
  bindButton(root, "next", handlers.onNextPage);
  bindButton(root, "previous", handlers.onPreviousPage);
  bindButton(root, "location", () => {
    void handlers.onUseLiveLocation();
  });
  root.querySelector<HTMLElement>('[data-field="cards"]')?.addEventListener("click", (event) => {
    const target = event.target instanceof Element
      ? event.target.closest<HTMLElement>("[data-card-index]")
      : null;
    if (!target) {
      return;
    }
    handlers.onSelectCard(Number(target.dataset.cardIndex));
  });
  const preferencesForm = root.querySelector<HTMLFormElement>('[data-field="preferences"]');
  preferencesForm?.addEventListener("change", () => {
    if (!activePreferences) {
      return;
    }
    const next = readPreferences(root, activePreferences);
    activePreferences = next;
    void handlers.onPreferencesChange(next);
  });
  preferencesForm?.addEventListener("click", (event) => {
    const target = event.target instanceof Element
      ? event.target.closest<HTMLButtonElement>("button[data-card-move], button[data-action]")
      : null;
    if (!target) {
      return;
    }
    if (target.dataset.action === "reset-preferences") {
      void handlers.onResetPreferences();
      return;
    }
    if (!activePreferences || !target.dataset.cardMove || !target.dataset.cardId) {
      return;
    }
    const next = moveCard(
      activePreferences,
      target.dataset.cardId as DetailCardId,
      target.dataset.cardMove === "up" ? -1 : 1
    );
    activePreferences = next;
    void handlers.onPreferencesChange(next);
  });

  const sceneLabForm = root.querySelector<HTMLFormElement>('[data-field="scene-lab"]');
  sceneLabForm?.addEventListener("change", () => {
    sceneLabScene = readSceneLab(root, liveScene ?? defaultScene());
    sceneLabFrame = readSceneLabFrame(root);
    paintSceneCanvas(root, sceneLabScene, sceneLabFrame);
  });
  bindButton(root, "scene-reset", () => {
    stopSceneLab();
    sceneLabScene = null;
    if (liveScene) {
      sceneLabFrame = liveFrame;
      syncSceneLabControls(root, liveScene, liveFrame);
      paintSceneCanvas(root, liveScene, liveFrame);
    }
  });
  bindButton(root, "scene-play", () => {
    if (sceneLabTimer !== null) {
      stopSceneLab();
      setText(root, "scene-play-label", "Play preview");
      return;
    }
    sceneLabScene = readSceneLab(root, liveScene ?? defaultScene());
    setText(root, "scene-play-label", "Pause preview");
    sceneLabTimer = window.setInterval(() => {
      sceneLabFrame = nextSceneFrame(sceneLabFrame);
      setSelectValue(root, "scene-frame", String(sceneLabFrame));
      if (sceneLabScene) paintSceneCanvas(root, sceneLabScene, sceneLabFrame);
    }, 1000);
  });

  return {
    update(state: AppState): void {
      activePreferences = state.preferences;
      const cards = state.brief?.cards ?? [];
      setText(root, "display", renderDebriefDisplay(state));
      setText(root, "brief-title", state.brief?.title ?? "Debrief");
      setText(root, "api", state.dataSource);
      setText(root, "status", state.connectionStatus);
      setText(root, "updated", state.brief ? formatClock(state.brief.generatedAt) : "--:--");
      setText(root, "stale", staleReadout(state));
      setText(root, "card-index", cards.length > 0 ? `${state.cardIndex + 1}/${cards.length}` : "0/0");
      setText(root, "bridge", state.bridgeAvailable ? "G2 bridge" : "Browser");
      setText(root, "location", locationReadout(state));
      setText(root, "view-position", travelVisibleRange(currentCard(state), state.travelOffset) || "Current card");
      setText(root, "message", state.lastRefreshMessage);
      message = "";
      setText(root, "diagnostic", diagnosticText(state));
      setHtml(root, "sources", renderSources(state));
      setHtml(root, "cards", renderCardStrip(state));
      setHtml(root, "card-preferences", renderCardPreferences(state.preferences));
      syncPreferenceControls(root, state.preferences);
      if (liveScene) {
        setHtml(root, "scene-readout", renderSceneReadout(liveScene, liveFrame, state.preferences.animationMode));
      }
      setText(root, "json", JSON.stringify(state.brief, null, 2));
    },
    setMessage(nextMessage: string): void {
      message = nextMessage;
      setText(root, "message", message);
    },
    setPixelScene(scene: DebriefSceneDescriptor, frame: DebriefIconFrame): void {
      liveScene = scene;
      liveFrame = frame;
      if (!sceneLabScene) {
        paintSceneCanvas(root, scene, frame);
        syncSceneLabControls(root, scene, frame);
      }
      setHtml(
        root,
        "scene-readout",
        renderSceneReadout(scene, frame, activePreferences?.animationMode ?? "standard")
      );
    },
    shutdown(): void {
      stopSceneLab();
    }
  };

  function stopSceneLab(): void {
    if (sceneLabTimer !== null) {
      window.clearInterval(sceneLabTimer);
      sceneLabTimer = null;
    }
    setText(root, "scene-play-label", "Play preview");
  }
}

function paintSceneCanvas(
  root: HTMLElement,
  scene: DebriefSceneDescriptor,
  frame: DebriefIconFrame
): void {
  const canvas = root.querySelector<HTMLCanvasElement>('[data-field="pixel-icon"]');
  if (canvas) {
    paintPixelScene(canvas, scene, frame);
  }
}

function sceneLabMarkup(): string {
  return `
    <details class="scene-lab-card">
      <summary>
        <span>Scene Lab</span>
        <small>Browser-only preview</small>
      </summary>
      <form class="scene-lab-form" data-field="scene-lab">
        ${sceneSelect("scene-card", "Card", ["overview", "weather", "travel", "environment", "news"])}
        ${sceneSelect("scene-period", "Time", ["dawn", "day", "evening", "night"])}
        ${sceneSelect("scene-day", "Light", ["day", "night"])}
        ${sceneSelect("scene-season", "Season", ["spring", "summer", "autumn", "winter"])}
        ${sceneSelect("scene-weather", "Weather", ["clear", "cloud", "rain", "storm", "snow", "fog"])}
        ${sceneSelect("scene-wind", "Wind", ["calm", "breezy", "windy"])}
        ${sceneSelect("scene-rain", "Rain", ["none", "light", "heavy"])}
        ${sceneSelect("scene-pollen-type", "Pollen type", ["none", "grass", "birch", "mugwort", "ragweed"])}
        ${sceneSelect("scene-pollen-level", "Pollen level", ["none", "low", "moderate", "high", "very-high"])}
        ${sceneSelect("scene-travel", "Travel", ["good", "minor", "major", "suspended"])}
        ${sceneSelect("scene-severity", "Severity", ["normal", "info", "warning", "critical"])}
        ${sceneSelect("scene-frame", "Frame", ["0", "1", "2", "3"])}
        <div class="scene-lab-actions">
          <button type="button" data-action="scene-play"><span data-field="scene-play-label">Play preview</span></button>
          <button type="button" data-action="scene-reset">Reset scene preview to live data</button>
        </div>
      </form>
    </details>
  `;
}

function sceneSelect(name: string, label: string, values: readonly string[]): string {
  return `<label><span>${label}</span><select name="${name}">${values.map((value) =>
    `<option value="${value}">${value.replace(/-/g, " ")}</option>`
  ).join("")}</select></label>`;
}

function readSceneLab(root: HTMLElement, fallback: DebriefSceneDescriptor): DebriefSceneDescriptor {
  return {
    card: (selectValue(root, "scene-card") || fallback.card) as DebriefSceneDescriptor["card"],
    timePeriod: (selectValue(root, "scene-period") || fallback.timePeriod) as DebriefSceneDescriptor["timePeriod"],
    season: (selectValue(root, "scene-season") || fallback.season) as DebriefSceneDescriptor["season"],
    isDay: (selectValue(root, "scene-day") || (fallback.isDay ? "day" : "night")) === "day",
    weather: (selectValue(root, "scene-weather") || fallback.weather) as DebriefSceneDescriptor["weather"],
    windLevel: (selectValue(root, "scene-wind") || fallback.windLevel) as DebriefSceneDescriptor["windLevel"],
    rainLevel: (selectValue(root, "scene-rain") || fallback.rainLevel) as DebriefSceneDescriptor["rainLevel"],
    pollenType: (selectValue(root, "scene-pollen-type") || fallback.pollenType) as DebriefSceneDescriptor["pollenType"],
    pollenLevel: (selectValue(root, "scene-pollen-level") || fallback.pollenLevel) as DebriefSceneDescriptor["pollenLevel"],
    travelState: (selectValue(root, "scene-travel") || fallback.travelState) as DebriefSceneDescriptor["travelState"],
    severity: (selectValue(root, "scene-severity") || fallback.severity) as DebriefSceneDescriptor["severity"]
  };
}

function readSceneLabFrame(root: HTMLElement): DebriefIconFrame {
  const value = Number(selectValue(root, "scene-frame"));
  return value === 1 || value === 2 || value === 3 ? value : 0;
}

function syncSceneLabControls(
  root: HTMLElement,
  scene: DebriefSceneDescriptor,
  frame: DebriefIconFrame
): void {
  setSelectValue(root, "scene-card", scene.card);
  setSelectValue(root, "scene-period", scene.timePeriod);
  setSelectValue(root, "scene-day", scene.isDay ? "day" : "night");
  setSelectValue(root, "scene-season", scene.season);
  setSelectValue(root, "scene-weather", scene.weather);
  setSelectValue(root, "scene-wind", scene.windLevel);
  setSelectValue(root, "scene-rain", scene.rainLevel);
  setSelectValue(root, "scene-pollen-type", scene.pollenType);
  setSelectValue(root, "scene-pollen-level", scene.pollenLevel);
  setSelectValue(root, "scene-travel", scene.travelState);
  setSelectValue(root, "scene-severity", scene.severity);
  setSelectValue(root, "scene-frame", String(frame));
}

function renderSceneReadout(
  scene: DebriefSceneDescriptor,
  frame: DebriefIconFrame,
  animationMode: DebriefPreferences["animationMode"]
): string {
  const values = [
    ["Card", scene.card],
    ["Time", scene.timePeriod],
    ["Light", scene.isDay ? "day" : "night"],
    ["Season", scene.season],
    ["Weather", scene.weather],
    ["Wind", scene.windLevel],
    ["Rain", scene.rainLevel],
    ["Pollen", `${scene.pollenType} / ${scene.pollenLevel}`],
    ["Travel", scene.travelState],
    ["Motion", animationMode],
    ["Frame", String(frame)]
  ];
  return values.map(([label, value]) =>
    `<span><small>${escapeHtml(label)}</small><strong>${escapeHtml(value)}</strong></span>`
  ).join("");
}

function defaultScene(): DebriefSceneDescriptor {
  return {
    card: "overview",
    timePeriod: "day",
    season: "summer",
    isDay: true,
    weather: "clear",
    windLevel: "calm",
    rainLevel: "none",
    pollenType: "none",
    pollenLevel: "none",
    travelState: "good",
    severity: "normal"
  };
}

function diagnosticText(state: AppState): string {
  if (state.lastFetchError) {
    const cache = state.brief?.stale
      ? `Showing saved brief updated ${formatAgeLabel(state.brief.generatedAt)}. `
      : "";
    return `${cache}Refresh issue: ${state.lastFetchError}`;
  }

  if (state.connectionStatus === "online") {
    return "Direct source refresh OK.";
  }

  if (state.connectionStatus === "development") {
    return "Development fallback only; public sources are unavailable.";
  }

  return "";
}

function staleReadout(state: AppState): string {
  if (!state.brief?.stale && state.connectionStatus !== "development") {
    return "No";
  }
  return state.brief ? `Yes; ${formatAgeLabel(state.brief.generatedAt)}` : "Yes";
}

function renderSources(state: AppState): string {
  const entries = Object.entries(state.brief?.sourceStatus ?? {});
  if (entries.length === 0) {
    return '<p class="muted">No source data yet.</p>';
  }

  return entries
    .map(([name, status]) => `<p class="status-line" data-status="${escapeHtml(status)}"><span>${escapeHtml(sourceName(name))}</span><strong>${escapeHtml(status)}</strong></p>`)
    .join("");
}

function locationReadout(state: AppState): string {
  const label = state.brief?.locationLabel ?? "Not loaded";
  return state.brief?.locationSource === "live" ? `Live - ${label}` : `City fallback - ${label}`;
}

function sourceName(value: string): string {
  return value.replace(/_/g, " ");
}

function renderCardStrip(state: AppState): string {
  const cards = state.brief?.cards ?? [];
  if (cards.length === 0) {
    return '<p class="muted">No cards loaded.</p>';
  }

  return cards
    .map((card, index) => {
      const selected = index === state.cardIndex ? " is-selected" : "";
      return `<button type="button" class="card-pill${selected}" data-card-index="${index}"><span>${escapeHtml(card.title)}</span><strong>${escapeHtml(card.severity)}</strong></button>`;
    })
    .join("");
}

function renderCardPreferences(preferences: DebriefPreferences): string {
  return preferences.cardOrder.map((cardId, index) => {
    const checked = preferences.visibleCards.includes(cardId) ? " checked" : "";
    const first = index === 0 ? " disabled" : "";
    const last = index === preferences.cardOrder.length - 1 ? " disabled" : "";
    return `
      <div class="preference-row">
        <label>
          <input type="checkbox" name="visible-card" value="${cardId}"${checked}>
          <span>${escapeHtml(cardLabel(cardId))}</span>
        </label>
        <span class="order-buttons">
          <button type="button" data-card-move="up" data-card-id="${cardId}" title="Move ${escapeHtml(cardLabel(cardId))} up" aria-label="Move ${escapeHtml(cardLabel(cardId))} up"${first}>^</button>
          <button type="button" data-card-move="down" data-card-id="${cardId}" title="Move ${escapeHtml(cardLabel(cardId))} down" aria-label="Move ${escapeHtml(cardLabel(cardId))} down"${last}>v</button>
        </span>
      </div>
    `;
  }).join("");
}

function syncPreferenceControls(root: HTMLElement, preferences: DebriefPreferences): void {
  setCheckedValue(root, "temperature-unit", preferences.temperatureUnit);
  setCheckedValue(root, "display-density", preferences.displayDensity);
  setSelectValue(root, "news-focus", preferences.newsFocus);
  setSelectValue(root, "refresh-seconds", String(preferences.refreshSeconds));
  setSelectValue(root, "animation-mode", preferences.animationMode);
  root.querySelectorAll<HTMLInputElement>('input[name="preferred-tfl"]').forEach((input) => {
    input.checked = preferences.preferredTflLines.includes(input.value);
  });
}

function readPreferences(
  root: HTMLElement,
  current: DebriefPreferences
): DebriefPreferences {
  const temperatureUnit = checkedValue(root, "temperature-unit") as DebriefPreferences["temperatureUnit"];
  const displayDensity = checkedValue(root, "display-density") as DebriefPreferences["displayDensity"];
  const newsFocus = selectValue(root, "news-focus") as DebriefPreferences["newsFocus"];
  const refreshSeconds = Number(selectValue(root, "refresh-seconds")) as DebriefPreferences["refreshSeconds"];
  const animationMode = selectValue(root, "animation-mode") as DebriefPreferences["animationMode"];
  const selectedCards = new Set(
    Array.from(root.querySelectorAll<HTMLInputElement>('input[name="visible-card"]:checked'))
      .map((input) => input.value)
  );
  const selectedTflLines = new Set(
    Array.from(root.querySelectorAll<HTMLInputElement>('input[name="preferred-tfl"]:checked'))
      .map((input) => input.value)
  );

  return {
    ...current,
    temperatureUnit,
    displayDensity,
    newsFocus,
    refreshSeconds,
    animationMode,
    visibleCards: DETAIL_CARD_IDS.filter((cardId) => selectedCards.has(cardId)),
    preferredTflLines: TFL_LINE_OPTIONS.filter((line) => selectedTflLines.has(line))
  };
}

function moveCard(
  preferences: DebriefPreferences,
  cardId: DetailCardId,
  direction: -1 | 1
): DebriefPreferences {
  const order = [...preferences.cardOrder];
  const currentIndex = order.indexOf(cardId);
  const destination = currentIndex + direction;
  if (currentIndex < 0 || destination < 0 || destination >= order.length) {
    return preferences;
  }
  [order[currentIndex], order[destination]] = [order[destination], order[currentIndex]];
  return { ...preferences, cardOrder: order };
}

function setCheckedValue(root: HTMLElement, name: string, value: string): void {
  root.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`).forEach((input) => {
    input.checked = input.value === value;
  });
}

function setSelectValue(root: HTMLElement, name: string, value: string): void {
  const select = root.querySelector<HTMLSelectElement>(`select[name="${name}"]`);
  if (select) {
    select.value = value;
  }
}

function checkedValue(root: HTMLElement, name: string): string {
  return root.querySelector<HTMLInputElement>(`input[name="${name}"]:checked`)?.value ?? "";
}

function selectValue(root: HTMLElement, name: string): string {
  return root.querySelector<HTMLSelectElement>(`select[name="${name}"]`)?.value ?? "";
}

function cardLabel(cardId: DetailCardId): string {
  return cardId === "environment" ? "Air and pollen" : `${cardId[0].toUpperCase()}${cardId.slice(1)}`;
}

function refreshLabel(seconds: number): string {
  return seconds < 60 ? `${seconds} seconds` : `${seconds / 60} minutes`;
}

function animationModeLabel(mode: DebriefPreferences["animationMode"]): string {
  return `${mode[0].toUpperCase()}${mode.slice(1)}`;
}

function bindButton(root: HTMLElement, action: string, handler: () => void): void {
  root.querySelector<HTMLButtonElement>(`[data-action="${action}"]`)?.addEventListener("click", handler);
}

function setText(root: HTMLElement, field: string, value: string): void {
  const element = root.querySelector<HTMLElement>(`[data-field="${field}"]`);
  if (element) {
    element.textContent = value;
  }
}

function setHtml(root: HTMLElement, field: string, value: string): void {
  const element = root.querySelector<HTMLElement>(`[data-field="${field}"]`);
  if (element) {
    element.innerHTML = value;
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
