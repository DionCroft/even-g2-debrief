import { describe, expect, it } from "vitest";
import { BriefDataClient } from "../src/api/standalone-client";
import { Debrief } from "../src/api/types";
import { createDevelopmentFallbackBrief, RefreshController } from "../src/brief/refresh-controller";
import { LIVE_TEST_DEBRIEF } from "./fixtures";

describe("refresh controller", () => {
  it("keeps the last successful brief as stale data after a later fetch failure", async () => {
    let requestCount = 0;
    const briefEvents: Array<{ brief: Debrief; status: string; error?: string }> = [];
    const fetchBrief = async () => {
        requestCount += 1;
        if (requestCount === 1) {
          return {
            ok: true as const,
            error: null,
            brief: {
            ...LIVE_TEST_DEBRIEF,
            stale: false,
            sourceStatus: { weather: "ok" }
            }
          };
        }
        return { ok: false as const, brief: null, error: "Network down" };
    };
    const client: BriefDataClient = { fetchLatest: fetchBrief, refresh: fetchBrief };

    const controller = new RefreshController({
      client,
      refreshSeconds: 300,
      onBrief: (brief, status, error) => {
        briefEvents.push({ brief, status, error });
      },
      onError: () => undefined
    });

    await controller.refresh(false);
    await controller.refresh(false);

    expect(briefEvents[0].status).toBe("online");
    expect(briefEvents[1].status).toBe("offline");
    expect(briefEvents[1].brief.stale).toBe(true);
    expect(briefEvents[1].brief.sourceStatus.connectivity).toBe("offline");
    expect(briefEvents[1].brief.sourceStatus.weather).toBe("ok");
    expect(briefEvents[1].error).toContain("Network down");
    expect(briefEvents[1].error).not.toContain("/health");
  });

  it("uses only an explicitly supplied development fallback", async () => {
    const events: Array<{ brief: Debrief; status: string }> = [];
    const failedFetch = async () => ({ ok: false as const, brief: null, error: "Network down" });
    const client: BriefDataClient = { fetchLatest: failedFetch, refresh: failedFetch };
    const controller = new RefreshController({
      client,
      refreshSeconds: 300,
      developmentFallback: createDevelopmentFallbackBrief(new Date("2026-07-09T20:00:00Z")),
      onBrief: (brief, status) => events.push({ brief, status }),
      onError: () => undefined
    });

    await controller.refresh(false);

    expect(events[0].status).toBe("development");
    expect(events[0].brief.summary).toContain("Public data unavailable");
    expect(events[0].brief.summary.join(" ")).not.toContain("Weather:");
  });

  it("surfaces partial-source diagnostics while keeping the brief online", async () => {
    const events: Array<{ status: string; error?: string }> = [];
    const partialFetch = async () => ({
      ok: true as const,
      brief: { ...LIVE_TEST_DEBRIEF, status: "partial" as const },
      error: "news: request failed"
    });
    const client: BriefDataClient = { fetchLatest: partialFetch, refresh: partialFetch };
    const controller = new RefreshController({
      client,
      refreshSeconds: 300,
      onBrief: (_brief, status, error) => events.push({ status, error }),
      onError: () => undefined
    });

    await controller.refresh(false);

    expect(events).toEqual([{ status: "online", error: "news: request failed" }]);
  });

  it("uses a restored persistent brief when the first refresh fails", async () => {
    const events: Array<{ brief: Debrief; status: string }> = [];
    const failedFetch = async () => ({ ok: false as const, brief: null, error: "Offline" });
    const client: BriefDataClient = { fetchLatest: failedFetch, refresh: failedFetch };
    const controller = new RefreshController({
      client,
      refreshSeconds: 300,
      initialBrief: { ...LIVE_TEST_DEBRIEF, stale: true },
      onBrief: (brief, status) => events.push({ brief, status }),
      onError: () => undefined
    });

    await controller.refresh(false);

    expect(events).toHaveLength(1);
    expect(events[0].status).toBe("offline");
    expect(events[0].brief.locationLabel).toBe("Edmonton Green, London");
    expect(events[0].brief.sourceStatus.connectivity).toBe("offline");
  });
});
