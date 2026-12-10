import { describe, expect, it } from "vitest";
import manifest from "../app.json";

describe("Even Hub manifest", () => {
  it("uses the Debrief package identity", () => {
    expect(manifest.package_id).toBe("com.dionmiroy.debrief");
    expect(manifest.name).toBe("Debrief");
    expect(manifest.version).toBe("0.4.0");
    expect(manifest.min_sdk_version).toBe("0.0.16");
    expect(manifest.entrypoint).toBe("index.html");
  });

  it("uses object-style permissions and requests only network plus location", () => {
    expect(manifest.permissions).toHaveLength(2);
    expect(typeof manifest.permissions[0]).toBe("object");

    const permissionNames = manifest.permissions.map((permission) => permission.name);
    expect(permissionNames).toEqual(["network", "location"]);
    expect(permissionNames).not.toContain("g2-microphone");
    expect(permissionNames).not.toContain("phone-microphone");
    expect(permissionNames).not.toContain("camera");
    expect(permissionNames).not.toContain("album");
  });

  it("uses only the approved HTTPS public origins", () => {
    const network = manifest.permissions.find((permission) => permission.name === "network");
    expect(network?.whitelist).toEqual([
      "https://api.open-meteo.com",
      "https://air-quality-api.open-meteo.com",
      "https://api.tfl.gov.uk",
      "https://content.guardianapis.com",
      "https://api.postcodes.io"
    ]);
    for (const entry of network?.whitelist ?? []) {
      const url = new URL(entry);
      expect(url.protocol).toBe("https:");
      expect(url.origin).toBe(entry);
      expect(entry).not.toContain("*");
      expect(entry).not.toMatch(/localhost|192\.168\.|127\.0\.0\.1/);
    }
  });
});
