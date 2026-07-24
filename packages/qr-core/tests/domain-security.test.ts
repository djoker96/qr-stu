import { expect, test } from "bun:test";
import { generateVerificationToken } from "../src/domain.ts";

test("production không tạo domain verification token bằng secret mặc định", () => {
  const previousNodeEnv = process.env.NODE_ENV;
  const previousSecret = process.env.DOMAIN_VERIFICATION_SECRET;
  process.env.NODE_ENV = "production";
  delete process.env.DOMAIN_VERIFICATION_SECRET;
  try {
    expect(() => generateVerificationToken("workspace-prod")).toThrow(
      "DOMAIN_VERIFICATION_SECRET",
    );
  } finally {
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
    if (previousSecret === undefined) delete process.env.DOMAIN_VERIFICATION_SECRET;
    else process.env.DOMAIN_VERIFICATION_SECRET = previousSecret;
  }
});
