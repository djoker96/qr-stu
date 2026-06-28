/**
 * Error mapping for webhook module.
 */

export function webhookErrorStatus(e: unknown): { status: number; error: string } | null {
  if (!(e instanceof Error)) return null;
  switch (e.name) {
    case "WebhookNotFoundError":      return { status: 404, error: e.name };
    case "WebhookInvalidEventError":  return { status: 400, error: e.name };
    default:                          return null;
  }
}
