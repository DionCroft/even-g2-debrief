import { describe, expect, it } from "vitest";
import { StandaloneBriefClient } from "../src/api/standalone-client";
import { createDefaultPreferences, DebriefPreferences } from "../src/preferences/debrief-preferences";

describe("standalone Debrief client", () => {
  it("builds the five-card brief directly from public data sources", async () => {
    const requestedUrls: string[] = [];
    const client = createClient(async (input) => {
      const url = String(input);
      requestedUrls.push(url);
      return sourceResponse(url);
    });

    const result = await client.fetchLatest();

    expect(result.ok).toBe(true);
    expect(result.brief?.title).toBe("London Brief");
    expect(result.brief?.cards[0].title).toBe("Morning");
    expect(result.brief?.summary[0]).toMatch(/^TfL:/);
    expect(result.brief?.cards.map((card) => card.id)).toEqual([
      "overview",
      "weather",
      "travel",
      "environment",
      "news"
    ]);
    expect(result.brief?.sourceStatus).toEqual({
      weather: "ok",
      tfl: "ok",
      air_quality: "ok",
      news: "ok"
    });
    expect(result.brief?.cards.find((card) => card.id === "travel")?.lines).toContain(
      "Central: Minor Delays"
    );
    expect(result.brief?.cards.find((card) => card.id === "weather")?.lines).toContain(
      "Next: 12:00 19.1C partly cloudy"
    );
    expect(result.brief?.cards.find((card) => card.id === "weather")?.lines).toContain(
      "Rain: 11:00 55%"
    );
    expect(result.brief?.cards.find((card) => card.id === "weather")?.lines).toContain(
      "Sun: set 21:14 | UV 4.2 mod"
    );
    expect(result.brief?.cards.find((card) => card.id === "weather")?.lines).toContain(
      "Wind: 12 km/h, gusts 24"
    );
    expect(result.brief?.visualContext).toMatchObject({
      timezone: "Europe/London",
      hemisphere: "northern",
      season: "summer",
      timePeriod: "day",
      isDay: true,
      weather: "cloud",
      windLevel: "breezy",
      rainLevel: "light",
      pollenType: "mugwort",
      pollenLevel: "moderate",
      travelState: "minor"
    });
    expect(requestedUrls.every((url) => url.startsWith("https://"))).toBe(true);
    expect(requestedUrls).toHaveLength(4);
    const weatherRequest = new URL(requestedUrls.find((url) => url.includes("/v1/forecast")) ?? "https://invalid");
    expect(weatherRequest.searchParams.get("forecast_hours")).toBe("12");
    expect(weatherRequest.searchParams.get("hourly")).toContain("precipitation_probability");
    expect(weatherRequest.searchParams.get("daily")).toContain("sunset");
  });

  it("keeps working when one public source fails", async () => {
    const client = createClient(async (input) => {
      const url = String(input);
      if (url.includes("api.tfl.gov.uk")) {
        throw new Error("TfL temporarily unavailable");
      }
      return sourceResponse(url);
    });

    const result = await client.refresh();

    expect(result.ok).toBe(true);
    expect(result.brief?.status).toBe("partial");
    expect(result.brief?.sourceStatus.tfl).toBe("error");
    expect(result.brief?.cards.find((card) => card.id === "travel")?.lines).toEqual([
      "TfL unavailable"
    ]);
  });

  it("uses reverse-geocoded live location directly", async () => {
    const client = createClient(async (input) => sourceResponse(String(input)));

    const location = await client.updateLocation({
      latitude: 51.615,
      longitude: -0.061,
      label: "Live location",
      timezone: "Europe/London"
    });
    const result = await client.fetchLatest();

    expect(location).toEqual({
      ok: true,
      locationLabel: "Edmonton Green, London",
      error: null
    });
    expect(result.brief?.locationSource).toBe("live");
    expect(result.brief?.locationLabel).toBe("Edmonton Green, London");
  });

  it("does not relabel an in-flight city brief as live location", async () => {
    let releaseWeather!: () => void;
    const weatherGate = new Promise<void>((resolve) => {
      releaseWeather = resolve;
    });
    const client = createClient(async (input) => {
      const url = String(input);
      if (url.includes("api.open-meteo.com/v1/forecast")) {
        await weatherGate;
      }
      return sourceResponse(url);
    });

    const cityRefresh = client.fetchLatest();
    await client.updateLocation({
      latitude: 51.615,
      longitude: -0.061,
      label: "Live location",
      timezone: "Europe/London"
    });
    releaseWeather();

    const result = await cityRefresh;
    expect(result.brief?.locationSource).toBe("configured");
    expect(result.brief?.locationLabel).toBe("London");
  });

  it("applies temperature and news source preferences to public requests", async () => {
    const requestedUrls: string[] = [];
    const preferences: DebriefPreferences = {
      ...createDefaultPreferences(),
      temperatureUnit: "fahrenheit",
      newsFocus: "technology"
    };
    const client = createClient(async (input) => {
      requestedUrls.push(String(input));
      return sourceResponse(String(input));
    }, preferences);

    const result = await client.fetchLatest();
    const weatherUrl = new URL(requestedUrls.find((url) => url.includes("/v1/forecast")) ?? "https://invalid");
    const newsUrl = new URL(requestedUrls.find((url) => url.includes("content.guardianapis.com")) ?? "https://invalid");

    expect(weatherUrl.searchParams.get("temperature_unit")).toBe("fahrenheit");
    expect(newsUrl.searchParams.get("section")).toBe("technology");
    expect(result.brief?.cards.find((card) => card.id === "weather")?.lines[0]).toContain("18.4F");
  });

  it("shows a dry short-range outlook and the next sunrise at night", async () => {
    const client = createClient(async (input) => {
      const url = String(input);
      if (!url.includes("api.open-meteo.com/v1/forecast")) {
        return sourceResponse(url);
      }
      return jsonResponse({
        current: {
          time: "2026-07-10T23:00",
          temperature_2m: 15,
          apparent_temperature: 14,
          weather_code: 1,
          precipitation: 0,
          wind_speed_10m: 5,
          wind_gusts_10m: 8,
          is_day: 0
        },
        hourly: {
          time: ["2026-07-10T23:00", "2026-07-11T00:00", "2026-07-11T01:00", "2026-07-11T02:00"],
          temperature_2m: [15, 14, 13.5, 13],
          precipitation_probability: [5, 5, 10, 10],
          precipitation: [0, 0, 0, 0],
          weather_code: [1, 1, 2, 2]
        },
        daily: {
          temperature_2m_min: [12],
          temperature_2m_max: [20],
          precipitation_probability_max: [20],
          sunrise: ["2026-07-10T04:53", "2026-07-11T04:54"],
          sunset: ["2026-07-10T21:14", "2026-07-11T21:13"],
          uv_index_max: [4, 4]
        }
      });
    });

    const result = await client.fetchLatest();
    const weatherLines = result.brief?.cards.find((card) => card.id === "weather")?.lines ?? [];
    expect(weatherLines).toContain("Rain: Dry next 6h");
    expect(weatherLines).toContain("Sun: rise 04:54 | UV 4 mod");
  });
});

function createClient(
  fetchImpl: typeof fetch,
  preferences = createDefaultPreferences()
): StandaloneBriefClient {
  return new StandaloneBriefClient({
    defaultLocation: {
      latitude: 51.5072,
      longitude: -0.1276,
      label: "London",
      source: "configured",
      timezone: "Europe/London"
    },
    fetchImpl,
    preferences,
    now: () => new Date("2026-07-10T08:30:00Z")
  });
}

function sourceResponse(url: string): Response {
  if (url.includes("api.open-meteo.com/v1/forecast")) {
    return jsonResponse({
      current: {
        time: "2026-07-10T09:00",
        temperature_2m: 18.4,
        apparent_temperature: 17.8,
        weather_code: 3,
        precipitation: 0,
        wind_speed_10m: 12,
        wind_gusts_10m: 24,
        is_day: 1
      },
      hourly: {
        time: [
          "2026-07-10T09:00",
          "2026-07-10T10:00",
          "2026-07-10T11:00",
          "2026-07-10T12:00"
        ],
        temperature_2m: [18.4, 18.7, 18.9, 19.1],
        precipitation_probability: [10, 30, 55, 45],
        precipitation: [0, 0, 0.2, 0.1],
        weather_code: [3, 3, 61, 2]
      },
      daily: {
        temperature_2m_min: [13],
        temperature_2m_max: [21],
        precipitation_probability_max: [55],
        sunrise: ["2026-07-10T04:53", "2026-07-11T04:54"],
        sunset: ["2026-07-10T21:14", "2026-07-11T21:13"],
        uv_index_max: [4.2, 3.8]
      }
    });
  }
  if (url.includes("api.tfl.gov.uk")) {
    return jsonResponse([
      {
        id: "central",
        name: "Central",
        lineStatuses: [{ statusSeverity: 9, statusSeverityDescription: "Minor Delays" }]
      },
      {
        id: "victoria",
        name: "Victoria",
        lineStatuses: [{ statusSeverity: 10, statusSeverityDescription: "Good Service" }]
      }
    ]);
  }
  if (url.includes("air-quality-api.open-meteo.com")) {
    return jsonResponse({
      current: {
        european_aqi: 32,
        pm2_5: 7.2,
        pm10: 11.8,
        grass_pollen: 4,
        mugwort_pollen: 12,
        birch_pollen: 0,
        ragweed_pollen: 0
      }
    });
  }
  if (url.includes("content.guardianapis.com")) {
    return jsonResponse({
      response: {
        results: [
          { webTitle: "Headline one" },
          { webTitle: "Headline two" },
          { webTitle: "Headline three" },
          { webTitle: "Headline four" },
          { webTitle: "Headline five" }
        ]
      }
    });
  }
  if (url.includes("api.postcodes.io")) {
    return jsonResponse({
      result: [{ admin_ward: "Edmonton Green", region: "London" }]
    });
  }
  throw new Error(`Unexpected URL: ${url}`);
}

function jsonResponse(payload: unknown): Response {
  return {
    ok: true,
    status: 200,
    json: async () => payload
  } as Response;
}
