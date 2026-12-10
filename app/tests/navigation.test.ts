import { describe, expect, it } from "vitest";
import { nextCardIndex, previousCardIndex } from "../src/brief/card-state";
import { clampTravelOffset, travelMaxOffset, travelVisibleRange, travelWindowLines } from "../src/brief/card-pages";
import { bindEvenInputEvents, normalizeEvenInputAction } from "../src/even/input-events";
import type { EvenClient } from "../src/even/even-client";

describe("card navigation", () => {
  it("next card wraps around", () => {
    expect(nextCardIndex(-1, 3)).toBe(0);
    expect(nextCardIndex(0, 3)).toBe(1);
    expect(nextCardIndex(2, 3)).toBe(0);
  });

  it("previous card wraps around", () => {
    expect(previousCardIndex(-1, 3)).toBe(2);
    expect(previousCardIndex(0, 3)).toBe(2);
    expect(previousCardIndex(2, 3)).toBe(1);
  });

  it("scrolls a rolling window through every affected TfL line", () => {
    const travel = {
      id: "travel",
      title: "Travel",
      severity: "warning" as const,
      lines: ["TfL: 8/20 affected", ...Array.from({ length: 8 }, (_, index) => `Line ${index}`)]
    };

    expect(travelMaxOffset(travel)).toBe(3);
    expect(travelWindowLines(travel, 0)).toEqual([
      "8 / 20 LINES AFFECTED",
      "! Line 0",
      "! Line 1",
      "! Line 2",
      "! Line 3",
      "! Line 4",
      "SCROLL [#------] 1-5/8"
    ]);
    expect(travelWindowLines(travel, 1)).toContain("! Line 5");
    expect(travelWindowLines(travel, 3)).toContain("! Line 7");
    expect(clampTravelOffset(travel, 99)).toBe(3);
    expect(travelVisibleRange(travel, 1)).toBe("Lines 2-6 of 8");
  });
});

describe("input mapping", () => {
  it("normalizes expected G2 inputs", () => {
    expect(normalizeEvenInputAction("single-press")).toBe("single-press");
    expect(normalizeEvenInputAction("swipe-up")).toBe("swipe-up");
    expect(normalizeEvenInputAction("swipe-down")).toBe("swipe-down");
    expect(normalizeEvenInputAction("double-press")).toBe("double-press");
  });

  it("maps double press to exit, not refresh", () => {
    const calls: string[] = [];
    const client = createInputTestClient("double-press");

    bindEvenInputEvents(client, {
      onNextCard: () => {
        calls.push("next");
      },
      onNextPage: () => {
        calls.push("next-page");
      },
      onPreviousPage: () => {
        calls.push("previous");
      },
      onExit: () => {
        calls.push("exit");
      }
    });

    expect(calls).toEqual(["exit"]);
  });

  it("keeps tap and swipe navigation distinct", () => {
    const calls: string[] = [];
    for (const event of ["single-press", "swipe-up", "swipe-down"]) {
      bindEvenInputEvents(createInputTestClient(event), {
        onNextCard: () => calls.push("next-card"),
        onNextPage: () => calls.push("next-page"),
        onPreviousPage: () => calls.push("previous-page"),
        onExit: () => {
          calls.push("exit");
        }
      });
    }

    expect(calls).toEqual(["next-card", "next-page", "previous-page"]);
  });
});

function createInputTestClient(event: unknown): EvenClient {
  return {
    bridgeAvailable: false,
    initialize: async () => ({
      bridgeAvailable: false,
      message: "Browser mode"
    }),
    sendDisplayText: () => undefined,
    sendDisplayImage: () => undefined,
    getCurrentLocation: async () => null,
    onInput: (handler) => {
      handler(event);
      return () => undefined;
    },
    shutdown: async () => undefined
  };
}
