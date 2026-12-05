import { listPublicGuides } from "@/lib/public-guides.ts";

export function GET(request: Request) {
  const locale = new URL(request.url).searchParams.get("locale") ?? "en";
  if (locale !== "en" && locale !== "vi") {
    return Response.json({ error: "locale must be en or vi" }, { status: 400 });
  }
  return Response.json(listPublicGuides(locale));
}
