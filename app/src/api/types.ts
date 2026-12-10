export type CardSeverity = "normal" | "info" | "warning" | "critical";
export type BriefStatus = "ok" | "partial" | "error";

import type { DebriefVisualContext } from "../visual/scene-context";

export interface DebriefCard {
  readonly id: string;
  readonly title: string;
  readonly severity: CardSeverity;
  readonly lines: readonly string[];
}

export interface Debrief {
  readonly generatedAt: string;
  readonly locationLabel: string;
  readonly locationSource: "configured" | "live";
  readonly title: string;
  readonly status: BriefStatus;
  readonly stale: boolean;
  readonly summary: readonly string[];
  readonly cards: readonly DebriefCard[];
  readonly sourceStatus: Record<string, string>;
  readonly visualContext?: DebriefVisualContext;
}

export interface FetchBriefResult {
  readonly ok: boolean;
  readonly brief: Debrief | null;
  readonly error: string | null;
}

export interface LocationUpdate {
  readonly latitude: number;
  readonly longitude: number;
  readonly accuracyM?: number | null;
  readonly label?: string;
  readonly timezone?: string;
}

export interface LocationUpdateResult {
  readonly ok: boolean;
  readonly locationLabel: string | null;
  readonly error: string | null;
}

export type LocationResetResult = LocationUpdateResult;
