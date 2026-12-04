import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { path: "/", priority: 1 },
    { path: "/registro", priority: 0.6 },
    { path: "/iniciar-sesion", priority: 0.4 },
  ].map(({ path, priority }) => ({ url: new URL(path, siteUrl).href, changeFrequency: "monthly", priority }));
}
