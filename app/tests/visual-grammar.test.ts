import { describe, expect, it } from "vitest";
import {
  formatMetricLine,
  overviewIndicator,
  renderGauge
} from "../src/brief/visual-grammar";

describe("G2 visual grammar", () => {
  it("renders fixed-width percentage and AQI gauges", () => {
    expect(renderGauge(0, 100)).toBe("[-------]");
    expect(renderGauge(50, 100)).toBe("[####---]");
    expect(renderGauge(500, 100)).toBe("[#######]");
    expect(formatMetricLine("Rain risk: 45%")).toBe("RAIN   [###----] 45%");
    expect(formatMetricLine("Rain: 16:00 65%")).toBe("RAIN   ! 16:00 65%");
    expect(formatMetricLine("Rain: Dry next 6h")).toBe("RAIN   > Dry next 6h");
    expect(formatMetricLine("AQI: Fair - European AQI 35")).toBe("AQI    [##-----] Fair 35");
    expect(formatMetricLine("Sun: set 21:14 | UV 4 mod")).toBe("SUN    set 21:14 | UV 4 mod");
  });

  it("distinguishes normal, attention, urgent, and unavailable overview rows", () => {
    expect(overviewIndicator("Weather: 18C cloudy; rain 20%")).toBe(">");
    expect(overviewIndicator("TfL: 2/20 lines affected")).toBe("!");
    expect(overviewIndicator("TfL: Severe delays")).toBe("!!");
    expect(overviewIndicator("News unavailable")).toBe("?");
  });
});
