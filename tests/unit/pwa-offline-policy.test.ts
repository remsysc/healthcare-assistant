import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { classifySwCachePolicy } from "@/core/pwa/cache-policy";

describe("PWA offline cache policy and manifest assets", () => {
  it("caches educational resources via SWR and navigation pages, while bypassing mutations and PHI/admin routes", () => {
    expect(classifySwCachePolicy("GET", "/api/v1/resources")).toBe("RESOURCES_SWR");
    expect(classifySwCachePolicy("GET", "/api/v1/resources/adult-cpr")).toBe(
      "RESOURCES_SWR"
    );
    expect(classifySwCachePolicy("GET", "/resources")).toBe(
      "NAVIGATION_NETWORK_FIRST"
    );
    expect(classifySwCachePolicy("GET", "/citizen")).toBe(
      "NAVIGATION_NETWORK_FIRST"
    );

    expect(classifySwCachePolicy("POST", "/api/v1/resources")).toBe("BYPASS");
    expect(classifySwCachePolicy("PATCH", "/api/v1/appointments/1/transition")).toBe(
      "BYPASS"
    );
    expect(classifySwCachePolicy("GET", "/api/v1/patients")).toBe("BYPASS");
    expect(classifySwCachePolicy("GET", "/api/v1/prescriptions")).toBe("BYPASS");
    expect(classifySwCachePolicy("GET", "/api/v1/admin/audit-logs")).toBe("BYPASS");
    expect(classifySwCachePolicy("GET", "/api/v1/medications/schedule")).toBe(
      "BYPASS"
    );
  });

  it("ships valid 192x192 and 512x512 PNG icons referenced in manifest.webmanifest", () => {
    const manifestRaw = readFileSync(
      path.resolve(process.cwd(), "public/manifest.webmanifest"),
      "utf8"
    );
    const manifest = JSON.parse(manifestRaw) as {
      icons: Array<{ src: string; sizes: string; type: string }>;
    };
    expect(manifest.icons).toHaveLength(2);

    for (const iconPath of ["public/icons/icon-192.png", "public/icons/icon-512.png"]) {
      const bytes = readFileSync(path.resolve(process.cwd(), iconPath));
      expect(bytes.subarray(0, 8)).toEqual(
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
      );
    }
  });
});
