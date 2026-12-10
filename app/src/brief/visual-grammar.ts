export function formatMetricLine(value: string): string {
  const match = value.match(/^([^:]+):\s*(.*)$/);
  if (!match) {
    return value;
  }

  const key = match[1].trim().toLowerCase();
  const detail = match[2].trim();
  if (key === "rain risk") {
    const percentage = readNumber(detail);
    return percentage === null
      ? `RAIN   ${detail}`
      : `RAIN   ${renderGauge(percentage, 100)} ${formatNumber(percentage)}%`;
  }
  if (key === "rain") {
    return `RAIN   ${detail.toLowerCase().startsWith("dry") ? ">" : "!"} ${detail}`;
  }
  if (key === "aqi") {
    const score = readAqi(detail);
    const quality = detail.split(" - ", 1)[0].trim();
    return score === null
      ? `AQI    ${detail}`
      : `AQI    ${renderGauge(score, 120)} ${quality} ${formatNumber(score)}`;
  }

  const aliases: Record<string, string> = {
    "now": "NOW",
    "feels": "FEELS",
    "range": "RANGE",
    "next": "NEXT",
    "precip now": "PRECIP",
    "sun": "SUN",
    "wind": "WIND",
    "pm2.5": "PM2.5",
    "pm10": "PM10",
    "pollen": "POLLEN",
    "top": "TOP"
  };
  const label = aliases[key] ?? match[1].trim().toUpperCase();
  return `${label.padEnd(6)} ${detail}`;
}

export function renderGauge(value: number, maximum: number, width = 7): string {
  const safeWidth = Math.max(1, Math.floor(width));
  const normalized = maximum > 0 ? Math.min(Math.max(value / maximum, 0), 1) : 0;
  const filled = Math.round(normalized * safeWidth);
  return `[${"#".repeat(filled)}${"-".repeat(safeWidth - filled)}]`;
}

export function overviewIndicator(value: string): ">" | "!" | "!!" | "?" {
  const normalized = value.toLowerCase();
  if (normalized.includes("unavailable") || normalized.includes("no data")) {
    return "?";
  }
  if (["severe", "suspended", "closed", "very poor", "extremely poor"].some((term) => normalized.includes(term))) {
    return "!!";
  }

  const affected = normalized.match(/(\d+)\s*\/\s*\d+\s+(?:lines\s+)?affected/);
  const rain = normalized.match(/rain(?:\s+risk)?\s+(\d+(?:\.\d+)?)%/);
  if ((affected && Number(affected[1]) > 0) || (rain && Number(rain[1]) >= 50) || normalized.includes("poor")) {
    return "!";
  }
  return ">";
}

function readAqi(value: string): number | null {
  const match = value.match(/European AQI\s+(\d+(?:\.\d+)?)/i);
  return match ? Number(match[1]) : null;
}

function readNumber(value: string): number | null {
  const match = value.match(/-?\d+(?:\.\d+)?/);
  return match ? Number(match[0]) : null;
}

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1).replace(/\.0$/, "");
}
