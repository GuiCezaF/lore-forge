import { describe, expect, it, vi } from "vitest";
import robots from "./robots";
import sitemap from "./sitemap";
import {
  alt as ogAlt,
  contentType as ogContentType,
  size as ogSize,
} from "./opengraph-image";
import { metadata as homePageMetadata } from "./page";
import { metadata as termsPageMetadata } from "./termos/page";
import { metadata as spectateMetadata } from "./spectate/[token]/page";
import { metadata as homeLayoutMetadata } from "./(protected)/home/layout";
import { metadata as campaignsLayoutMetadata } from "./(protected)/campaigns/layout";
import { metadata as campaignHubLayoutMetadata } from "./(protected)/campaigns/[campaignId]/layout";
import { metadata as campaignCluesLayoutMetadata } from "./(protected)/campaigns/[campaignId]/clues/layout";
import { metadata as playLayoutMetadata } from "./(protected)/campaigns/[campaignId]/play/layout";
import { metadata as charactersLayoutMetadata } from "./(protected)/characters/layout";
import { metadata as newCharacterLayoutMetadata } from "./(protected)/characters/new/layout";
import { metadata as newNpcMetadata } from "./(protected)/characters/npc/new/page";
import { metadata as characterDetailLayoutMetadata } from "./(protected)/characters/[characterId]/layout";
import { metadata as characterEditLayoutMetadata } from "./(protected)/characters/[characterId]/edit/layout";
import { metadata as characterClueMetadata } from "./(protected)/characters/[characterId]/clues/[clueId]/page";
import { metadata as itemsLayoutMetadata } from "./(protected)/items/layout";
import { metadata as monstersLayoutMetadata } from "./(protected)/monsters/layout";
import { metadata as npcsLibraryLayoutMetadata } from "./(protected)/mestre/npcs/layout";
import { metadata as npcEditLayoutMetadata } from "./(protected)/mestre/npcs/[templateId]/layout";
import { metadata as profileLayoutMetadata } from "./(protected)/profile/layout";

vi.mock("next-intl/server", () => ({
  getLocale: vi.fn().mockResolvedValue("pt-BR"),
  getMessages: vi.fn().mockResolvedValue({}),
  getTranslations: vi.fn().mockResolvedValue((key: string) => key),
}));

describe("SEO, crawler routes, and route metadata", () => {
  it("robots allows public routes and disallows private and spectate routes", () => {
    const config = robots();
    const rules = Array.isArray(config.rules) ? config.rules[0] : config.rules;

    expect(rules.allow).toEqual(["/", "/termos"]);
    expect(rules.disallow).toEqual(
      expect.arrayContaining([
        "/home",
        "/campaigns",
        "/characters",
        "/items",
        "/monsters",
        "/mestre",
        "/jogador",
        "/profile",
        "/spectate/",
        "/api/",
        "/auth/",
      ]),
    );
    expect(config.sitemap).toMatch(/\/sitemap\.xml$/);
  });

  it("sitemap lists only public routes", () => {
    const entries = sitemap();
    const urls = entries.map((entry) => new URL(entry.url).pathname);

    expect(urls).toEqual(["/", "/termos"]);
  });

  it("metadata configures root template, openGraph, twitter, opengraph-image, and per-route titles/descriptions", async () => {
    const { generateMetadata } = await import("./layout");
    const rootMetadata = await generateMetadata();

    expect(rootMetadata.metadataBase).toBeInstanceOf(URL);
    expect(rootMetadata.title).toEqual({
      default: "title",
      template: "%s | LoreForge",
    });
    expect(rootMetadata.openGraph).toMatchObject({
      type: "website",
      locale: "pt_BR",
      siteName: "LoreForge",
    });
    expect(rootMetadata.twitter).toMatchObject({
      card: "summary_large_image",
    });

    expect(ogSize).toEqual({ width: 1200, height: 630 });
    expect(ogContentType).toBe("image/png");
    expect(ogAlt.length).toBeGreaterThan(10);

    const routeMetadataList = [
      homePageMetadata,
      termsPageMetadata,
      spectateMetadata,
      homeLayoutMetadata,
      campaignsLayoutMetadata,
      campaignHubLayoutMetadata,
      campaignCluesLayoutMetadata,
      playLayoutMetadata,
      charactersLayoutMetadata,
      newCharacterLayoutMetadata,
      newNpcMetadata,
      characterDetailLayoutMetadata,
      characterEditLayoutMetadata,
      characterClueMetadata,
      itemsLayoutMetadata,
      monstersLayoutMetadata,
      npcsLibraryLayoutMetadata,
      npcEditLayoutMetadata,
      profileLayoutMetadata,
    ];

    for (const meta of routeMetadataList) {
      expect(meta.title).toBeTruthy();
      expect(typeof meta.description).toBe("string");
      expect((meta.description ?? "").length).toBeGreaterThan(15);
    }
  });
});
