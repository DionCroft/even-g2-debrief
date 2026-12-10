import type { DebriefSceneFrame } from "./animation-policy";
import type { DebriefSceneDescriptor } from "./scene-selection";

export function sceneDescriptorSignature(scene: DebriefSceneDescriptor): string {
  return [
    scene.card,
    scene.timePeriod,
    scene.season,
    scene.isDay ? "day" : "night",
    scene.weather,
    scene.windLevel,
    scene.rainLevel,
    scene.pollenType,
    scene.pollenLevel,
    scene.travelState,
    scene.severity
  ].join(":");
}

export function sceneSignature(
  scene: DebriefSceneDescriptor,
  frame: DebriefSceneFrame
): string {
  return `${sceneDescriptorSignature(scene)}:${frame}`;
}
