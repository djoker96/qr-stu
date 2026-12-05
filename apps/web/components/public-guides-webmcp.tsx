"use client";

import { useEffect } from "react";
import { API_GUIDES_PATH, GUIDE_TOOL } from "@/lib/discovery-paths.ts";

interface ModelContext {
  registerTool(tool: typeof GUIDE_TOOL & {
    inputSchema: object;
    annotations: { readOnlyHint: boolean };
    execute(input: { locale?: string }): Promise<unknown>;
  }, options: { signal: AbortSignal }): Promise<void> | void;
}

export function PublicGuidesWebMcp() {
  useEffect(() => {
    const context = (document as Document & { modelContext?: ModelContext }).modelContext
      ?? (navigator as Navigator & { modelContext?: ModelContext }).modelContext;
    if (!context) return;

    const controller = new AbortController();
    void (async () => {
      await context.registerTool({
        ...GUIDE_TOOL,
        inputSchema: { type: "object", properties: { locale: { type: "string", enum: ["en", "vi"], default: "en" } } },
        annotations: { readOnlyHint: true },
        async execute({ locale = "en" }) {
          const query = new URLSearchParams({ locale });
          const result = await fetch(`${API_GUIDES_PATH}?${query}`, { signal: controller.signal, credentials: "omit" });
          if (!result.ok) throw new Error(`Could not list public guides (${result.status})`);
          return { content: [{ type: "text", text: await result.text() }] };
        },
      }, { signal: controller.signal });
    })().catch((error: unknown) => {
      if (!controller.signal.aborted) console.warn("WebMCP guide registration failed", error);
    });

    return () => controller.abort();
  }, []);

  return null;
}
