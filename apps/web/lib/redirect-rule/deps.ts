/**
 * Error mapping for redirect rule module.
 */

export function ruleErrorStatus(e: unknown): { status: number; error: string } | null {
  if (!(e instanceof Error)) return null;
  switch (e.name) {
    case "ContentValidationError": return { status: 400, error: e.name };
    case "RuleNotFoundError":  return { status: 404, error: e.name };
    default:                   return null;
  }
}
