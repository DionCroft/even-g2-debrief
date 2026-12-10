import type { DebriefCard } from "../api/types";

export const TRAVEL_VISIBLE_LINES = 5;

export function travelMaxOffset(card: DebriefCard | null): number {
  if (!card || card.id !== "travel") {
    return 0;
  }

  const affectedLineCount = affectedLines(card).length;
  return Math.max(0, affectedLineCount - TRAVEL_VISIBLE_LINES);
}

export function clampTravelOffset(card: DebriefCard | null, offset: number): number {
  return Math.min(Math.max(0, offset), travelMaxOffset(card));
}

export function travelWindowLines(card: DebriefCard, offset: number): readonly string[] {
  const summary = card.lines[0] ?? "TfL unavailable";
  const affected = affectedLines(card);
  const safeOffset = clampTravelOffset(card, offset);
  const visible = affected.slice(safeOffset, safeOffset + TRAVEL_VISIBLE_LINES);
  if (affected.length === 0) {
    return [formatTravelSummary(summary), "OK  ALL TRACKED LINES", "SCROLL [#######] 0/0"];
  }
  return [
    formatTravelSummary(summary),
    ...visible.map((line) => `! ${line}`),
    travelScrollRail(affected.length, safeOffset)
  ];
}

export function travelVisibleRange(card: DebriefCard | null, offset: number): string {
  if (!card || card.id !== "travel") {
    return "";
  }

  const total = affectedLines(card).length;
  if (total === 0) {
    return "No affected lines";
  }
  const safeOffset = clampTravelOffset(card, offset);
  const end = Math.min(total, safeOffset + TRAVEL_VISIBLE_LINES);
  return `Lines ${safeOffset + 1}-${end} of ${total}`;
}

function affectedLines(card: DebriefCard): readonly string[] {
  return card.lines
    .slice(1)
    .filter((line) => !line.toLowerCase().startsWith("all tracked lines"));
}

function formatTravelSummary(value: string): string {
  const match = value.match(/TfL:\s*(\d+)\/(\d+)\s+affected/i);
  return match ? `${match[1]} / ${match[2]} LINES AFFECTED` : value.toUpperCase();
}

function travelScrollRail(total: number, offset: number): string {
  if (total <= TRAVEL_VISIBLE_LINES) {
    return `SCROLL [#######] ${total}/${total}`;
  }

  const railWidth = 7;
  const maxOffset = total - TRAVEL_VISIBLE_LINES;
  const marker = Math.round((offset / maxOffset) * (railWidth - 1));
  const rail = Array.from({ length: railWidth }, (_, index) => index === marker ? "#" : "-").join("");
  const end = Math.min(total, offset + TRAVEL_VISIBLE_LINES);
  return `SCROLL [${rail}] ${offset + 1}-${end}/${total}`;
}
