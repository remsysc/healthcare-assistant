import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { BRAND } from "@/core/brand";

const ROOT = process.cwd();

function parseThemeTokens(css: string): Record<string, string> {
  const tokens: Record<string, string> = {};
  for (const match of css.matchAll(/(--color-[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/g)) {
    const key = match[1];
    const value = match[2];
    if (key && value) {
      tokens[key] = value.toLowerCase();
    }
  }
  return tokens;
}

function linearChannel(hexByte: string): number {
  const c = parseInt(hexByte, 16) / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance(hex: string): number {
  const r = linearChannel(hex.slice(1, 3));
  const g = linearChannel(hex.slice(3, 5));
  const b = linearChannel(hex.slice(5, 7));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(hexA: string, hexB: string): number {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

describe("Design tokens and brand integrity", () => {
  const css = readFileSync(path.join(ROOT, "src/app/globals.css"), "utf8");
  const tokens = parseThemeTokens(css);

  it("keeps primary brand tokens distinct from clinical error tokens", () => {
    const primaryKeys = Object.keys(tokens).filter(
      (key) => key.startsWith("--color-primary") && !key.startsWith("--color-on-")
    );
    const errorKeys = Object.keys(tokens).filter(
      (key) => key.startsWith("--color-error") || key === "--color-on-error-container"
    );

    for (const pKey of primaryKeys) {
      for (const eKey of errorKeys) {
        expect(
          tokens[pKey],
          `${pKey} must not reuse clinical error color ${eKey}`
        ).not.toBe(tokens[eKey]);
      }
    }
  });

  it("meets WCAG AA (4.5:1) contrast for every semantic foreground/background pair", () => {
    const pairs: Array<[string, string]> = [
      ["--color-primary", "--color-surface-container-lowest"],
      ["--color-primary-container", "--color-surface-container-lowest"],
      ["--color-on-primary-fixed", "--color-primary-fixed"],
      ["--color-secondary", "--color-surface"],
      ["--color-on-secondary-fixed", "--color-secondary-fixed"],
      ["--color-tertiary", "--color-surface-container-lowest"],
      ["--color-on-tertiary-fixed", "--color-tertiary-fixed"],
      ["--color-error", "--color-surface"],
      ["--color-on-error-container", "--color-error-container"],
      ["--color-on-surface", "--color-surface"],
      ["--color-on-surface-variant", "--color-surface-container-low"],
      ["--color-outline", "--color-surface-container-lowest"],
    ];

    for (const [fg, bg] of pairs) {
      const fgHex = tokens[fg];
      const bgHex = tokens[bg];
      expect(fgHex, `Missing token ${fg}`).toBeDefined();
      expect(bgHex, `Missing token ${bg}`).toBeDefined();
      if (!fgHex || !bgHex) continue;
      expect(
        contrastRatio(fgHex, bgHex),
        `${fg} (${fgHex}) on ${bg} (${bgHex}) must meet WCAG AA 4.5:1`
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("syncs public/manifest.webmanifest with BRAND and --color-primary", () => {
    const manifest = JSON.parse(
      readFileSync(path.join(ROOT, "public/manifest.webmanifest"), "utf8")
    ) as { name: string; short_name: string; theme_color: string };

    expect(manifest.name).toBe(BRAND.fullTitle);
    expect(manifest.short_name).toBe(BRAND.shortName);
    expect(manifest.theme_color.toLowerCase()).toBe(tokens["--color-primary"]);
  });

  it("bundles every local /images/* asset referenced by layout and landing page", () => {
    const layoutSrc = readFileSync(path.join(ROOT, "src/app/layout.tsx"), "utf8");
    const pageSrc = readFileSync(path.join(ROOT, "src/app/page.tsx"), "utf8");
    const referenced = new Set<string>([BRAND.sealPath]);

    for (const src of [layoutSrc, pageSrc]) {
      for (const match of src.matchAll(/["'](\/images\/[^"']+)["']/g)) {
        const assetPath = match[1];
        if (assetPath) {
          referenced.add(assetPath);
        }
      }
    }

    for (const rel of referenced) {
      expect(
        existsSync(path.join(ROOT, "public", rel)),
        `Missing local public asset: public${rel}`
      ).toBe(true);
    }
  });
});
