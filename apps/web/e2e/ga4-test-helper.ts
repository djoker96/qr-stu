import type { Page } from "@playwright/test";

export type AnalyticsHit = { name: string; params: Record<string, unknown> };

export async function captureAnalytics(page: Page) {
  const hits: AnalyticsHit[] = [];
  const scriptRequests: string[] = [];
  await page.route("https://www.google-analytics.com/g/collect", async (route) => {
    const request = route.request();
    if (request.method() === "POST" && request.postData()) hits.push(request.postDataJSON());
    await route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*" } });
  });
  await page.route("https://www.googletagmanager.com/gtag/js**", async (route) => {
    scriptRequests.push(route.request().url());
    // Keep consent and event producers real. Stub the Google library and capture its output locally.
    await route.fulfill({ contentType: "application/javascript", body: `
      const dataLayer = window.dataLayer;
      function collect(command) {
        if (command[0] !== "event" || window["ga-disable-G-JW9DME4QFX"]) return;
        const context = dataLayer.filter(row => row[0] === "set").at(-1)?.[1] ?? {};
        fetch("https://www.google-analytics.com/g/collect", {
          method: "POST", keepalive: true, mode: "no-cors",
          body: JSON.stringify({ name: command[1], params: { ...context, ...command[2] } }),
        }).catch(() => {});
      }
      dataLayer.forEach(collect);
      const push = dataLayer.push.bind(dataLayer);
      dataLayer.push = command => { const result = push(command); collect(command); return result; };
    ` });
  });
  return { hits, scriptRequests };
}
