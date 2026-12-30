import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/public-env";

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl();

  return [
    {
      url: `${siteUrl}/`,
      changeFrequency: "monthly",
      priority: 1,
    },
    {
      url: `${siteUrl}/termos`,
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];
}
