/**
 * Error mapping for SSO module.
 */

export function ssoErrorStatus(e: unknown): { status: number; error: string } | null {
  if (!(e instanceof Error)) return null;
  switch (e.name) {
    case "SsoProviderNotFoundError":  return { status: 404, error: e.name };
    case "SsoIssuerImmutableError":   return { status: 409, error: e.name };
    case "SsoEnrollmentRequiredError": return { status: 403, error: e.name };
    case "SsoConfigError":            return { status: 400, error: e.name };
    default:                          return null;
  }
}
