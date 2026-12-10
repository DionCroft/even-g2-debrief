import { describe, expect, it } from "vitest";
import manifest from "../app.json";
import packageJson from "../package.json";

const LEGACY_BACKEND_MARKERS = [
  "localhost:8765",
  "192.168.1.28:8765",
  "VITE_DEBRIEF_API_BASE_URL",
  "Check backend connection",
  "/health"
];

describe("standalone release", () => {
  it("contains no retired backend client markers", () => {
    const modules = import.meta.glob("../src/**/*.{ts,css}", {
      eager: true,
      import: "default",
      query: "?raw"
    }) as Record<string, string>;
    const source = Object.values(modules).join("\n");

    for (const marker of LEGACY_BACKEND_MARKERS) {
      expect(source).not.toContain(marker);
    }
  });

  it("keeps release identity and package paths synchronized", () => {
    expect(packageJson.version).toBe(manifest.version);
    expect(packageJson.dependencies["@evenrealities/even_hub_sdk"]).toBe(manifest.min_sdk_version);
    expect(packageJson.scripts.pack).toContain(`debrief-${manifest.version}.ehpk`);
    expect(packageJson.scripts["pack:check"]).toContain(`debrief-${manifest.version}.ehpk`);
    expect(packageJson.scripts.verify).toContain("release:check");
  });
});
