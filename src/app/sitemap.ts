import type { MetadataRoute } from "next";

const SITE_URL = "https://hr-portal.local";

const PUBLIC_ROUTES = ["/", "/apply", "/admin"] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  return PUBLIC_ROUTES.map((route) => ({
    url: `${SITE_URL}${route}`,
  }));
}
