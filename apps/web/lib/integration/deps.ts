import type { IntegrationConnection } from "@qr/qr-core";

export function toPublicConnection(connection: IntegrationConnection): IntegrationConnection {
  return {
    ...connection,
    config: {
      ...connection.config,
      accessToken: connection.config.accessToken ? "[REDACTED]" : undefined,
      refreshToken: connection.config.refreshToken ? "[REDACTED]" : undefined,
    },
  };
}

export function integrationErrorStatus(e: unknown): { status: number; error: string } | null {
  if (!(e instanceof Error)) return null;
  switch (e.name) {
    case "IntegrationNotFoundError": return { status: 404, error: e.name };
    default: return null;
  }
}
