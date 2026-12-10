import { Debrief } from "../src/api/types";

export const LIVE_TEST_DEBRIEF: Debrief = {
  generatedAt: "2026-07-09T21:00:00+01:00",
  locationLabel: "Edmonton Green, London",
  locationSource: "live",
  title: "Edmonton Green, London Brief",
  status: "ok",
  stale: false,
  summary: [
    "Weather: 21C cloudy",
    "TfL: 1/20 lines affected",
    "Air: Fair - European AQI 35",
    "News: 5 current headline(s)"
  ],
  cards: [
    {
      id: "overview",
      title: "Overview",
      severity: "normal",
      lines: ["21C cloudy", "Rain risk 30%", "TfL: 1 issues", "AQI: Fair"]
    },
    {
      id: "weather",
      title: "Weather",
      severity: "normal",
      lines: ["Now: 21C cloudy", "Feels: 20C", "Range: 17C to 23C", "Rain risk: 30%", "Wind: 12 km/h"]
    },
    {
      id: "travel",
      title: "Travel",
      severity: "warning",
      lines: [
        "TfL: 8/20 affected",
        "Jubilee: Severe Delays",
        "Piccadilly: Part Suspended",
        "Windrush: Part Suspended",
        "Metropolitan: Minor Delays",
        "Central: Minor Delays",
        "District: Minor Delays",
        "Elizabeth line: Minor Delays",
        "London Tram: Minor Delays"
      ]
    },
    {
      id: "environment",
      title: "Environment",
      severity: "normal",
      lines: ["AQI: Fair - European AQI 35", "PM2.5: 7 ug/m3", "PM10: 12 ug/m3", "Pollen: Low"]
    },
    {
      id: "news",
      title: "News",
      severity: "normal",
      lines: [
        "1. Current headline one has enough detail to wrap onto another useful row",
        "2. Current headline two also keeps more of its original wording",
        "3. Current headline three",
        "4. Current headline four",
        "5. Current headline five"
      ]
    }
  ],
  sourceStatus: {
    weather: "ok",
    tfl: "ok",
    air_quality: "ok",
    news: "ok"
  },
  visualContext: {
    timezone: "Europe/London",
    latitude: 51.615,
    hemisphere: "northern",
    season: "summer",
    timePeriod: "night",
    isDay: false,
    weather: "cloud",
    windLevel: "calm",
    rainLevel: "none",
    pollenType: "grass",
    pollenLevel: "low",
    travelState: "minor"
  }
};
