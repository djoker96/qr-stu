export function integrationErrorStatus(e: unknown): { status: number; error: string } | null {
  if (!(e instanceof Error)) return null;
  switch (e.name) {
    case "IntegrationNotFoundError": return { status: 404, error: e.name };
    default: return null;
  }
}
