import type { CardSeverity } from "../api/types";
import { currentCard } from "../brief/card-state";
import type { AppState } from "../state/app-state";
import {
  buildFallbackVisualContext,
  type DebriefPollenLevel,
  type DebriefPollenType,
  type DebriefRainLevel,
  type DebriefTimePeriod,
  type DebriefWeatherKind,
  type DebriefWindLevel
} from "./scene-context";
import type { Season } from "./season";
import type { TflTravelState } from "../api/public-sources";

export type DebriefSceneCard = "overview" | "weather" | "travel" | "environment" | "news";

export interface DebriefSceneDescriptor {
  readonly card: DebriefSceneCard;
  readonly timePeriod: DebriefTimePeriod;
  readonly season: Season;
  readonly isDay: boolean;
  readonly weather: DebriefWeatherKind;
  readonly windLevel: DebriefWindLevel;
  readonly rainLevel: DebriefRainLevel;
  readonly pollenType: DebriefPollenType;
  readonly pollenLevel: DebriefPollenLevel;
  readonly travelState: TflTravelState;
  readonly severity: CardSeverity;
}

export function selectDebriefScene(state: AppState): DebriefSceneDescriptor {
  const card = currentCard(state);
  const context = state.brief?.visualContext ?? buildFallbackVisualContext(
    state.brief ?? {
      generatedAt: new Date(0).toISOString(),
      cards: []
    },
    "Europe/London",
    51.5072
  );

  return {
    card: sceneCard(card?.id),
    timePeriod: context.timePeriod,
    season: context.season,
    isDay: context.isDay,
    weather: context.weather,
    windLevel: context.windLevel,
    rainLevel: context.rainLevel,
    pollenType: context.pollenType,
    pollenLevel: context.pollenLevel,
    travelState: context.travelState,
    severity: card?.severity ?? "normal"
  };
}

function sceneCard(id: string | undefined): DebriefSceneCard {
  if (id === "weather" || id === "travel" || id === "environment" || id === "news") {
    return id;
  }
  return "overview";
}
