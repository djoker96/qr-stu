export const PROVIDERS = ["google", "openai", "minimax", "grok"] as const;
export type Provider = typeof PROVIDERS[number];
export const MODELS = {
  google: { name: "Google Nano Banana", model: "gemini-nano-banana-3" },
  openai: { name: "GPT Image", model: "gpt-image-2.6-flare" },
  minimax: { name: "MiniMax", model: "MiniMax-H3-Image" },
  grok: { name: "Grok", model: "grok-imagine-image-2.0" },
} as const;

export type ArtAvailability = {
  providers: Provider[];
  quota: { remaining: number; limit: number; period: string } | null;
};

export type ArtAdminConfig = {
  ready: boolean;
  defaultProvider: string | null;
  enterpriseLimit: number;
  providers: Array<{
    id: Provider;
    enabled: boolean;
    connected: boolean;
    dailyLimit: number;
    success: number;
    failed: number;
    pending: number;
  }>;
};
