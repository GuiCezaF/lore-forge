import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("next-intl", () => ({
  NextIntlClientProvider: ({ children }: { children: React.ReactNode }) =>
    children,
}));

vi.mock("next-intl/server", () => ({
  getLocale: vi.fn(async () => "pt-BR"),
  getMessages: vi.fn(async () => ({})),
  getTranslations: vi.fn(async () => (key: string) => key),
}));

const WEB_ROOT = path.resolve(__dirname, "..");
const GLOBALS_CSS_PATH = path.join(WEB_ROOT, "app", "globals.css");
const LAYOUT_TSX_PATH = path.join(WEB_ROOT, "app", "layout.tsx");
const APP_UI_PATH = path.join(WEB_ROOT, "app", "components", "app-ui.tsx");
const LANDING_HERO_PATH = path.join(
  WEB_ROOT,
  "app",
  "components",
  "landing-hero.tsx",
);
const PROTECTED_LAYOUT_PATH = path.join(
  WEB_ROOT,
  "app",
  "(protected)",
  "layout.tsx",
);

const CLUE_STYLE_START_MARKER = ".clue-editor-content > :first-child,";
const EXPECTED_CLUE_STYLE_SHA256 =
  "c1bf9108fbc55e9cf031338c6554df612ff1786dfc2b98a8af6aadbedd1d87d7";

const PRESSROOM_TOKENS: Record<string, string> = {
  "--void": "#0d0a09",
  "--ink": "#14100e",
  "--dossier": "#1f1915",
  "--rule": "#766758",
  "--paper": "#f0e7d5",
  "--muted": "#b5a894",
  "--blood": "#e55c4f",
  "--blood-deep": "#8f1d18",
  "--blood-hover": "#a82720",
  "--hazard": "#e5b023",
  "--hazard-deep": "#3a2a07",
};

function readNormalized(filePath: string): string {
  return readFileSync(filePath, "utf8").replace(/\r\n/g, "\n");
}

function extractBlock(source: string, headerPattern: RegExp): string {
  const match = headerPattern.exec(source);
  if (!match || match.index === undefined) {
    return "";
  }
  const openIndex = source.indexOf("{", match.index);
  if (openIndex === -1) {
    return "";
  }
  let depth = 0;
  for (let i = openIndex; i < source.length; i += 1) {
    if (source[i] === "{") depth += 1;
    if (source[i] === "}") {
      depth -= 1;
      if (depth === 0) {
        return source.slice(openIndex + 1, i);
      }
    }
  }
  return "";
}

function extractClassLiterals(source: string): string[] {
  const literals: string[] = [];
  const doubleQuoted = /"([^"\n]*)"/g;
  const singleQuoted = /'([^'\n]*)'/g;
  const templateLiterals = /`([^`]*)`/g;

  for (const regex of [doubleQuoted, singleQuoted, templateLiterals]) {
    let match: RegExpExecArray | null = regex.exec(source);
    while (match !== null) {
      literals.push(match[1]);
      match = regex.exec(source);
    }
  }
  return literals;
}

function hasTokenClass(classLiteral: string, className: string): boolean {
  const escaped = className.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`(?:^|[\\s:])${escaped}(?=$|[\\s/])`);
  return pattern.test(classLiteral);
}

describe("Tabloid pressroom design tokens", () => {
  it("declares pressroom palette tokens and theme mappings", () => {
    const css = readNormalized(GLOBALS_CSS_PATH);
    const rootBlock = extractBlock(css, /:root\s*\{/);
    const themeBlock = extractBlock(css, /@theme\s+inline\s*\{/);

    expect(rootBlock).toMatch(/color-scheme\s*:\s*dark\s*;/);

    for (const [token, hex] of Object.entries(PRESSROOM_TOKENS)) {
      const rootPattern = new RegExp(`${token}\\s*:\\s*${hex}\\s*;`, "i");
      expect(rootBlock, `missing ${token}: ${hex} in :root`).toMatch(
        rootPattern,
      );

      const themeName = token.replace(/^--/, "--color-");
      const themePattern = new RegExp(
        `${themeName}\\s*:\\s*var\\(${token}\\)\\s*;`,
      );
      expect(
        themeBlock,
        `missing ${themeName}: var(${token}) in @theme inline`,
      ).toMatch(themePattern);
    }

    expect(rootBlock).toMatch(/--background\s*:\s*var\(--void\)\s*;/);
    expect(rootBlock).toMatch(/--foreground\s*:\s*var\(--paper\)\s*;/);
    expect(themeBlock).toMatch(
      /--color-background\s*:\s*var\(--background\)\s*;/,
    );
    expect(themeBlock).toMatch(
      /--color-foreground\s*:\s*var\(--foreground\)\s*;/,
    );
  });

  it("exports dark viewport colorScheme from RootLayout", async () => {
    const layoutModule = await import("./layout");
    expect(layoutModule.viewport).toEqual(
      expect.objectContaining({ colorScheme: "dark" }),
    );
  });

  it("declares animated GIF favicon and static fallbacks in RootLayout metadata", async () => {
    const layoutModule = await import("./layout");
    const metadata = await layoutModule.generateMetadata();

    expect(metadata.icons).toEqual({
      icon: [
        { url: "/favicon.gif", type: "image/gif" },
        { url: "/favicon.ico", sizes: "any" },
      ],
      shortcut: "/favicon.gif",
      apple: "/apple-touch-icon.png",
    });

    const gifPath = path.join(WEB_ROOT, "public", "favicon.gif");
    const icoPath = path.join(WEB_ROOT, "public", "favicon.ico");
    const applePath = path.join(WEB_ROOT, "public", "apple-touch-icon.png");

    expect(existsSync(path.join(WEB_ROOT, "app", "favicon.ico"))).toBe(false);
    expect(existsSync(gifPath)).toBe(true);
    expect(existsSync(icoPath)).toBe(true);
    expect(existsSync(applePath)).toBe(true);

    const gifHeader = readFileSync(gifPath).subarray(0, 6).toString("ascii");
    expect(gifHeader).toBe("GIF89a");

    const pngSig = readFileSync(applePath).subarray(0, 4);
    expect(pngSig.equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))).toBe(true);
  });

  it("uses zero-network local font stacks", () => {
    const css = readNormalized(GLOBALS_CSS_PATH);
    const themeBlock = extractBlock(css, /@theme\s+inline\s*\{/);

    expect(themeBlock).toMatch(/--font-display\s*:[^;]+serif\s*;/i);
    expect(themeBlock).toMatch(/--font-sans\s*:[^;]+sans-serif\s*;/i);
    expect(themeBlock).toMatch(/--font-mono\s*:[^;]+monospace\s*;/i);

    const filesToInspect = [
      GLOBALS_CSS_PATH,
      LAYOUT_TSX_PATH,
      APP_UI_PATH,
      LANDING_HERO_PATH,
      PROTECTED_LAYOUT_PATH,
    ];

    for (const filePath of filesToInspect) {
      const content = readNormalized(filePath);
      expect(
        content,
        `unexpected next/font/google in ${filePath}`,
      ).not.toContain("next/font/google");
      expect(content, `unexpected Google Fonts URL in ${filePath}`).not.toMatch(
        /fonts\.googleapis\.com|fonts\.gstatic\.com|@font-face/i,
      );
    }
  });

  it("defines hazard focus-visible and forced-colors rules", () => {
    const css = readNormalized(GLOBALS_CSS_PATH);
    const baseLayerBlock = extractBlock(css, /@layer\s+base\s*\{/);

    expect(baseLayerBlock).toMatch(
      /(?:^|\n)\s*a\s*\{[^}]*text-decoration\s*:\s*none\s*;/,
    );

    expect(css).toMatch(
      /:focus-visible\s*\{[^}]*outline\s*:\s*2px\s+solid\s+var\(--hazard\)\s*;[^}]*outline-offset\s*:\s*2px\s*;/,
    );

    const forcedColorsBlock = extractBlock(
      css,
      /@media\s*\(\s*forced-colors\s*:\s*active\s*\)\s*\{/,
    );
    expect(forcedColorsBlock).toMatch(/:focus-visible/);
    expect(forcedColorsBlock).toMatch(/outline[^;]*Highlight/);
  });

  it("defines visually-hidden and reduced-motion spinner rules", () => {
    const css = readNormalized(GLOBALS_CSS_PATH);

    expect(css).toMatch(/\.visually-hidden/);
    expect(css).toMatch(/\.lf-spinner/);
    expect(css).toMatch(/@keyframes\s+lf-spin/);

    const noPreferenceBlock = extractBlock(
      css,
      /@media\s*\(\s*prefers-reduced-motion\s*:\s*no-preference\s*\)\s*\{/,
    );
    const reducedBlock = extractBlock(
      css,
      /@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)\s*\{/,
    );

    expect(noPreferenceBlock).toMatch(
      /\.lf-spinner[^}]*animation\s*:\s*lf-spin\s+1s\s+linear\s+infinite/,
    );
    expect(reducedBlock).toMatch(
      /\.lf-spinner[^}]*animation\s*:\s*lf-spin\s+6s\s+linear\s+infinite/,
    );
    expect(css).not.toMatch(/0\.01ms/);
  });

  it("preserves Clue Style CSS block byte-for-byte", () => {
    const css = readNormalized(GLOBALS_CSS_PATH);
    const startIndex = css.indexOf(CLUE_STYLE_START_MARKER);

    expect(startIndex).toBeGreaterThan(-1);

    const clueBlock = css.slice(startIndex).trim();
    const lines = clueBlock.split("\n");
    const sha256 = createHash("sha256").update(clueBlock).digest("hex");

    expect(lines).toHaveLength(51);
    expect(sha256).toBe(EXPECTED_CLUE_STYLE_SHA256);
  });

  it("excludes all five forbidden WCAG color pairings", () => {
    const css = readNormalized(GLOBALS_CSS_PATH);
    const cssRules = css.match(/\{[^{}]*\}/g) ?? [];

    for (const rule of cssRules) {
      const hasPaperColor = /color\s*:\s*var\(--paper\)/.test(rule);
      const hasBloodColor = /color\s*:\s*var\(--blood\)/.test(rule);
      const hasMutedColor = /color\s*:\s*var\(--muted\)/.test(rule);
      const hasHazardColor = /color\s*:\s*var\(--hazard\)/.test(rule);
      const hasBloodBg = /background(?:-color)?\s*:\s*var\(--blood\)/.test(
        rule,
      );
      const hasBloodDeepBg =
        /background(?:-color)?\s*:\s*var\(--blood-deep\)/.test(rule);
      const hasInkBg = /background(?:-color)?\s*:\s*var\(--ink\)/.test(rule);
      const hasBloodDeepBorder = /border[^;]*var\(--blood-deep\)/.test(rule);

      expect(hasPaperColor && hasBloodBg, "paper on blood in CSS").toBe(false);
      expect(
        hasBloodColor && hasBloodDeepBg,
        "blood on blood-deep in CSS",
      ).toBe(false);
      expect(
        hasMutedColor && hasBloodDeepBg,
        "muted on blood-deep in CSS",
      ).toBe(false);
      expect(
        hasHazardColor && hasBloodDeepBg,
        "hazard on blood-deep in CSS",
      ).toBe(false);
      expect(
        hasInkBg && hasBloodDeepBorder,
        "blood-deep border on ink in CSS",
      ).toBe(false);
    }

    const tsxFiles = [APP_UI_PATH, LANDING_HERO_PATH, PROTECTED_LAYOUT_PATH];

    for (const filePath of tsxFiles) {
      const content = readNormalized(filePath);
      const literals = extractClassLiterals(content);

      for (const literal of literals) {
        const bgBlood = hasTokenClass(literal, "bg-blood");
        const bgBloodDeep = hasTokenClass(literal, "bg-blood-deep");
        const bgInk = hasTokenClass(literal, "bg-ink");
        const textPaper = hasTokenClass(literal, "text-paper");
        const textBlood = hasTokenClass(literal, "text-blood");
        const textMuted = hasTokenClass(literal, "text-muted");
        const textHazard = hasTokenClass(literal, "text-hazard");
        const borderBloodDeep = hasTokenClass(literal, "border-blood-deep");
        const borderOther =
          hasTokenClass(literal, "border-rule") ||
          hasTokenClass(literal, "border-hazard") ||
          hasTokenClass(literal, "border-blood");

        expect(
          bgBlood && textPaper,
          `forbidden paper on blood in ${filePath}: ${literal}`,
        ).toBe(false);
        expect(
          bgBloodDeep && textBlood,
          `forbidden blood on blood-deep in ${filePath}: ${literal}`,
        ).toBe(false);
        expect(
          bgBloodDeep && textMuted,
          `forbidden muted on blood-deep in ${filePath}: ${literal}`,
        ).toBe(false);
        expect(
          bgBloodDeep && textHazard,
          `forbidden hazard on blood-deep in ${filePath}: ${literal}`,
        ).toBe(false);
        expect(
          bgInk && borderBloodDeep && !borderOther,
          `forbidden blood-deep sole border on ink in ${filePath}: ${literal}`,
        ).toBe(false);
      }
    }
  });
});
