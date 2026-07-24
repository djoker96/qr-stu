import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function proxy(request: NextRequest) {
  const unsafeMethod = !["GET", "HEAD", "OPTIONS"].includes(request.method);
  if (request.nextUrl.pathname.startsWith("/api/") && unsafeMethod) {
    const origin = request.headers.get("origin");
    const fetchSite = request.headers.get("sec-fetch-site");
    const allowedOrigins = new Set([request.nextUrl.origin]);
    for (const configured of [process.env.PUBLIC_APP_URL, process.env.NEXT_PUBLIC_APP_URL]) {
      if (!configured) continue;
      try {
        allowedOrigins.add(new URL(configured).origin);
      } catch {}
    }

    if (fetchSite === "cross-site" || (origin !== null && !allowedOrigins.has(origin))) {
      return NextResponse.json({ error: "forbidden_origin" }, { status: 403 });
    }
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", request.nextUrl.pathname);
  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
