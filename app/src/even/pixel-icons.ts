import {
  G2_IMAGE_CONTAINER_HEIGHT,
  G2_IMAGE_CONTAINER_WIDTH
} from "./g2-layout";
import type { DebriefSceneFrame } from "../visual/animation-policy";
import type { DebriefSceneDescriptor } from "../visual/scene-selection";
import { sceneSignature } from "../visual/scene-signature";

export type DebriefIconFrame = DebriefSceneFrame;

export interface PixelSceneAsset {
  readonly signature: string;
  readonly dataUrl: string;
  readonly bytes: Uint8Array;
}

type PixelTone = 1 | 2 | 3;

const PIXEL_SIZE = 4;
const GRID_SIZE = 16;
const SCENE_CACHE = new Map<string, PixelSceneAsset>();
const PALETTE: Readonly<Record<PixelTone, string>> = {
  1: "#80ff9c",
  2: "#42b968",
  3: "#1e6639"
};

export function paintPixelScene(
  canvas: HTMLCanvasElement,
  scene: DebriefSceneDescriptor,
  frame: DebriefSceneFrame = 0
): void {
  canvas.width = G2_IMAGE_CONTAINER_WIDTH;
  canvas.height = G2_IMAGE_CONTAINER_HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) return;

  context.imageSmoothingEnabled = false;
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#000000";
  context.fillRect(0, 0, canvas.width, canvas.height);

  switch (scene.card) {
    case "weather":
      drawWeather(context, scene, frame);
      break;
    case "travel":
      drawTravel(context, scene, frame);
      break;
    case "environment":
      drawEnvironment(context, scene, frame);
      break;
    case "news":
      drawNews(context, scene, frame);
      break;
    default:
      drawOverview(context, scene, frame);
      break;
  }
}

export function createPixelSceneAsset(
  scene: DebriefSceneDescriptor,
  frame: DebriefSceneFrame = 0
): PixelSceneAsset | null {
  const signature = sceneSignature(scene, frame);
  const cached = SCENE_CACHE.get(signature);
  if (cached) return cached;
  if (typeof document === "undefined") return null;

  const canvas = document.createElement("canvas");
  paintPixelScene(canvas, scene, frame);
  const dataUrl = canvas.toDataURL("image/png");
  const asset = { signature, dataUrl, bytes: dataUrlToBytes(dataUrl) };
  SCENE_CACHE.set(signature, asset);
  return asset;
}

export function cachePixelSceneFrames(scene: DebriefSceneDescriptor): void {
  for (const frame of [0, 1, 2, 3] as const) {
    createPixelSceneAsset(scene, frame);
  }
}

function drawOverview(
  context: CanvasRenderingContext2D,
  scene: DebriefSceneDescriptor,
  frame: DebriefSceneFrame
): void {
  const skylineTone: PixelTone = scene.timePeriod === "night" ? 2 : 1;
  rect(context, 0, 14, 16, 2, 2);
  rect(context, 1, 10, 4, 4, skylineTone);
  rect(context, 6, 8, 4, 6, 2);
  rect(context, 11, 11, 4, 3, skylineTone);

  if (scene.timePeriod === "night") {
    drawMoon(context, 12, 3, frame);
    drawStars(context, frame);
  } else {
    const x = scene.timePeriod === "dawn" ? 4 : scene.timePeriod === "evening" ? 12 : 9;
    const y = scene.timePeriod === "dawn" ? 10 - frame : scene.timePeriod === "evening" ? 6 + frame : 3;
    drawSun(context, x, Math.min(10, Math.max(3, y)), frame, scene.season === "summer");
  }

  const windowCount = scene.timePeriod === "night"
    ? 4
    : scene.timePeriod === "evening"
      ? 1 + frame
      : Math.max(0, 2 - frame);
  [[2, 11], [4, 12], [7, 10], [12, 12]].slice(0, windowCount)
    .forEach(([x, y]) => pixel(context, x, y, 1));
  drawSeasonAccent(context, scene, frame);
}

function drawWeather(
  context: CanvasRenderingContext2D,
  scene: DebriefSceneDescriptor,
  frame: DebriefSceneFrame
): void {
  const cloudShift = scene.windLevel === "windy"
    ? frame - 1
    : scene.windLevel === "breezy"
      ? Math.floor(frame / 2)
      : 0;

  switch (scene.weather) {
    case "clear":
      if (scene.isDay) {
        drawSun(context, 8, 7, frame, scene.season === "summer");
      } else {
        drawMoon(context, 8, 7, frame);
        drawStars(context, frame);
      }
      break;
    case "cloud":
      drawSkyMarker(context, scene.isDay, frame);
      drawCloud(context, cloudShift, 7);
      break;
    case "rain":
      drawSkyMarker(context, scene.isDay, frame);
      drawCloud(context, cloudShift, 5);
      drawRain(context, frame, scene.rainLevel, scene.windLevel);
      if (!scene.isDay) hLine(context, 2, 15, 12, 3);
      break;
    case "storm":
      drawSkyMarker(context, scene.isDay, frame);
      drawCloud(context, cloudShift, 4);
      drawRain(context, frame, "heavy", scene.windLevel);
      drawLightning(context, frame);
      break;
    case "snow":
      drawSkyMarker(context, scene.isDay, frame);
      drawCloud(context, cloudShift, 4);
      drawSnow(context, frame, true);
      break;
    case "fog":
      drawSkyMarker(context, scene.isDay, frame);
      drawFog(context, frame);
      break;
  }

  if (scene.weather !== "storm" && scene.weather !== "snow") {
    drawSeasonAccent(context, scene, frame, true);
  }
}

function drawEnvironment(
  context: CanvasRenderingContext2D,
  scene: DebriefSceneDescriptor,
  frame: DebriefSceneFrame
): void {
  const poor = scene.severity === "warning" || scene.severity === "critical";
  const moderate = scene.severity === "info";
  const flowTone: PixelTone = poor ? 3 : moderate ? 2 : 1;
  drawAirflow(context, frame, flowTone, poor ? 2 : 4);

  if (!poor) {
    sparkle(context, 13, 3 + (frame % 2), 1);
  }

  const pollutionCount = poor ? 8 : moderate ? 4 : 0;
  drawParticles(context, frame, pollutionCount, poor ? 1 : 2);
  drawPollen(context, scene, frame);

  if (poor) {
    rect(context, 1, 12, 10, 1, 3);
    pixel(context, 12, 12, frame % 2 === 0 ? 1 : 2);
  }
}

function drawTravel(
  context: CanvasRenderingContext2D,
  scene: DebriefSceneDescriptor,
  frame: DebriefSceneFrame
): void {
  const movement = scene.travelState === "good"
    ? frame
    : scene.travelState === "minor"
      ? Math.floor(frame / 2)
      : 0;
  const x = Math.min(4, 1 + movement);
  const y = 5;
  rect(context, x, y, 11, 7, scene.travelState === "good" ? 1 : 2);
  rect(context, x + 2, y + 1, 3, 2, 3);
  rect(context, x + 7, y + 1, 3, 2, 3);
  rect(context, x + 1, y + 5, 9, 1, 3);
  pixel(context, x + 2, y + 7, 1);
  pixel(context, x + 8, y + 7, 1);
  hLine(context, 0, 14, 16, 2);

  if (scene.travelState === "minor") {
    drawWarning(context, 14, 2, frame, false);
  } else if (scene.travelState === "major") {
    drawWarning(context, 14, 2, frame, true);
  } else if (scene.travelState === "suspended") {
    drawBarrier(context, frame);
  }

  if (!scene.isDay) {
    pixel(context, 1, 2, 1);
    pixel(context, 4, 1, frame % 2 === 0 ? 1 : 2);
  }
  drawTrackSeasonAccent(context, scene, frame);
}

function drawNews(
  context: CanvasRenderingContext2D,
  scene: DebriefSceneDescriptor,
  frame: DebriefSceneFrame
): void {
  const turn = frame >= 2 ? 1 : 0;
  const tone: PixelTone = scene.isDay ? 1 : 2;
  rect(context, 2, 2, 12, 12, tone);
  rect(context, 3, 3, 4, 4, 3);
  hLine(context, 8, 3, 4, 3);
  hLine(context, 8, 5, 4, 3);
  hLine(context, 3, 8, 9, 2);
  hLine(context, 3, 10, 8 + turn, 2);
  hLine(context, 3, 12, 6 + turn, 2);
  pixel(context, 13, 13 - turn, 1);
}

function drawSeasonAccent(
  context: CanvasRenderingContext2D,
  scene: DebriefSceneDescriptor,
  frame: DebriefSceneFrame,
  subtle = false
): void {
  const count = subtle ? 1 : 2;
  if (scene.season === "spring") {
    for (let index = 0; index < count; index += 1) {
      sparkle(context, (2 + frame * 2 + index * 7) % 15, 2 + index * 5, 2);
    }
  } else if (scene.season === "summer") {
    if (!subtle && scene.isDay) hLine(context, 5 + (frame % 2), 1, 5, 3);
  } else if (scene.season === "autumn") {
    for (let index = 0; index < count; index += 1) {
      const drift = scene.windLevel === "windy" ? frame * 2 : frame;
      pixel(context, (2 + drift + index * 8) % 15, 4 + frame + index * 4, 1);
      pixel(context, (3 + drift + index * 8) % 15, 5 + frame + index * 4, 2);
    }
  } else {
    // Frost is a seasonal edge, not false snowfall on a warm clear day.
    for (let index = 0; index < 3; index += 1) {
      pixel(context, index * 6 + (frame % 2), 15, index % 2 === 0 ? 1 : 2);
    }
  }
}

function drawTrackSeasonAccent(
  context: CanvasRenderingContext2D,
  scene: DebriefSceneDescriptor,
  frame: DebriefSceneFrame
): void {
  if (scene.season === "spring") sparkle(context, 1, 11 + (frame % 2), 2);
  if (scene.season === "summer" && scene.isDay) pixel(context, 15, 1 + (frame % 2), 1);
  if (scene.season === "autumn") pixel(context, 14 - frame, 13, 1);
  if (scene.season === "winter") hLine(context, 0, 15, 16, 1);
}

function drawPollen(
  context: CanvasRenderingContext2D,
  scene: DebriefSceneDescriptor,
  frame: DebriefSceneFrame
): void {
  const countByLevel = { none: 0, low: 2, moderate: 4, high: 6, "very-high": 8 } as const;
  const count = countByLevel[scene.pollenLevel];
  const points = [[1, 2], [5, 5], [10, 2], [14, 6], [2, 10], [7, 13], [12, 11], [15, 14]] as const;
  points.slice(0, count).forEach(([x, y], index) => {
    const driftX = (x + frame + index) % GRID_SIZE;
    const driftY = (y + Math.floor(frame / 2)) % GRID_SIZE;
    drawPollenParticle(context, scene.pollenType, driftX, driftY, index % 2 === 0 ? 1 : 2);
  });
}

function drawPollenParticle(
  context: CanvasRenderingContext2D,
  type: DebriefSceneDescriptor["pollenType"],
  x: number,
  y: number,
  tone: PixelTone
): void {
  if (type === "grass") {
    pixel(context, x, y, tone);
    pixel(context, x, y + 1, tone);
  } else if (type === "birch") {
    pixel(context, x, y, tone);
    pixel(context, x + 1, y + 1, tone);
  } else if (type === "mugwort") {
    rect(context, x, y, 2, 2, tone);
    pixel(context, x + 2, y, tone);
  } else if (type === "ragweed") {
    sparkle(context, x, y, tone);
  }
}

function drawSun(
  context: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  frame: DebriefSceneFrame,
  strong = false
): void {
  rect(context, centerX - 2, centerY - 2, 5, 5, 1);
  const radius = strong && frame % 2 === 1 ? 4 : 3;
  pixel(context, centerX, centerY - radius, 2);
  pixel(context, centerX, centerY + radius, 2);
  pixel(context, centerX - radius, centerY, 2);
  pixel(context, centerX + radius, centerY, 2);
  if (frame === 1 || frame === 3) {
    pixel(context, centerX - 3, centerY - 3, 1);
    pixel(context, centerX + 3, centerY - 3, 1);
    pixel(context, centerX - 3, centerY + 3, 1);
    pixel(context, centerX + 3, centerY + 3, 1);
  }
}

function drawMoon(
  context: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  frame: DebriefSceneFrame
): void {
  rect(context, centerX - 2, centerY - 3, 4, 7, 1);
  rect(context, centerX, centerY - 2, 3, 5, 3);
  if (frame % 2 === 1) pixel(context, centerX - 2, centerY - 3, 2);
}

function drawSkyMarker(
  context: CanvasRenderingContext2D,
  isDay: boolean,
  frame: DebriefSceneFrame
): void {
  if (isDay) drawSun(context, 12, 3, frame);
  else drawMoon(context, 12, 3, frame);
}

function drawStars(context: CanvasRenderingContext2D, frame: DebriefSceneFrame): void {
  [[2, 2], [5, 5], [3, 9], [13, 11]].forEach(([x, y], index) => {
    if ((index + frame) % 2 === 0) pixel(context, x, y, index % 3 === 0 ? 1 : 2);
  });
}

function drawCloud(context: CanvasRenderingContext2D, xOffset: number, y: number): void {
  rect(context, 4 + xOffset, y, 8, 4, 2);
  rect(context, 6 + xOffset, y - 2, 5, 5, 2);
  rect(context, 2 + xOffset, y + 2, 12, 3, 1);
}

function drawRain(
  context: CanvasRenderingContext2D,
  frame: DebriefSceneFrame,
  level: DebriefSceneDescriptor["rainLevel"],
  wind: DebriefSceneDescriptor["windLevel"]
): void {
  const count = level === "heavy" ? 7 : 4;
  const points = [[2, 10], [5, 12], [8, 10], [11, 12], [14, 10], [4, 14], [10, 14]] as const;
  points.slice(0, count).forEach(([x, y], index) => {
    const diagonal = wind === "windy" ? frame : 0;
    pixel(context, Math.min(15, x + diagonal), Math.min(15, y + ((frame + index) % 2)), 1);
  });
}

function drawLightning(context: CanvasRenderingContext2D, frame: DebriefSceneFrame): void {
  if (frame !== 1 && frame !== 3) return;
  rect(context, 8, 9, 2, 2, 1);
  rect(context, 7, 11, 2, 2, 1);
  pixel(context, 6, 13, 1);
}

function drawSnow(
  context: CanvasRenderingContext2D,
  frame: DebriefSceneFrame,
  accumulate: boolean
): void {
  [[3, 9], [7, 11], [11, 9], [14, 12]].forEach(([x, y], index) => {
    const targetY = Math.min(14, y + ((frame + index) % 3));
    pixel(context, x, targetY, 1);
    pixel(context, x + 1, targetY, 2);
  });
  if (accumulate) hLine(context, 1, 15, Math.min(14, 5 + frame * 3), 2);
}

function drawFog(context: CanvasRenderingContext2D, frame: DebriefSceneFrame): void {
  hLine(context, 1 + (frame % 3), 5, 11, 3);
  hLine(context, 4 - Math.min(2, frame % 3), 8, 11, 2);
  hLine(context, 2 + (frame % 3), 11, 10, 1);
  hLine(context, 5 - Math.min(2, frame % 3), 14, 9, 2);
}

function drawAirflow(
  context: CanvasRenderingContext2D,
  frame: DebriefSceneFrame,
  tone: PixelTone,
  length: number
): void {
  const shift = frame % 4;
  hLine(context, 1 + shift, 4, length, tone);
  hLine(context, Math.max(0, 11 - shift), 9, length, tone);
  hLine(context, 2 + shift, 14, Math.max(2, length - 1), tone);
}

function drawParticles(
  context: CanvasRenderingContext2D,
  frame: DebriefSceneFrame,
  count: number,
  tone: PixelTone
): void {
  const points = [[1, 4], [14, 3], [1, 10], [15, 8], [3, 14], [13, 13], [5, 2], [11, 1]] as const;
  points.slice(0, count).forEach(([x, y], index) => {
    pixel(context, (x + frame + index) % GRID_SIZE, Math.min(15, y + ((frame + index) % 2)), tone);
  });
}

function drawWarning(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  frame: DebriefSceneFrame,
  strong: boolean
): void {
  if (!strong || frame % 2 === 0) {
    rect(context, x, y, 1, 4, 1);
    pixel(context, x, y + 5, 1);
  }
}

function drawBarrier(context: CanvasRenderingContext2D, frame: DebriefSceneFrame): void {
  const shift = frame % 2;
  for (let index = 0; index < 5; index += 1) {
    pixel(context, 9 + index, 2 + index + shift, 1);
    pixel(context, 13 - index, 2 + index + shift, 1);
  }
  hLine(context, 9, 9 + shift, 5, 2);
}

function sparkle(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  tone: PixelTone
): void {
  pixel(context, x, y, tone);
  pixel(context, x - 1, y, tone);
  pixel(context, x + 1, y, tone);
  pixel(context, x, y - 1, tone);
  pixel(context, x, y + 1, tone);
}

function rect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  tone: PixelTone
): void {
  const clippedX = Math.max(0, x);
  const clippedY = Math.max(0, y);
  const clippedWidth = Math.min(GRID_SIZE - clippedX, width - (clippedX - x));
  const clippedHeight = Math.min(GRID_SIZE - clippedY, height - (clippedY - y));
  if (clippedWidth <= 0 || clippedHeight <= 0) return;
  context.fillStyle = PALETTE[tone];
  context.fillRect(
    clippedX * PIXEL_SIZE,
    clippedY * PIXEL_SIZE,
    clippedWidth * PIXEL_SIZE,
    clippedHeight * PIXEL_SIZE
  );
}

function hLine(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  length: number,
  tone: PixelTone
): void {
  rect(context, x, y, length, 1, tone);
}

function pixel(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  tone: PixelTone
): void {
  rect(context, x, y, 1, 1, tone);
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}
