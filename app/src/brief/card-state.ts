import { Debrief, DebriefCard } from "../api/types";

export interface CardState {
  readonly brief: Debrief | null;
  readonly cardIndex: number;
  readonly connectionStatus: "loading" | "online" | "offline" | "development";
}

export function initialCardState(): CardState {
  return {
    brief: null,
    cardIndex: -1,
    connectionStatus: "loading"
  };
}

export function visibleCards(state: CardState): readonly DebriefCard[] {
  return state.brief?.cards ?? [];
}

export function currentCard(state: CardState): DebriefCard | null {
  const cards = visibleCards(state);
  if (cards.length === 0 || state.cardIndex < 0) {
    return null;
  }
  return cards[state.cardIndex] ?? null;
}

export function nextCardIndex(current: number, total: number): number {
  if (total <= 0) {
    return -1;
  }
  return current < 0 ? 0 : (current + 1) % total;
}

export function previousCardIndex(current: number, total: number): number {
  if (total <= 0) {
    return -1;
  }
  return current <= 0 ? total - 1 : current - 1;
}

export function withBrief(
  state: CardState,
  brief: Debrief,
  connectionStatus: CardState["connectionStatus"]
): CardState {
  const selectedId = currentCard(state)?.id;
  const selectedIndex = brief.cards.findIndex((card) => card.id === selectedId);
  return {
    ...state,
    brief,
    cardIndex: selectedIndex >= 0 ? selectedIndex : brief.cards.length > 0
      ? Math.min(Math.max(0, state.cardIndex), brief.cards.length - 1)
      : -1,
    connectionStatus
  };
}
