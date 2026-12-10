export type AnimationMode = "reduced" | "calm" | "standard" | "expressive";
export type DebriefSceneFrame = 0 | 1 | 2 | 3;

const MODE_INTERVALS: Record<Exclude<AnimationMode, "reduced">, number> = {
  calm: 5000,
  standard: 3000,
  expressive: 2000
};

export function animationIntervalMs(
  mode: AnimationMode,
  developmentOverrideMs?: number,
  production = false
): number | null {
  if (mode === "reduced") {
    return null;
  }

  const defaultInterval = MODE_INTERVALS[mode];
  if (!Number.isFinite(developmentOverrideMs) || (developmentOverrideMs ?? 0) <= 0) {
    return defaultInterval;
  }
  return production
    ? Math.max(2000, developmentOverrideMs as number)
    : Math.max(250, developmentOverrideMs as number);
}

export function nextSceneFrame(frame: DebriefSceneFrame): DebriefSceneFrame {
  return ((frame + 1) % 4) as DebriefSceneFrame;
}

export function frameAfterSceneSelection(
  frame: DebriefSceneFrame,
  previousSignature: string,
  nextSignature: string
): DebriefSceneFrame {
  return previousSignature === nextSignature ? frame : 0;
}
