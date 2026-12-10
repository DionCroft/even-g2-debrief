import { describe, expect, it } from "vitest";
import {
  animationIntervalMs,
  frameAfterSceneSelection,
  nextSceneFrame
} from "../src/visual/animation-policy";

describe("animation policy", () => {
  it("uses the four product animation modes", () => {
    expect(animationIntervalMs("reduced")).toBeNull();
    expect(animationIntervalMs("calm")).toBe(5000);
    expect(animationIntervalMs("standard")).toBe(3000);
    expect(animationIntervalMs("expressive")).toBe(2000);
  });

  it("never permits a production frame interval below two seconds", () => {
    expect(animationIntervalMs("standard", 500, true)).toBe(2000);
    expect(animationIntervalMs("standard", 500, false)).toBe(500);
  });

  it("cycles four frames deterministically", () => {
    expect([0, 1, 2, 3].map((frame) => nextSceneFrame(frame as 0 | 1 | 2 | 3))).toEqual([1, 2, 3, 0]);
  });

  it("resets to frame zero when the selected scene changes", () => {
    expect(frameAfterSceneSelection(3, "weather:rain", "weather:rain")).toBe(3);
    expect(frameAfterSceneSelection(3, "weather:rain", "travel:minor")).toBe(0);
  });
});
