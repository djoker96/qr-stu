import { expect, test } from "bun:test";
import { randomBytes } from "node:crypto";
import { unlockCredential, lockCredential, checkConnection, editArtImage } from "./provider";
import { PROVIDERS } from "./models";

test("the encrypted credential is bound to its provider, with no plaintext in the record", () => {
  const previous = process.env.QR_ART_MASTER_KEY;
  process.env.QR_ART_MASTER_KEY = randomBytes(32).toString("hex");
  try {
    const key = "test-secret-value";
    const record = lockCredential("openai", key);
    expect(record).not.toContain(key);
    expect(unlockCredential("openai", record)).toBe(key);
    expect(() => unlockCredential("grok", record)).toThrow();
    delete process.env.QR_ART_MASTER_KEY;
    expect(() => unlockCredential("openai", record)).toThrow();
  } finally {
    if (previous) process.env.QR_ART_MASTER_KEY = previous;
    else delete process.env.QR_ART_MASTER_KEY;
  }
});

test("each model checks credentials without generating, then edits the source once", async () => {
  const encoded = Buffer.from("edited").toString("base64");
  for (const id of PROVIDERS) {
    const requests: Request[] = [];
    const fetcher = async (request: Request) => {
      requests.push(request);
      if (request.method === "GET") {
        const model = new URL(request.url).pathname.split("/").pop();
        return Response.json({ name: `models/${model}`, object: "model", base_resp: { status_code: 0 } });
      }
      return Response.json(id === "google"
        ? { steps: [{ type: "model_output", content: [{ type: "image", data: encoded }] }] }
        : { data: [{ b64_json: encoded }] });
    };
    await checkConnection(id, "test", fetcher);
    const image = await editArtImage(id, "test", "anime", Buffer.from("pixels"), fetcher);
    expect(image.toString()).toBe("edited");
    expect(requests.map((r) => r.method)).toEqual(["GET", "POST"]);
    const request = requests[1]!;
    expect(request.redirect).toEqual("error");
    if (id === "openai") {
      const form = await request.formData();
      expect((form.get("image[]") as File).size).toBe(6);
    } else {
      const body = await request.json();
      expect(JSON.stringify(body)).toContain(Buffer.from("pixels").toString("base64"));
      if (id === "google") expect(body.store).toBe(false);
      if (id === "grok") expect(body.image.url).toStartWith("data:image/png;");
      if (id === "minimax") expect(body.images[0].image_url).toStartWith("data:image/png;");
    }
  }
});

test("a valid key connects even when the provider answers with another name for the model", async () => {
  // The answer documented by xAI for a lookup of grok-imagine-image-2.0.
  const documented = async () => Response.json({ id: "grok-imagine-image", object: "model", owned_by: "xai", aliases: [] });
  await checkConnection("grok", "test", documented);
  await expect(checkConnection("grok", "test", async () => Response.json({}))).rejects.toThrow("connection_failed");
  const denied = async () => Response.json({ object: "model" }, { status: 401 });
  await expect(checkConnection("grok", "test", denied)).rejects.toThrow("connection_failed");
});

test("rejects provider errors and remote URLs without logging or fetching them", async () => {
  const failure = async () => Response.json({ base_resp: { status_code: 1004 } });
  await expect(checkConnection("minimax", "test", failure)).rejects.toThrow();
  const remote = async () => Response.json({ data: [{ url: "https://example.org/out.png" }] });
  await expect(editArtImage("openai", "test", "3d", Buffer.from("input"), remote)).rejects.toThrow();
});
