import { CardState, initialCardState } from "../brief/card-state";
import {
  createDefaultPreferences,
  DebriefPreferences
} from "../preferences/debrief-preferences";

export interface AppState extends CardState {
  readonly bridgeAvailable: boolean;
  readonly dataSource: string;
  readonly lastRefreshMessage: string;
  readonly lastFetchError: string;
  readonly travelOffset: number;
  readonly refreshing: boolean;
  readonly preferences: DebriefPreferences;
}

export function createInitialAppState(
  dataSource: string,
  preferences = createDefaultPreferences()
): AppState {
  return {
    ...initialCardState(),
    bridgeAvailable: false,
    dataSource,
    lastRefreshMessage: "Loading brief...",
    lastFetchError: "",
    travelOffset: 0,
    refreshing: false,
    preferences
  };
}
