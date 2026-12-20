import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://catalystdatascience.com";

  return [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 1,
    },
    {
      url: `${baseUrl}/ai-letter`,
      lastModified: new Date("2026-12-20"),
      changeFrequency: "monthly",
      priority: 0.5,
    },
  ];
}
