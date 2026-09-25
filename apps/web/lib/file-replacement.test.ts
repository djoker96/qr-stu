import { describe, expect, test } from "bun:test";
import { Readable } from "node:stream";
import type { FileStorage } from "@qr/qr-core";
import { checkPdfReplacement, replaceStoredFile } from "./file-replacement";

function fakeStorage(events: string[]): FileStorage {
  return {
    async upload(_workspaceId, buffer, originalName, mimeType) {
      events.push("upload:new-key");
      return { storageKey: "new-key", originalName, mimeType, sizeBytes: buffer.length };
    },
    async delete(key) { events.push(`delete:${key}`); },
    async getStream() { return Readable.from([]); },
    async getUrl() { return ""; },
    async stat() { return null; },
  };
}

describe("file replacement", () => {
  test("persists the new storage key before deleting the old object", async () => {
    const events: string[] = [];
    const result = await replaceStoredFile({
      storage: fakeStorage(events), workspaceId: "workspace", oldStorageKey: "old-key",
      buffer: Buffer.from("%PDF-1.4"), originalName: "new.pdf", mimeType: "application/pdf",
      persist: async () => { events.push("persist:new-key"); return "updated"; },
    });
    expect(result).toBe("updated");
    expect(events).toEqual(["upload:new-key", "persist:new-key", "delete:old-key"]);
  });

  test("removes the new object and leaves the old one when persistence fails", async () => {
    const events: string[] = [];
    await expect(replaceStoredFile({
      storage: fakeStorage(events), workspaceId: "workspace", oldStorageKey: "old-key",
      buffer: Buffer.from("%PDF-1.4"), originalName: "new.pdf", mimeType: "application/pdf",
      persist: async () => { events.push("persist:new-key"); throw new Error("db failed"); },
    })).rejects.toThrow("db failed");
    expect(events).toEqual(["upload:new-key", "persist:new-key", "delete:new-key"]);
  });

  test("accepts only a PDF claim with a PDF signature", () => {
    expect(checkPdfReplacement(Buffer.from("%PDF-1.7\n"), "guide.pdf", "application/pdf")).toBeNull();
    expect(checkPdfReplacement(Buffer.from("not pdf"), "guide.pdf", "application/pdf")).toBe("file không phải PDF hợp lệ");
    expect(checkPdfReplacement(Buffer.from("%PDF-1.7"), "guide.txt", "text/plain")).toBe("chỉ chấp nhận tệp PDF");
  });
});
