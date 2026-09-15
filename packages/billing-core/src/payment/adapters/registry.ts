import type { PaymentGateway, GatewayName } from "../gateway.ts";
import { VnPayAdapter } from "./vnpay.ts";
import { MoMoAdapter } from "./momo.ts";
import { ZaloPayAdapter } from "./zalopay.ts";
import { SePayAdapter } from "./sepay.ts";
import { PaddleAdapter } from "./paddle.ts";

// Backward-compat: adapter chưa impl throw error này.
// Legacy adapters remain registered for existing transactions; new checkout
// routes expose only SePay and Paddle.
export class NotImplementedError extends Error {
  constructor(gateway: GatewayName) {
    super(`Adapter chưa cài đặt cho gateway: ${gateway}`);
    this.name = "NotImplementedError";
  }
}

const REGISTRY: Record<GatewayName, PaymentGateway> = {
  vnpay: new VnPayAdapter(),
  momo: new MoMoAdapter(),
  zalopay: new ZaloPayAdapter(),
  sepay: new SePayAdapter(),
  paddle: new PaddleAdapter(),
};

export function getGateway(name: string): PaymentGateway {
  const gw = REGISTRY[name as GatewayName];
  if (!gw) throw new Error(`Unknown gateway: ${name}`);
  return gw;
}

export function isGatewayName(name: string): name is GatewayName {
  return name === "vnpay" || name === "momo" || name === "zalopay" || name === "sepay" || name === "paddle";
}
