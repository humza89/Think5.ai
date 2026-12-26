import type { MetadataRoute } from "next";

const BASE_URL = "https://www.think5.ai";

// Public marketing pages only; never list authenticated app routes.
const PUBLIC_PATHS = [
  "/",
  "/product",
  "/recruitment",
  "/ai-training",
  "/about",
  "/contact",
  "/research",
  "/auth/signup",
];

export default function sitemap(): MetadataRoute.Sitemap {
  return PUBLIC_PATHS.map((path) => ({
    url: path === "/" ? `${BASE_URL}/` : `${BASE_URL}${path}`,
  }));
}
