/**
 * Error mapping + deps for API key module.
 */

export function apiKeyErrorStatus(e: unknown): { status: number; error: string } | null {
  if (!(e instanceof Error)) return null;
  switch (e.name) {
    case "ApiKeyNotFoundError":  return { status: 404, error: e.name };
    case "ApiKeyRevokedError":   return { status: 401, error: e.name };
    default:                     return null;
  }
}
