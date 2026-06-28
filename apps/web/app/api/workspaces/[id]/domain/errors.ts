/**
 * Error mapping for domain API routes.
 */

export function domainErrorStatus(e: unknown): { status: number; error: string } | null {
  if (!(e instanceof Error)) return null;
  switch (e.name) {
    case "DomainFeatureNotAvailableError": return { status: 402, error: e.name };
    case "DomainVerificationError":        return { status: 400, error: e.message };
    case "DomainNotConfiguredError":       return { status: 404, error: e.name };
    default:                               return null;
  }
}
