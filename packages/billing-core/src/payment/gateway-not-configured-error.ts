import type { GatewayName } from "./gateway.ts";

export class GatewayNotConfiguredError extends Error {
  constructor(name: GatewayName) {
    super(`Gateway ${name} chưa cấu hình — thiếu env vars`);
    this.name = "GatewayNotConfiguredError";
  }
}
