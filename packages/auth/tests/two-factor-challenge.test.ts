import { expect, test } from "bun:test";
import { createTwoFactorChallenge, verifyTwoFactorChallenge } from "../src/two-factor-challenge";

test("two-factor challenges retain their login scope", () => {
  const now = new Date("2026-09-24T10:00:00Z");
  const secret = "test-challenge-secret";
  const app = verifyTwoFactorChallenge(createTwoFactorChallenge("user", secret, now), secret, now);
  const manager = verifyTwoFactorChallenge(createTwoFactorChallenge("user", secret, now, "password", "manager"), secret, now);
  expect(app?.scope).toBe("app");
  expect(manager?.scope).toBe("manager");
});
