/**
 * TDD: Test wizard folder creation logic.
 *
 * Ensures the folder creation API response is correctly parsed.
 * API trả về { folder: { id: "...", name: "..." } }
 * Code cần đọc data.folder.id chứ không phải data.id
 */
import { describe, expect, test } from "bun:test";

// Simulates the folder creation API call + state update
interface ApiResponse {
  folder?: { id: string; name: string };
  id?: string;
}

function parseFolderResponse(data: ApiResponse): { id: string; name: string } | null {
  // API trả về { folder: { id, name } }, cần fallback cho cả nested và flat
  const folder = data.folder || data;
  if (!folder.id) return null;
  return { id: folder.id, name: (folder as any).name ?? "" };
}

describe("wizard folder creation", () => {
  test("parses API response with nested folder object", () => {
    const apiResponse: ApiResponse = {
      folder: { id: "abc-123", name: "Test Folder" },
    };

    const result = parseFolderResponse(apiResponse);

    expect(result).not.toBeNull();
    expect(result!.id).toBe("abc-123");
    expect(result!.name).toBe("Test Folder");
  });

  test("parses flat response (backward compat)", () => {
    const apiResponse: ApiResponse = { id: "xyz-789" };

    const result = parseFolderResponse(apiResponse);

    expect(result).not.toBeNull();
    expect(result!.id).toBe("xyz-789");
  });

  test("handles empty response", () => {
    expect(parseFolderResponse({})).toBeNull();
  });
});
