import { expect, test } from "bun:test";
import { artAllowance } from "./limits";

test("Free and a Pro trial share three lifetime generations; paid tiers reset at UTC month boundaries", () => {
  const now = new Date("2026-12-31T17:30:00Z");
  const free = { limit: 3, period: "lifetime" };
  expect(artAllowance({ tier: "free", trial: "eligible" }, now)).toEqual(free);
  expect(artAllowance({ tier: "pro", trial: "active" }, now)).toEqual(free);
  expect(artAllowance({ tier: "free", trial: "expired" }, now)).toEqual(free);
  expect(artAllowance({ tier: "pro", trial: null }, now)).toEqual({ period: "2026-12", limit: 20 });
  expect(artAllowance({ tier: "premium", trial: null }, now)).toEqual({ period: "2026-12", limit: 50 });
  expect(artAllowance({ tier: "enterprise", trial: null }, new Date("2027-01-01Z"), 95)).toEqual({ period: "2027-01", limit: 95 });
});
