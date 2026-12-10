import type { Debrief, DebriefCard } from "../api/types";
import type { DebriefPreferences, DetailCardId } from "./debrief-preferences";

export function applyPreferencesToBrief(
  brief: Debrief,
  preferences: DebriefPreferences
): Debrief {
  const overview = brief.cards.find((card) => card.id === "overview");
  const details = new Map(
    brief.cards
      .filter((card): card is DebriefCard & { id: DetailCardId } => isDetailCard(card.id))
      .map((card) => [card.id, card.id === "travel" ? prioritizeTravel(card, preferences) : card])
  );

  const visibleDetails = preferences.cardOrder
    .filter((id) => preferences.visibleCards.includes(id))
    .map((id) => details.get(id))
    .filter((card): card is DebriefCard => Boolean(card));

  const unknownCards = brief.cards.filter((card) =>
    card.id !== "overview" && !isDetailCard(card.id)
  );

  return {
    ...brief,
    cards: [overview, ...visibleDetails, ...unknownCards].filter(
      (card): card is DebriefCard => Boolean(card)
    )
  };
}

function prioritizeTravel(card: DebriefCard, preferences: DebriefPreferences): DebriefCard {
  if (card.lines.length <= 2 || preferences.preferredTflLines.length === 0) {
    return card;
  }

  const priorities = new Map(
    preferences.preferredTflLines.map((line, index) => [normalizeLineName(line), index])
  );
  const details = card.lines.slice(1).map((line, index) => ({
    line,
    index,
    priority: priorities.get(normalizeLineName(line.split(":", 1)[0]))
  }));
  details.sort((left, right) => {
    const leftPriority = left.priority ?? Number.MAX_SAFE_INTEGER;
    const rightPriority = right.priority ?? Number.MAX_SAFE_INTEGER;
    return leftPriority - rightPriority || left.index - right.index;
  });

  return {
    ...card,
    lines: [card.lines[0], ...details.map((item) => item.line)]
  };
}

function isDetailCard(value: string): value is DetailCardId {
  return value === "weather" || value === "travel" || value === "environment" || value === "news";
}

function normalizeLineName(value: string): string {
  return value.replace(/\s+/g, " ").trim().toLowerCase();
}
