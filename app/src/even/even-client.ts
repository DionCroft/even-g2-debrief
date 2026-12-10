import {
  AppLocationAccuracy,
  CreateStartUpPageContainer,
  ImageContainerProperty,
  ImageRawDataUpdate,
  ImageRawDataUpdateResult,
  EventSourceType,
  MenuContainerProperty,
  MenuItemProperty,
  OsEventTypeList,
  StartUpPageCreateResult,
  TextContainerProperty,
  TextContainerUpgrade,
  type EvenAppBridge,
  type EvenHubEvent,
  type LaunchSource,
  waitForEvenAppBridge
} from "@evenrealities/even_hub_sdk";
import {
  G2_STARTUP_TEXT_CONTAINER_HEIGHT,
  G2_STARTUP_TEXT_CONTAINER_WIDTH,
  G2_STARTUP_TEXT_CONTAINER_X,
  G2_STARTUP_TEXT_CONTAINER_Y,
  G2_IMAGE_CONTAINER_HEIGHT,
  G2_IMAGE_CONTAINER_ID,
  G2_IMAGE_CONTAINER_NAME,
  G2_IMAGE_CONTAINER_WIDTH,
  G2_IMAGE_CONTAINER_X,
  G2_IMAGE_CONTAINER_Y,
  G2_TEXT_CONTAINER_ID,
  G2_TEXT_CONTAINER_NAME,
  G2_TEXT_MAX_LINE_LENGTH,
  G2_TEXT_MAX_LINES
} from "./g2-layout";
import {
  createPixelSceneAsset,
  DebriefIconFrame
} from "./pixel-icons";
import type { DebriefSceneDescriptor } from "../visual/scene-selection";
import { sceneSignature } from "../visual/scene-signature";
import { debriefMenu, type EvenInputAction } from "./input-events";

export type RawInputHandler = (event: unknown) => void;

export interface EvenClientLocation {
  readonly latitude: number;
  readonly longitude: number;
  readonly accuracyM: number | null;
}

export interface EvenClientInitResult {
  readonly bridgeAvailable: boolean;
  readonly message: string;
}

export interface EvenClient {
  readonly bridgeAvailable: boolean;
  initialize(initialText?: string): Promise<EvenClientInitResult>;
  sendDisplayText(text: string): void;
  sendDisplayImage(scene: DebriefSceneDescriptor, frame?: DebriefIconFrame): void;
  getCurrentLocation(): Promise<EvenClientLocation | null>;
  onInput(handler: RawInputHandler): () => void;
  shutdown(): Promise<void>;
}

export const DEBRIEF_STARTUP_TEXT = [
  "Debrief",
  "Loading brief...",
  "Tap: next card",
  "Swipe: pages",
  "Double: exit"
].join("\n");

const DISPLAY_UPDATE_INTERVAL_MS = 250;
const BRIDGE_WAIT_TIMEOUT_MS = 2500;

export function createEvenClient(): EvenClient {
  return new DebriefEvenClient();
}

class DebriefEvenClient implements EvenClient {
  private bridge: EvenAppBridge | null = null;
  private initPromise: Promise<EvenClientInitResult> | null = null;
  private bridgeUnavailable = false;
  private hubEventUnsubscribe: (() => void) | null = null;
  private inputHandler: RawInputHandler | null = null;
  private lastDisplayText = "";
  private pendingDisplayText: string | null = null;
  private lastDisplaySentAt = 0;
  private displayTimer: ReturnType<typeof setTimeout> | null = null;
  private displayUpdateInFlight = false;
  private lastImageSignature = "";
  private pendingImage: { scene: DebriefSceneDescriptor; frame: DebriefIconFrame } | null = null;
  private imageUpdateInFlight = false;

  get bridgeAvailable(): boolean {
    return this.bridge !== null;
  }

  initialize(initialText = DEBRIEF_STARTUP_TEXT): Promise<EvenClientInitResult> {
    if (this.bridge) {
      return Promise.resolve({ bridgeAvailable: true, message: "G2 bridge available" });
    }

    if (this.bridgeUnavailable) {
      return Promise.resolve({ bridgeAvailable: false, message: "Browser mode" });
    }

    if (!this.initPromise) {
      this.initPromise = this.initializeBridge(initialText);
    }

    return this.initPromise;
  }

  sendDisplayText(text: string): void {
    if (!this.bridge) {
      return;
    }

    const compactText = compactDisplayText(text);
    if (compactText === this.lastDisplayText) {
      return;
    }

    this.pendingDisplayText = compactText;
    this.scheduleDisplayUpdate();
  }

  sendDisplayImage(scene: DebriefSceneDescriptor, frame: DebriefIconFrame = 0): void {
    const signature = sceneSignature(scene, frame);
    const pendingSignature = this.pendingImage
      ? sceneSignature(this.pendingImage.scene, this.pendingImage.frame)
      : "";
    if (!this.bridge || signature === this.lastImageSignature || signature === pendingSignature) {
      return;
    }
    this.pendingImage = { scene, frame };
    void this.flushImageUpdate();
  }

  async getCurrentLocation(): Promise<EvenClientLocation | null> {
    if (!this.bridge) {
      return null;
    }

    try {
      const location = await this.bridge.getAppLocation({
        accuracy: AppLocationAccuracy.Medium,
        timeoutMs: 7000
      });
      if (!location) {
        return null;
      }

      return {
        latitude: location.latitude,
        longitude: location.longitude,
        accuracyM: typeof location.accuracy === "number" ? location.accuracy : null
      };
    } catch (error) {
      console.warn("Debrief G2 location request failed.", error);
      return null;
    }
  }

  onInput(handler: RawInputHandler): () => void {
    this.inputHandler = handler;
    this.ensureHubEventSubscription();

    return (): void => {
      if (this.inputHandler === handler) {
        this.inputHandler = null;
      }
    };
  }

  async shutdown(): Promise<void> {
    if (this.displayTimer) {
      clearTimeout(this.displayTimer);
      this.displayTimer = null;
    }

    this.pendingDisplayText = null;
    this.pendingImage = null;
    this.hubEventUnsubscribe?.();
    this.hubEventUnsubscribe = null;

    if (!this.bridge) {
      return;
    }

    try {
      await this.bridge.shutDownPageContainer(1);
    } catch (error) {
      console.warn("Debrief shutdown request failed.", error);
    }
  }

  private async initializeBridge(initialText: string): Promise<EvenClientInitResult> {
    if (typeof window === "undefined") {
      this.bridgeUnavailable = true;
      return { bridgeAvailable: false, message: "Browser runtime unavailable" };
    }

    try {
      const bridge = await waitForBridgeWithTimeout(BRIDGE_WAIT_TIMEOUT_MS);
      const launchSourcePromise = waitForLaunchSource(bridge, 350);

      const startupText = compactDisplayText(initialText);
      const startupResult = await this.createFullscreenStartupContainer(bridge, startupText);
      const launchSource = await launchSourcePromise;
      const launchSuffix = launchSource ? `, ${launchSource}` : ", launch unknown";

      if (startupResult !== StartUpPageCreateResult.success) {
        this.bridgeUnavailable = true;
        return {
          bridgeAvailable: false,
          message: `G2 startup container was not accepted (${startupResult})`
        };
      }

      this.bridge = bridge;
      this.lastDisplayText = startupText;
      this.lastDisplaySentAt = Date.now();
      this.ensureHubEventSubscription();
      return { bridgeAvailable: true, message: `G2 bridge ready (text + pixel icon${launchSuffix})` };
    } catch (error) {
      console.info("Debrief running without the Even Hub bridge.", error);
      this.bridge = null;
      this.bridgeUnavailable = true;
      this.initPromise = null;
      return { bridgeAvailable: false, message: "Browser mode" };
    }
  }

  private async createFullscreenStartupContainer(
    bridge: EvenAppBridge,
    startupText: string
  ): Promise<StartUpPageCreateResult> {
    return await bridge.createStartUpPageContainer(
      new CreateStartUpPageContainer({
        containerTotalNum: 2,
        textObject: [createStartupTextContainer(startupText)],
        imageObject: [createStartupImageContainer()],
        menuObject: new MenuContainerProperty({
          menuItems: debriefMenu.map(({ itemID, itemName }) => new MenuItemProperty({ itemID, itemName }))
        })
      })
    );
  }

  private ensureHubEventSubscription(): void {
    if (!this.bridge || this.hubEventUnsubscribe) {
      return;
    }

    this.hubEventUnsubscribe = this.bridge.onEvenHubEvent((event) => {
      const action = mapEvenHubEventToInputAction(event);
      if (action && this.inputHandler) {
        this.inputHandler(action);
      }
    });
  }

  private scheduleDisplayUpdate(): void {
    if (!this.pendingDisplayText || !this.bridge) {
      return;
    }

    const elapsed = Date.now() - this.lastDisplaySentAt;
    if (elapsed >= DISPLAY_UPDATE_INTERVAL_MS) {
      void this.flushDisplayUpdate();
      return;
    }

    if (!this.displayTimer) {
      this.displayTimer = setTimeout(() => {
        this.displayTimer = null;
        void this.flushDisplayUpdate();
      }, DISPLAY_UPDATE_INTERVAL_MS - elapsed);
    }
  }

  private async flushDisplayUpdate(): Promise<void> {
    if (!this.bridge || !this.pendingDisplayText || this.displayUpdateInFlight) {
      return;
    }

    const text = this.pendingDisplayText;
    this.pendingDisplayText = null;
    this.displayUpdateInFlight = true;

    try {
      const updated = await this.bridge.textContainerUpgrade(
        new TextContainerUpgrade({
          containerID: G2_TEXT_CONTAINER_ID,
          containerName: G2_TEXT_CONTAINER_NAME,
          contentOffset: 0,
          contentLength: text.length,
          content: text
        })
      );

      if (updated) {
        this.lastDisplayText = text;
        this.lastDisplaySentAt = Date.now();
      }
    } catch (error) {
      console.warn("Debrief display update failed.", error);
    } finally {
      this.displayUpdateInFlight = false;
      if (this.pendingDisplayText) {
        this.scheduleDisplayUpdate();
      }
    }
  }

  private async flushImageUpdate(): Promise<void> {
    if (!this.bridge || !this.pendingImage || this.imageUpdateInFlight) {
      return;
    }

    const { scene, frame } = this.pendingImage;
    this.pendingImage = null;
    const asset = createPixelSceneAsset(scene, frame);
    if (!asset) {
      return;
    }

    this.imageUpdateInFlight = true;
    try {
      const result = await this.bridge.updateImageRawData(
        new ImageRawDataUpdate({
          containerID: G2_IMAGE_CONTAINER_ID,
          containerName: G2_IMAGE_CONTAINER_NAME,
          imageData: asset.bytes
        })
      );
      if (result === ImageRawDataUpdateResult.success) {
        this.lastImageSignature = sceneSignature(scene, frame);
      } else {
        console.warn(`Debrief image update was not accepted (${result}).`);
      }
    } catch (error) {
      console.warn("Debrief image update failed.", error);
    } finally {
      this.imageUpdateInFlight = false;
      if (this.pendingImage) {
        void this.flushImageUpdate();
      }
    }
  }
}

function createStartupTextContainer(content: string): TextContainerProperty {
  return new TextContainerProperty({
    xPosition: G2_STARTUP_TEXT_CONTAINER_X,
    yPosition: G2_STARTUP_TEXT_CONTAINER_Y,
    width: G2_STARTUP_TEXT_CONTAINER_WIDTH,
    height: G2_STARTUP_TEXT_CONTAINER_HEIGHT,
    borderWidth: 0,
    borderColor: 0,
    borderRadius: 0,
    paddingLength: 0,
    containerID: G2_TEXT_CONTAINER_ID,
    containerName: G2_TEXT_CONTAINER_NAME,
    isEventCapture: 1,
    content
  });
}

function createStartupImageContainer(): ImageContainerProperty {
  return new ImageContainerProperty({
    xPosition: G2_IMAGE_CONTAINER_X,
    yPosition: G2_IMAGE_CONTAINER_Y,
    width: G2_IMAGE_CONTAINER_WIDTH,
    height: G2_IMAGE_CONTAINER_HEIGHT,
    containerID: G2_IMAGE_CONTAINER_ID,
    containerName: G2_IMAGE_CONTAINER_NAME
  });
}

async function waitForBridgeWithTimeout(timeoutMs: number): Promise<EvenAppBridge> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      waitForEvenAppBridge(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("Even Hub bridge wait timed out")), timeoutMs);
      })
    ]);
  } finally {
    clearTimeout(timer);
  }
}

async function waitForLaunchSource(bridge: EvenAppBridge, timeoutMs: number): Promise<LaunchSource | null> {
  return await new Promise((resolve) => {
    let settled = false;
    let unsubscribe: (() => void) | null = null;
    const timer = setTimeout(() => {
      if (settled) {
        return;
      }
      settled = true;
      unsubscribe?.();
      resolve(null);
    }, timeoutMs);

    unsubscribe = bridge.onLaunchSource((source) => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      unsubscribe?.();
      resolve(source);
    });
  });
}

export function mapEvenHubEventToInputAction(event: EvenHubEvent): EvenInputAction | null {
  if (event.menuItemClickEvent) {
    const { itemID } = event.menuItemClickEvent;
    return debriefMenu.find((item) => item.itemID === itemID)?.action ?? null;
  }
  if (event.sysEvent?.imuData) return null;
  const item = event.textEvent ?? event.listEvent;
  const source = event.sysEvent?.eventSource;
  // EventType is sometimes omitted for the zero-valued tap.
  const knownSource = source === EventSourceType.TOUCH_EVENT_FROM_GLASSES_L
    || source === EventSourceType.TOUCH_EVENT_FROM_GLASSES_R || source === EventSourceType.TOUCH_EVENT_FROM_RING;
  const eventType = item?.eventType ?? event.sysEvent?.eventType ??
    (item || knownSource ? OsEventTypeList.CLICK_EVENT : undefined);

  switch (eventType) {
    case OsEventTypeList.CLICK_EVENT:
      return "single-press";
    case OsEventTypeList.SCROLL_TOP_EVENT:
      return "swipe-up";
    case OsEventTypeList.SCROLL_BOTTOM_EVENT:
      return "swipe-down";
    case OsEventTypeList.DOUBLE_CLICK_EVENT:
      return "double-press";
    default:
      return null;
  }
}

function compactDisplayText(text: string): string {
  return text
    .split("\n")
    .map((line) => line.trim().slice(0, G2_TEXT_MAX_LINE_LENGTH))
    .filter(Boolean)
    .slice(0, G2_TEXT_MAX_LINES)
    .join("\n");
}
