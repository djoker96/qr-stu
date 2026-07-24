import { afterEach, describe, expect, test } from "bun:test";
import { getRateStore, resetRateStoreForTests } from "./deps.ts";

const originalNodeEnv = process.env.NODE_ENV;
const originalRedisUrl = process.env.REDIS_URL;

afterEach(() => {
  setEnv("NODE_ENV", originalNodeEnv);
  setEnv("REDIS_URL", originalRedisUrl);
  resetRateStoreForTests();
});

describe("getRateStore", () => {
  test("production fail-closed khi thiếu REDIS_URL", () => {
    setEnv("NODE_ENV", "production");
    delete process.env.REDIS_URL;
    resetRateStoreForTests();

    expect(() => getRateStore()).toThrow("REDIS_URL required in production");
  });
});

function setEnv(name: string, value: string | undefined) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}
