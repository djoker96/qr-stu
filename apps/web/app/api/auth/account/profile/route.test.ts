import { beforeEach, describe, expect, mock, test } from "bun:test";

const mockGetCurrentUser = mock(() => Promise.resolve({ id: "user-1" }));
const mockUpdateProfile = mock(() => Promise.resolve());

mock.module("@/lib/auth-guard.ts", () => ({ getCurrentUser: mockGetCurrentUser }));
mock.module("@qr/db", () => ({ getDb: mock(() => ({})) }));
mock.module("@qr/auth", () => ({ updateProfile: mockUpdateProfile }));

const { PATCH } = await import("./route.ts");

function request(body: unknown) {
  return new Request("https://app.example/api/auth/account/profile", {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("PATCH /api/auth/account/profile", () => {
  beforeEach(() => mockUpdateProfile.mockReset());

  test("rejects an unsupported timezone before updating the profile", async () => {
    const response = await PATCH(request({ timezone: "Mars/Olympus" }));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalid_timezone" });
    expect(mockUpdateProfile).not.toHaveBeenCalled();
  });

  test("updates a supported timezone", async () => {
    const response = await PATCH(request({ timezone: "America/New_York" }));

    expect(response.status).toBe(200);
    expect(mockUpdateProfile).toHaveBeenCalledWith({}, "user-1", { timezone: "America/New_York" });
  });

  test("normalizes and saves a supported billing country", async () => {
    const response = await PATCH(request({ country: "vn" }));

    expect(response.status).toBe(200);
    expect(mockUpdateProfile).toHaveBeenCalledWith({}, "user-1", { country: "VN" });
  });

  test("rejects an unsupported billing country", async () => {
    const response = await PATCH(request({ country: "ZZ" }));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalid_country" });
    expect(mockUpdateProfile).not.toHaveBeenCalled();
  });
});
