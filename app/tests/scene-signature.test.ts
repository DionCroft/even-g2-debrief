import { describe, expect, it } from "vitest";
import type { DebriefSceneDescriptor } from "../src/visual/scene-selection";
import { sceneSignature } from "../src/visual/scene-signature";

const SCENE: DebriefSceneDescriptor = {
  card: "overview",
  timePeriod: "day",
  season: "summer",
  isDay: true,
  weather: "clear",
  windLevel: "calm",
  rainLevel: "none",
  pollenType: "none",
  pollenLevel: "none",
  travelState: "good",
  severity: "normal"
};

describe("scene signatures", () => {
  it("is stable for the same descriptor and frame", () => {
    expect(sceneSignature(SCENE, 0)).toBe(sceneSignature({ ...SCENE }, 0));
  });

  it("changes for season, day/night, weather, and frame", () => {
    const original = sceneSignature(SCENE, 0);
    expect(sceneSignature({ ...SCENE, season: "winter" }, 0)).not.toBe(original);
    expect(sceneSignature({ ...SCENE, isDay: false }, 0)).not.toBe(original);
    expect(sceneSignature({ ...SCENE, weather: "rain" }, 0)).not.toBe(original);
    expect(sceneSignature(SCENE, 1)).not.toBe(original);
  });
});
