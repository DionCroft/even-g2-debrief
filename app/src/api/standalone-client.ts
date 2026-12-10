import type {
  FetchBriefResult,
  LocationResetResult,
  LocationUpdate,
  LocationUpdateResult
} from "./types";
import {
  loadPublicSources,
  PublicSourceLocation,
  PublicSourceOptions,
  resolveLocationLabel
} from "./public-sources";
import { buildStandaloneBrief } from "../brief/card-builder";
import type { DebriefPreferences } from "../preferences/debrief-preferences";

export interface BriefDataClient {
  fetchLatest(): Promise<FetchBriefResult>;
  refresh(): Promise<FetchBriefResult>;
}

export interface StandaloneBriefClientOptions extends PublicSourceOptions {
  readonly defaultLocation: PublicSourceLocation;
  readonly preferences?: DebriefPreferences;
  readonly now?: () => Date;
}

export class StandaloneBriefClient implements BriefDataClient {
  private readonly defaultLocation: PublicSourceLocation;
  private sourceOptions: PublicSourceOptions;
  private readonly now: () => Date;
  private location: PublicSourceLocation;

  constructor(options: StandaloneBriefClientOptions) {
    this.defaultLocation = { ...options.defaultLocation, source: "configured" };
    this.location = this.defaultLocation;
    this.sourceOptions = {
      fetchImpl: options.fetchImpl,
      newsApiUrl: options.newsApiUrl,
      timeoutMs: options.timeoutMs,
      temperatureUnit: options.preferences?.temperatureUnit ?? options.temperatureUnit,
      newsFocus: options.preferences?.newsFocus ?? options.newsFocus
    };
    this.now = options.now ?? (() => new Date());
  }

  fetchLatest(): Promise<FetchBriefResult> {
    return this.fetchBrief();
  }

  refresh(): Promise<FetchBriefResult> {
    return this.fetchBrief();
  }

  updatePreferences(preferences: DebriefPreferences): void {
    this.sourceOptions = {
      ...this.sourceOptions,
      temperatureUnit: preferences.temperatureUnit,
      newsFocus: preferences.newsFocus
    };
  }

  async updateLocation(location: LocationUpdate): Promise<LocationUpdateResult> {
    if (!Number.isFinite(location.latitude) || !Number.isFinite(location.longitude)) {
      return { ok: false, locationLabel: null, error: "Invalid location coordinates" };
    }

    const resolved = await resolveLocationLabel(location.latitude, location.longitude, this.sourceOptions);
    const supplied = cleanLocationLabel(location.label);
    const label = resolved ?? (supplied && supplied.toLowerCase() !== "live location" ? supplied : "Current area");
    this.location = {
      latitude: location.latitude,
      longitude: location.longitude,
      label,
      source: "live",
      timezone: location.timezone?.trim() || this.defaultLocation.timezone
    };
    return { ok: true, locationLabel: label, error: null };
  }

  async resetLocation(): Promise<LocationResetResult> {
    this.location = this.defaultLocation;
    return { ok: true, locationLabel: this.location.label, error: null };
  }

  get currentLocation(): PublicSourceLocation {
    return this.location;
  }

  private async fetchBrief(): Promise<FetchBriefResult> {
    // Keep coordinates and their label paired if live location changes while an
    // earlier configured-city request is still in flight.
    const location = { ...this.location };

    try {
      const snapshot = await loadPublicSources(location, this.sourceOptions);
      const successful = Object.values(snapshot.sourceStatus).some((status) => status === "ok");
      if (!successful) {
        return {
          ok: false,
          brief: null,
          error: snapshot.errors.join("; ") || "All public data sources are unavailable"
        };
      }
      return {
        ok: true,
        brief: buildStandaloneBrief(location, snapshot, this.now()),
        error: snapshot.errors.length > 0 ? snapshot.errors.join("; ") : null
      };
    } catch (error) {
      return {
        ok: false,
        brief: null,
        error: error instanceof Error ? `${error.name}: ${error.message}` : "Public data refresh failed"
      };
    }
  }
}

function cleanLocationLabel(value: string | undefined): string | null {
  const clean = value?.replace(/\s+/g, " ").trim();
  return clean ? clean.slice(0, 48) : null;
}
