import type { MetadataRoute } from "next";
import { marketingUrl } from "@/lib/seo.ts";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/" }],
    sitemap: marketingUrl("/sitemap.xml"),
  };
}
