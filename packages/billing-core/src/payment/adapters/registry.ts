import type { PaymentGateway, GatewayName } from "../gateway.ts";
import { VnPayAdapter } from "./vnpay.ts";
import { MoMoAdapter } from "./momo.ts";
import { ZaloPayAdapter } from "./zalopay.ts";

// Backward-compat: adapter chưa impl throw error này.
// Hiện tại 3 adapter đã impl thật, class này giữ để webhook route không break.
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
};

export function getGateway(name: string): PaymentGateway {
  const gw = REGISTRY[name as GatewayName];
  if (!gw) throw new Error(`Unknown gateway: ${name}`);
  return gw;
}

export function isGatewayName(name: string): name is GatewayName {
  return name === "vnpay" || name === "momo" || name === "zalopay";
}
