import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/public-env";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/termos"],
        disallow: [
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
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
