import { BriefDataClient } from "../api/standalone-client";
import { Debrief } from "../api/types";
import { CardState } from "./card-state";

type BriefConnectionStatus = Exclude<CardState["connectionStatus"], "loading">;

export interface RefreshControllerOptions {
  readonly client: BriefDataClient;
  readonly refreshSeconds: number;
  readonly onBrief: (brief: Debrief, status: BriefConnectionStatus, errorMessage?: string) => void;
  readonly onError: (message: string) => void;
  readonly initialBrief?: Debrief;
  readonly developmentFallback?: Debrief;
}

export class RefreshController {
  private timer: ReturnType<typeof setInterval> | null = null;
  private lastSuccessfulBrief: Debrief | null;
  private refreshSeconds: number;
  private running = false;

  constructor(private readonly options: RefreshControllerOptions) {
    this.lastSuccessfulBrief = options.initialBrief ?? null;
    this.refreshSeconds = normalizeRefreshSeconds(options.refreshSeconds);
  }

  start(): void {
    this.stop();
    this.running = true;
    void this.refresh(false);
    this.schedule();
  }

  stop(): void {
    this.running = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  setRefreshSeconds(refreshSeconds: number): void {
    this.refreshSeconds = normalizeRefreshSeconds(refreshSeconds);
    if (this.running) {
      this.clearTimer();
      this.schedule();
    }
  }

  async refresh(force: boolean): Promise<void> {
    const result = force
      ? await this.options.client.refresh()
      : await this.options.client.fetchLatest();

    if (result.ok && result.brief) {
      this.lastSuccessfulBrief = result.brief;
      this.options.onBrief(result.brief, "online", result.error ?? undefined);
      return;
    }

    const message = result.error ?? "Public data sources unavailable";
    if (this.lastSuccessfulBrief) {
      this.options.onBrief(markBriefStale(this.lastSuccessfulBrief), "offline", message);
      return;
    }

    if (this.options.developmentFallback) {
      this.options.onBrief(this.options.developmentFallback, "development", message);
      return;
    }

    this.options.onError(message);
  }

  private schedule(): void {
    this.timer = setInterval(() => {
      void this.refresh(false);
    }, this.refreshSeconds * 1000);
  }

  private clearTimer(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}

function normalizeRefreshSeconds(value: number): number {
  return Number.isFinite(value) ? Math.max(30, value) : 300;
}

export function createDevelopmentFallbackBrief(now = new Date()): Debrief {
  return {
    generatedAt: now.toISOString(),
    locationLabel: "Development",
    locationSource: "configured",
    title: "Debrief development fallback",
    status: "error",
    stale: true,
    summary: ["Public data unavailable", "Check the internet connection"],
    cards: [
      {
        id: "overview",
        title: "Overview",
        severity: "warning",
        lines: ["Public data unavailable", "No live source data is shown"]
      }
    ],
    sourceStatus: {
      weather: "unavailable",
      tfl: "unavailable",
      air_quality: "unavailable",
      news: "unavailable"
    }
  };
}

function markBriefStale(brief: Debrief): Debrief {
  return {
    ...brief,
    status: brief.status === "error" ? "error" : "partial",
    stale: true,
    sourceStatus: {
      ...brief.sourceStatus,
      connectivity: "offline"
    }
  };
}
