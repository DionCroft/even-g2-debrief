import { DebriefCard } from "../api/types";
import { travelWindowLines } from "../brief/card-pages";
import { currentCard } from "../brief/card-state";
import { AppState } from "../state/app-state";
import { compactText } from "../utils/compact-text";
import { formatAgeShort, formatClock } from "../utils/format";
import { G2_TEXT_MAX_LINE_LENGTH, G2_TEXT_MAX_LINES } from "./g2-layout";
import { formatMetricLine, overviewIndicator } from "../brief/visual-grammar";

export function renderDisplayText(lines: readonly string[]): string {
  return lines
    .map((line) => compactText(line.trim(), G2_TEXT_MAX_LINE_LENGTH))
    .filter(Boolean)
    .slice(0, G2_TEXT_MAX_LINES)
    .join("\n");
}

export function renderDebriefDisplay(state: AppState): string {
  if (!state.brief) {
    return renderDisplayText([
      "DEBRIEF",
      state.refreshing ? "Refreshing brief..." :
        state.connectionStatus === "loading" ? "Loading live brief..." : "Brief unavailable",
      "Check internet connection",
      "Tap: next card",
      "Double press: exit"
    ]);
  }

  const card = currentCard(state) ?? state.brief.cards.find((item) => item.id === "overview") ?? null;
  if (!card) {
    return renderDisplayText([
      headerLine(state, "Debrief"),
      locationLine(state),
      "No brief cards available"
    ]);
  }

  return renderCard(state, card);
}

function renderCard(state: AppState, card: DebriefCard): string {
  if (card.id === "travel") {
    return renderStandardCard(state, card, travelWindowLines(card, state.travelOffset));
  }

  switch (card.id) {
    case "overview":
      return renderOverview(state, card);
    case "weather":
      return renderStandardCard(state, card, card.lines);
    case "environment":
      return renderStandardCard(state, card, card.lines);
    case "news":
      return renderStandardCard(
        state,
        card,
        expandedNewsLines(card.lines, preferredDetailLimit(state))
      );
    default:
      return renderStandardCard(state, card, card.lines);
  }
}

function renderOverview(state: AppState, card: DebriefCard): string {
  const summary = state.brief?.summary ?? card.lines;
  const summaryLimit = state.preferences.displayDensity === "focused" ? 3 : 4;
  return renderDisplayText([
    headerLine(state, card.title === "Overview" ? "Debrief" : `Debrief ${card.title}`),
    ...overviewContextLines(state),
    ...summary.slice(0, summaryLimit).map(formatOverviewSummaryLine),
    "TAP next | SWIPE scroll"
  ]);
}

function overviewContextLines(state: AppState): readonly string[] {
  const brief = state.brief;
  if (!brief) {
    return ["AREA > Unknown"];
  }
  if (isStale(state)) {
    return [
      `OFFLINE | UPDATED ${formatAgeShort(brief.generatedAt)}`,
      `AREA > ${brief.locationLabel}`
    ];
  }
  return [locationLine(state)];
}

function renderStandardCard(
  state: AppState,
  card: DebriefCard,
  lines: readonly string[],
  title = card.title
): string {
  const detailLimit = card.id === "travel"
    ? G2_TEXT_MAX_LINES - 1
    : preferredDetailLimit(state);
  return renderDisplayText([
    headerLine(state, title, card.severity),
    ...styleDetailLines(card, lines).slice(0, detailLimit)
  ]);
}

function preferredDetailLimit(state: AppState): number {
  return state.preferences.displayDensity === "focused"
    ? 5
    : G2_TEXT_MAX_LINES - 1;
}

function styleDetailLines(card: DebriefCard, lines: readonly string[]): readonly string[] {
  if (card.id === "weather" || card.id === "environment") {
    return lines.map(formatMetricLine);
  }
  return lines;
}

export function expandedNewsLines(
  headlines: readonly string[],
  lineBudget = G2_TEXT_MAX_LINES - 1
): readonly string[] {
  const wrapped = headlines
    .slice(0, 5)
    .map((headline) => wrapText(headline, G2_TEXT_MAX_LINE_LENGTH));
  const allocations = wrapped.map((lines) => Math.min(1, lines.length));
  let remaining = Math.max(0, lineBudget - allocations.reduce((total, count) => total + count, 0));

  while (remaining > 0) {
    let allocated = false;
    for (let index = 0; index < wrapped.length && remaining > 0; index += 1) {
      if (allocations[index] < wrapped[index].length) {
        allocations[index] += 1;
        remaining -= 1;
        allocated = true;
      }
    }
    if (!allocated) {
      break;
    }
  }

  return wrapped.flatMap((lines, index) => lines.slice(0, allocations[index]));
}

function wrapText(value: string, width: number): string[] {
  const words = value.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    if (word.length > width) {
      if (current) {
        lines.push(current);
        current = "";
      }
      lines.push(word.slice(0, width));
      continue;
    }

    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= width) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }

  if (current) {
    lines.push(current);
  }
  return lines;
}

function headerLine(
  state: AppState,
  title: string,
  severity: DebriefCard["severity"] = "normal"
): string {
  const brief = state.brief;
  const total = brief?.cards.length ?? 0;
  const current = state.cardIndex >= 0 ? state.cardIndex + 1 : 1;
  const clock = brief ? formatClock(brief.generatedAt) : "--:--";
  const alert = severity === "critical" ? " !!" : severity === "warning" ? " !" : "";
  const label = displayTitle(title);
  const isOverview = label.startsWith("DEBRIEF");
  const stale = !isOverview && isStale(state)
    ? ` STALE ${brief ? formatAgeShort(brief.generatedAt) : ""}`.trimEnd()
    : "";
  if (state.refreshing) return label + " REFRESH" + alert + stale;
  const prefix = isOverview ? `${label} //` : `[ ${label} ]`;
  return `${prefix} ${clock} ${current}/${Math.max(total, 1)}${alert}${stale}`;
}

function displayTitle(value: string): string {
  switch (value.toLowerCase()) {
    case "overview":
    case "debrief":
      return "DEBRIEF";
    case "environment":
      return "AIR + POLLEN";
    case "news":
      return "NEWSWIRE";
    default:
      return value.toUpperCase();
  }
}

function locationLine(state: AppState): string {
  const brief = state.brief;
  const label = brief?.locationLabel || "Unknown area";

  if (isStale(state)) {
    const age = brief ? formatAgeShort(brief.generatedAt) : "?";
    return `OFFLINE ${age} > ${label}`;
  }

  return brief?.locationSource === "live"
    ? `LIVE > ${label}`
    : `CITY > ${label}`;
}

function isStale(state: AppState): boolean {
  return Boolean(
    state.brief?.stale ||
    state.connectionStatus === "offline" ||
    state.connectionStatus === "development"
  );
}

function formatOverviewSummaryLine(value: string): string {
  const normalized = value.toLowerCase();
  const label = normalized.startsWith("weather")
    ? "WEA"
    : normalized.startsWith("tfl")
      ? "TFL"
      : normalized.startsWith("air") || normalized.startsWith("aqi")
        ? "AIR"
        : normalized.startsWith("news")
          ? "NEWS"
          : "INFO";
  return `${label} ${overviewIndicator(value)} ${stripPrefix(value)}`;
}

function stripPrefix(value: string): string {
  return value.replace(/^[A-Z0-9.+\s]+:\s*/i, "").trim();
}
