import { afterEach, describe, expect, it } from "bun:test";
import { ResendEmailSender } from "../src/email";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe("ResendEmailSender", () => {
  it("sends a verification link through the Resend API", async () => {
    let request: Request | undefined;
    globalThis.fetch = Object.assign(
      async (input: string | URL | Request, init?: RequestInit) => {
        request = new Request(String(input), init);
        return new Response(null, { status: 200 });
      },
      { preconnect: originalFetch.preconnect },
    ) as typeof fetch;

    await new ResendEmailSender("re_test", "QR-Stu <no-reply@example.com>", "https://app.example.com").sendVerification("user@example.com", "token/1");

    expect(request?.url).toBe("https://api.resend.com/emails");
    expect(request?.headers.get("authorization")).toBe("Bearer re_test");
    const body = await request?.json();
    expect(body).toMatchObject({
      to: ["user@example.com"],
      from: "QR-Stu <no-reply@example.com>",
    });
    expect((body as { subject: string }).subject).toBe("Xác minh email QR STUDIO");
    expect((body as { text: string }).text).toContain("token%2F1");
  });
});
