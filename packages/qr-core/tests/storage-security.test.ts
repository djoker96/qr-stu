import { afterEach, describe, expect, test } from "bun:test";
import { getStorage } from "../src/storage.ts";

const originalEnv = Object.fromEntries(
  ["NODE_ENV", "UPLOAD_DIR", "S3_ENDPOINT", "S3_BUCKET", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY"]
    .map((name) => [name, process.env[name]]),
);

afterEach(() => {
  for (const [name, value] of Object.entries(originalEnv)) setEnv(name, value);
});

describe("production file storage", () => {
  test("fail-closed khi thiếu S3/R2 credentials", () => {
    setEnv("NODE_ENV", "production");
    for (const name of ["UPLOAD_DIR", "S3_ENDPOINT", "S3_BUCKET", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY"]) {
      delete process.env[name];
    }

    expect(() => getStorage()).toThrow("S3-compatible storage required in production");
  });
});

function setEnv(name: string, value: string | undefined) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}
