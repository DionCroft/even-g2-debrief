import {
  NewsFocus,
  newsSectionForFocus,
  TemperatureUnit
} from "../preferences/debrief-preferences";
import type {
  DebriefPollenLevel,
  DebriefPollenType
} from "../visual/scene-context";

export interface PublicSourceLocation {
  readonly latitude: number;
  readonly longitude: number;
  readonly label: string;
  readonly source: "configured" | "live";
  readonly timezone: string;
}

export interface WeatherData {
  readonly temperature: string;
  readonly condition: string;
  readonly feelsLike: string;
  readonly minimum: string;
  readonly maximum: string;
  readonly rainRisk: string;
  readonly precipitation: string;
  readonly wind: string;
  readonly later: string;
  readonly rainOutlook: string;
  readonly sunlight: string;
  readonly weatherCode: number | null;
  readonly isDay: boolean | null;
  readonly precipitationMm: number | null;
  readonly rainRiskPercent: number | null;
  readonly windSpeedKph: number | null;
  readonly windGustKph: number | null;
  readonly sunrise: string | null;
  readonly sunset: string | null;
}

export type TflTravelState = "good" | "minor" | "major" | "suspended";

export interface TflData {
  readonly issueCount: number;
  readonly lineCount: number;
  readonly affectedLines: readonly string[];
  readonly severity: "normal" | "warning" | "critical";
  readonly travelState: TflTravelState;
}

export interface EnvironmentData {
  readonly aqi: string;
  readonly pm25: string;
  readonly pm10: string;
  readonly pollen: string;
  readonly topPollen: string;
  readonly aqiValue: number | null;
  readonly topPollenType: DebriefPollenType;
  readonly topPollenValue: number | null;
  readonly pollenLevel: DebriefPollenLevel;
}

export interface PublicSourceSnapshot {
  readonly weather: WeatherData | null;
  readonly tfl: TflData | null;
  readonly environment: EnvironmentData | null;
  readonly news: readonly string[];
  readonly sourceStatus: Record<string, string>;
  readonly errors: readonly string[];
}

export interface PublicSourceOptions {
  readonly fetchImpl?: typeof fetch;
  readonly newsApiUrl?: string;
  readonly timeoutMs?: number;
  readonly temperatureUnit?: TemperatureUnit;
  readonly newsFocus?: NewsFocus;
}

const DEFAULT_TIMEOUT_MS = 12_000;
const DEFAULT_NEWS_API_URL = "https://content.guardianapis.com/search";
const TFL_MODES = "tube,overground,dlr,elizabeth-line,tram";

export async function loadPublicSources(
  location: PublicSourceLocation,
  options: PublicSourceOptions = {}
): Promise<PublicSourceSnapshot> {
  const fetchImpl = options.fetchImpl ?? fetchFromRuntimeWindow;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const [weather, tfl, environment, news] = await Promise.all([
    settleSource("weather", () => fetchWeather(
      location,
      options.temperatureUnit ?? "celsius",
      fetchImpl,
      timeoutMs
    )),
    settleSource("tfl", () => fetchTfl(fetchImpl, timeoutMs)),
    settleSource("air_quality", () => fetchEnvironment(location, fetchImpl, timeoutMs)),
    settleSource("news", () => fetchNews(
      options.newsApiUrl,
      options.newsFocus ?? "uk-world",
      fetchImpl,
      timeoutMs
    ))
  ]);

  return {
    weather: weather.value,
    tfl: tfl.value,
    environment: environment.value,
    news: news.value ?? [],
    sourceStatus: {
      weather: weather.status,
      tfl: tfl.status,
      air_quality: environment.status,
      news: news.status
    },
    errors: [weather.error, tfl.error, environment.error, news.error].filter(isString)
  };
}

export async function resolveLocationLabel(
  latitude: number,
  longitude: number,
  options: PublicSourceOptions = {}
): Promise<string | null> {
  const query = new URLSearchParams({
    lat: String(latitude),
    lon: String(longitude),
    limit: "1",
    radius: "2000"
  });

  try {
    const payload = await fetchJson(
      `https://api.postcodes.io/postcodes?${query}`,
      options.fetchImpl ?? fetchFromRuntimeWindow,
      options.timeoutMs ?? DEFAULT_TIMEOUT_MS
    );
    if (!isRecord(payload) || !Array.isArray(payload.result) || !isRecord(payload.result[0])) {
      return null;
    }

    const result = payload.result[0];
    const locality = cleanPlace(readFirstString(result, [
      "admin_ward",
      "parish",
      "parliamentary_constituency",
      "admin_district"
    ]));
    const region = cleanPlace(readFirstString(result, [
      "region",
      "european_electoral_region",
      "country"
    ]));
    if (locality && region && locality.toLowerCase() !== region.toLowerCase()) {
      return `${locality}, ${region}`.slice(0, 48);
    }
    return locality ?? region;
  } catch {
    return null;
  }
}

async function fetchWeather(
  location: PublicSourceLocation,
  temperatureUnit: TemperatureUnit,
  fetchImpl: typeof fetch,
  timeoutMs: number
): Promise<WeatherData> {
  const query = new URLSearchParams({
    latitude: String(location.latitude),
    longitude: String(location.longitude),
    current: "temperature_2m,apparent_temperature,weather_code,precipitation,wind_speed_10m,wind_gusts_10m,is_day",
    hourly: "temperature_2m,precipitation_probability,precipitation,weather_code",
    daily: "temperature_2m_min,temperature_2m_max,precipitation_probability_max,sunrise,sunset,uv_index_max",
    timezone: location.timezone || "auto",
    temperature_unit: temperatureUnit,
    forecast_hours: "12",
    forecast_days: "2"
  });
  const payload = await fetchJson(
    `https://api.open-meteo.com/v1/forecast?${query}`,
    fetchImpl,
    timeoutMs
  );
  const current = readRecord(payload, "current");
  const hourly = readRecord(payload, "hourly");
  const daily = readRecord(payload, "daily");
  const temperature = readNumber(current.temperature_2m);
  if (temperature === null) {
    throw new Error("Weather response contained no current temperature");
  }

  const weatherCode = readNumber(current.weather_code);
  const currentIsDay = readNumber(current.is_day);
  const precipitationMm = readNumber(current.precipitation);
  const rainRiskPercent = firstNumber(daily.precipitation_probability_max);
  const windSpeedKph = readNumber(current.wind_speed_10m);
  const gusts = readNumber(current.wind_gusts_10m);
  const wind = formatNumberUnit(windSpeedKph, " km/h");
  const temperatureSuffix = temperatureUnit === "fahrenheit" ? "F" : "C";
  const outlook = buildHourlyOutlook(hourly, temperatureSuffix);
  return {
    temperature: formatNumberUnit(temperature, temperatureSuffix),
    condition: weatherCodeLabel(weatherCode),
    feelsLike: formatNumberUnit(readNumber(current.apparent_temperature), temperatureSuffix),
    minimum: formatNumberUnit(firstNumber(daily.temperature_2m_min), temperatureSuffix),
    maximum: formatNumberUnit(firstNumber(daily.temperature_2m_max), temperatureSuffix),
    rainRisk: formatNumberUnit(rainRiskPercent, "%"),
    precipitation: formatNumberUnit(precipitationMm, " mm"),
    wind: gusts === null ? wind : `${wind}, gusts ${formatNumber(gusts)}`,
    later: outlook.later,
    rainOutlook: outlook.rain,
    sunlight: buildSunlightSummary(current, daily),
    weatherCode,
    isDay: currentIsDay === null ? null : currentIsDay === 1,
    precipitationMm,
    rainRiskPercent,
    windSpeedKph,
    windGustKph: gusts,
    sunrise: firstString(daily.sunrise),
    sunset: firstString(daily.sunset)
  };
}

interface HourlyOutlook {
  readonly later: string;
  readonly rain: string;
}

function buildHourlyOutlook(hourly: Record<string, unknown>, temperatureSuffix: string): HourlyOutlook {
  const times = readStringArray(hourly.time);
  const temperatures = readNumberArray(hourly.temperature_2m);
  const probabilities = readNumberArray(hourly.precipitation_probability);
  const precipitation = readNumberArray(hourly.precipitation);
  const weatherCodes = readNumberArray(hourly.weather_code);
  const count = Math.min(times.length, temperatures.length);
  if (count === 0) {
    return { later: "", rain: "" };
  }

  const laterIndex = Math.min(3, count - 1);
  const laterProbability = probabilities[laterIndex] ?? null;
  const later = join(
    clockFromIso(times[laterIndex]),
    formatNumberUnit(temperatures[laterIndex] ?? null, temperatureSuffix),
    weatherCodeLabel(weatherCodes[laterIndex] ?? null),
    laterProbability !== null && laterProbability >= 50
      ? `${formatNumber(laterProbability)}%`
      : ""
  );

  const lookAheadCount = Math.min(7, count);
  let rain = "Dry next 6h";
  for (let index = 0; index < lookAheadCount; index += 1) {
    const probability = probabilities[index] ?? 0;
    const amount = precipitation[index] ?? 0;
    if (probability >= 40 || amount >= 0.1) {
      rain = `${clockFromIso(times[index])} ${formatNumber(probability)}%`;
      break;
    }
  }

  return { later, rain };
}

function buildSunlightSummary(
  current: Record<string, unknown>,
  daily: Record<string, unknown>
): string {
  const now = readString(current.time) ?? "";
  const isDay = readNumber(current.is_day) === 1;
  const events = readStringArray(isDay ? daily.sunset : daily.sunrise);
  const event = events.find((value) => !now || value > now) ?? events[0];
  const eventText = event ? `${isDay ? "set" : "rise"} ${clockFromIso(event)}` : "";
  const uv = firstNumber(daily.uv_index_max);
  const uvText = uv === null ? "" : `UV ${formatNumber(uv)} ${uvLabel(uv)}`;
  return [eventText, uvText].filter(Boolean).join(" | ");
}

function uvLabel(value: number): string {
  if (value < 3) return "low";
  if (value < 6) return "mod";
  if (value < 8) return "high";
  if (value < 11) return "v.high";
  return "extreme";
}

function clockFromIso(value: string): string {
  const match = value.match(/T(\d{2}:\d{2})/);
  return match?.[1] ?? value.slice(0, 5);
}

async function fetchTfl(fetchImpl: typeof fetch, timeoutMs: number): Promise<TflData> {
  const payload = await fetchJson(
    `https://api.tfl.gov.uk/Line/Mode/${TFL_MODES}/Status`,
    fetchImpl,
    timeoutMs
  );
  if (!Array.isArray(payload)) {
    throw new Error("TfL response was not a line list");
  }

  const rows = payload.filter(isRecord).map((line) => {
    const name = readString(line.name) || readString(line.id) || "Line";
    const statuses = Array.isArray(line.lineStatuses) ? line.lineStatuses.filter(isRecord) : [];
    const labels = statuses.map((status) => readString(status.statusSeverityDescription)).filter(isString);
    const label = labels.join(", ") || "Unknown";
    const affected = labels.length === 0 || labels.some((value) => value.toLowerCase() !== "good service");
    const severity = statuses
      .map((status) => readNumber(status.statusSeverity))
      .filter(isNumber)
      .reduce((lowest, value) => Math.min(lowest, value), 10);
    return { name, label, affected, severity, line: `${name}: ${label}` };
  });

  rows.sort((left, right) =>
    Number(right.affected) - Number(left.affected) ||
    left.severity - right.severity ||
    left.name.localeCompare(right.name)
  );
  const affectedRows = rows.filter((row) => row.affected);
  const affectedLines = affectedRows.map((row) => row.line);
  const travelState = tflTravelState(affectedRows.map((row) => row.label));
  return {
    issueCount: affectedLines.length,
    lineCount: rows.length,
    affectedLines,
    severity: tflSeverity(affectedLines),
    travelState
  };
}

async function fetchEnvironment(
  location: PublicSourceLocation,
  fetchImpl: typeof fetch,
  timeoutMs: number
): Promise<EnvironmentData> {
  const query = new URLSearchParams({
    latitude: String(location.latitude),
    longitude: String(location.longitude),
    current: "european_aqi,pm10,pm2_5,grass_pollen,mugwort_pollen,birch_pollen,ragweed_pollen",
    timezone: location.timezone || "auto",
    forecast_days: "1"
  });
  const payload = await fetchJson(
    `https://air-quality-api.open-meteo.com/v1/air-quality?${query}`,
    fetchImpl,
    timeoutMs
  );
  const current = readRecord(payload, "current");
  const aqi = readNumber(current.european_aqi);
  const pm25 = readNumber(current.pm2_5);
  const pm10 = readNumber(current.pm10);
  if (aqi === null && pm25 === null && pm10 === null) {
    throw new Error("Air-quality response contained no current readings");
  }

  const topPollen = selectTopPollen({
    grass: readNumber(current.grass_pollen),
    mugwort: readNumber(current.mugwort_pollen),
    birch: readNumber(current.birch_pollen),
    ragweed: readNumber(current.ragweed_pollen)
  });

  return {
    aqi: aqi === null ? "" : `${aqiLabel(aqi)} - European AQI ${formatNumber(aqi)}`,
    pm25: formatNumberUnit(pm25, " ug/m3"),
    pm10: formatNumberUnit(pm10, " ug/m3"),
    pollen: topPollen ? pollenLevelLabel(topPollen.value) : "No current pollen reading",
    topPollen: topPollen ? `${topPollen.name} (${formatNumber(topPollen.value)} grains/m3)` : "",
    aqiValue: aqi,
    topPollenType: topPollen?.type ?? "none",
    topPollenValue: topPollen?.value ?? null,
    pollenLevel: topPollen ? pollenLevelFromValue(topPollen.value) : "none"
  };
}

async function fetchNews(
  configuredUrl: string | undefined,
  newsFocus: NewsFocus,
  fetchImpl: typeof fetch,
  timeoutMs: number
): Promise<readonly string[]> {
  const endpoint = configuredUrl?.trim() || DEFAULT_NEWS_API_URL;
  const url = new URL(endpoint);
  if (!configuredUrl?.trim()) {
    url.searchParams.set("api-key", "test");
    url.searchParams.set("section", newsSectionForFocus(newsFocus));
    url.searchParams.set("order-by", "newest");
    url.searchParams.set("page-size", "5");
  }
  const payload = await fetchJson(url.toString(), fetchImpl, timeoutMs);
  const response = readRecord(payload, "response");
  const results = Array.isArray(response.results) ? response.results.filter(isRecord) : [];
  const headlines = results.map((item) => readString(item.webTitle)).filter(isString).slice(0, 5);
  if (headlines.length === 0) {
    throw new Error("News response contained no headlines");
  }
  return headlines;
}

interface SettledSource<T> {
  readonly value: T | null;
  readonly status: "ok" | "error";
  readonly error: string | null;
}

async function settleSource<T>(name: string, loader: () => Promise<T>): Promise<SettledSource<T>> {
  try {
    return { value: await loader(), status: "ok", error: null };
  } catch (error) {
    const message = error instanceof Error ? error.message : "request failed";
    console.warn(`Debrief ${name} source failed: ${message}`);
    return { value: null, status: "error", error: `${name}: ${message}` };
  }
}

async function fetchJson(url: string, fetchImpl: typeof fetch, timeoutMs: number): Promise<unknown> {
  const controller = new AbortController();
  const timeout = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(url, {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
      mode: "cors",
      signal: controller.signal
    });
    if (!response.ok) {
      throw new Error(`${new URL(url).hostname} returned ${response.status}`);
    }
    return await response.json();
  } finally {
    globalThis.clearTimeout(timeout);
  }
}

function fetchFromRuntimeWindow(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  if (typeof globalThis.fetch !== "function") {
    return Promise.reject(new Error("Fetch API unavailable in this WebView"));
  }
  return globalThis.fetch(input, init);
}

function readRecord(value: unknown, key: string): Record<string, unknown> {
  if (!isRecord(value) || !isRecord(value[key])) {
    return {};
  }
  return value[key];
}

function readFirstString(value: Record<string, unknown>, keys: readonly string[]): string | null {
  for (const key of keys) {
    const candidate = readString(value[key]);
    if (candidate) {
      return candidate;
    }
  }
  return null;
}

function readString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function readNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function firstNumber(value: unknown): number | null {
  return Array.isArray(value) ? readNumber(value[0]) : null;
}

function firstString(value: unknown): string | null {
  return Array.isArray(value) ? readString(value[0]) : null;
}

function readStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map(readString).filter(isString) : [];
}

function readNumberArray(value: unknown): Array<number | null> {
  return Array.isArray(value) ? value.map(readNumber) : [];
}

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1).replace(/\.0$/, "");
}

function formatNumberUnit(value: number | null, unit: string): string {
  return value === null ? "" : `${formatNumber(value)}${unit}`;
}

function join(...parts: readonly string[]): string {
  return parts.filter(Boolean).join(" ");
}

function weatherCodeLabel(value: number | null): string {
  const labels: Record<number, string> = {
    0: "clear sky", 1: "mainly clear", 2: "partly cloudy", 3: "overcast",
    45: "fog", 48: "fog", 51: "drizzle", 53: "drizzle", 55: "drizzle",
    56: "freezing drizzle", 57: "freezing drizzle", 61: "rain", 63: "rain",
    65: "rain", 66: "freezing rain", 67: "freezing rain", 71: "snow",
    73: "snow", 75: "snow", 77: "snow grains", 80: "showers", 81: "showers",
    82: "showers", 85: "snow showers", 86: "snow showers", 95: "thunderstorm",
    96: "thunderstorm", 99: "thunderstorm"
  };
  return value === null ? "unknown" : labels[value] ?? "mixed";
}

function aqiLabel(value: number): string {
  if (value <= 20) return "Good";
  if (value <= 40) return "Fair";
  if (value <= 60) return "Moderate";
  if (value <= 80) return "Poor";
  if (value <= 100) return "Very poor";
  return "Extremely poor";
}

export function pollenLevelFromValue(value: number): DebriefPollenLevel {
  if (value <= 0) return "none";
  if (value < 10) return "low";
  if (value < 50) return "moderate";
  if (value < 100) return "high";
  return "very-high";
}

export function selectTopPollen(values: Readonly<Record<
  Exclude<DebriefPollenType, "none">,
  number | null
>>): { readonly name: string; readonly type: DebriefPollenType; readonly value: number } | null {
  const names: Record<Exclude<DebriefPollenType, "none">, string> = {
    grass: "Grass",
    birch: "Birch",
    mugwort: "Mugwort",
    ragweed: "Ragweed"
  };
  const candidates = (Object.keys(names) as Array<Exclude<DebriefPollenType, "none">>)
    .map((type) => ({ type, name: names[type], value: values[type] }))
    .filter((item): item is { type: Exclude<DebriefPollenType, "none">; name: string; value: number } =>
      item.value !== null && item.value > 0
    )
    .sort((left, right) => right.value - left.value);
  return candidates[0] ?? null;
}

function pollenLevelLabel(value: number): string {
  const level = pollenLevelFromValue(value);
  return level === "very-high"
    ? "Very high"
    : `${level[0].toUpperCase()}${level.slice(1)}`;
}

function tflSeverity(lines: readonly string[]): TflData["severity"] {
  const text = lines.join(" ").toLowerCase();
  if (["suspended", "closed", "severe delays", "service closed"].some((label) => text.includes(label))) {
    return "critical";
  }
  return lines.length > 0 ? "warning" : "normal";
}

export function tflTravelState(labels: readonly string[]): TflTravelState {
  const text = labels.join(" ").toLowerCase();
  if (/\b(?:part\s+)?suspended\b|service closed/.test(text)) {
    return "suspended";
  }
  if (/severe delays|closure|\bclosed\b/.test(text)) {
    return "major";
  }
  return labels.length > 0 ? "minor" : "good";
}

function cleanPlace(value: string | null): string | null {
  return value?.replace(/ Ward$/i, "").replace(/\s+/g, " ").trim() || null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isString(value: string | null): value is string {
  return value !== null;
}

function isNumber(value: number | null): value is number {
  return value !== null;
}
