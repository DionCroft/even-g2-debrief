import type { EvenClient } from "./even-client";

export type EvenInputAction = "single-press" | "double-press" | "swipe-up" | "swipe-down";

export interface EvenInputHandlers {
  readonly onNextCard: () => void;
  readonly onNextPage: () => void;
  readonly onPreviousPage: () => void;
  readonly onExit: () => void | Promise<void>;
}

export function bindEvenInputEvents(
  evenClient: EvenClient,
  handlers: EvenInputHandlers
): () => void {
  return evenClient.onInput((rawEvent) => {
    const action = normalizeEvenInputAction(rawEvent);

    switch (action) {
      case "single-press":
        handlers.onNextCard();
        break;
      case "swipe-up":
        handlers.onNextPage();
        break;
      case "swipe-down":
        handlers.onPreviousPage();
        break;
      case "double-press":
        void handlers.onExit();
        break;
      default:
        break;
    }
  });
}

export function normalizeEvenInputAction(rawEvent: unknown): EvenInputAction | null {
  const value = readInputValue(rawEvent).toLowerCase().replace(/[\s_]+/g, "-");

  if (["single-press", "singlepress", "press", "tap", "button-press"].includes(value)) {
    return "single-press";
  }

  if (["double-press", "doublepress", "double-tap", "doubletap"].includes(value)) {
    return "double-press";
  }

  if (["swipe-up", "swipeup", "up"].includes(value)) {
    return "swipe-up";
  }

  if (["swipe-down", "swipedown", "down"].includes(value)) {
    return "swipe-down";
  }

  return null;
}

function readInputValue(rawEvent: unknown): string {
  if (typeof rawEvent === "string") {
    return rawEvent;
  }

  if (!isRecord(rawEvent)) {
    return "";
  }

  return (
    readString(rawEvent.action) ??
    readString(rawEvent.type) ??
    readString(rawEvent.gesture) ??
    readString(rawEvent.name) ??
    readString(rawEvent.event) ??
    ""
  );
}

function readString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
