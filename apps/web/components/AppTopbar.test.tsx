import { describe, expect, mock, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

mock.module("next/navigation", () => ({
  useRouter: () => ({ push() {} }),
  usePathname: () => "/settings",
}));

const { default: AppTopbar } = await import("./AppTopbar.tsx");
const { searchHref, toSuggestions, nextActive } = await import("./TopbarSearch.tsx");

function searchInput(props: { defaultWorkspaceId?: string }) {
  const html = renderToStaticMarkup(
    createElement(AppTopbar, { userInitial: "D", createHref: "/workspaces", ...props }),
  );
  return html.match(/<input[^>]*name="search"[^>]*\/>/)?.[0] ?? "";
}

describe("AppTopbar search", () => {
  test("render input tìm kiếm thật, không phải text tĩnh", () => {
    expect(searchInput({ defaultWorkspaceId: "ws-1" })).toContain('type="search"');
    expect(searchInput({ defaultWorkspaceId: "ws-1" })).not.toContain("disabled=");
  });

  test("vô hiệu input khi người dùng chưa có workspace nào", () => {
    expect(searchInput({})).toContain("disabled=");
  });

  test("searchHref encode query vào param search của trang QR", () => {
    expect(searchHref("ws-1", "quán cà phê & trà")).toBe(
      "/workspaces/ws-1/qr?search=qu%C3%A1n%20c%C3%A0%20ph%C3%AA%20%26%20tr%C3%A0",
    );
  });
});

describe("toSuggestions", () => {
  const data = {
    qr: [{ id: "q1", name: "QR menu", type: "dynamic" }],
    campaigns: [{ id: "c1", name: "Tet 2026", status: "active" }],
    links: [{ id: "q2", name: "QR poster", slug: "abc123", url: "https://shop.vn/sale" }],
  };

  test("gộp 3 nhóm theo thứ tự QR → chiến dịch → link, href trỏ đúng trang", () => {
    const items = toSuggestions("ws-1", data);
    expect(items.map((i) => i.kind)).toEqual(["qr", "campaign", "link"]);
    expect(items[0]!.href).toBe("/workspaces/ws-1/qr/q1");
    expect(items[1]!.href).toBe("/workspaces/ws-1/campaigns/c1");
    expect(items[2]!.href).toBe("/workspaces/ws-1/qr/q2");
  });

  test("link hiện slug, chiến dịch dịch status sang tiếng Việt", () => {
    const items = toSuggestions("ws-1", data);
    expect(items[1]!.hint).toBe("Đang chạy");
    expect(items[2]!.label).toBe("/abc123");
    expect(items[2]!.hint).toBe("https://shop.vn/sale");
  });

  test("link không có slug thì fallback về tên QR", () => {
    const items = toSuggestions("ws-1", {
      qr: [],
      campaigns: [],
      links: [{ id: "q3", name: "QR tờ rơi", slug: null, url: "https://a.vn" }],
    });
    expect(items[0]!.label).toBe("QR tờ rơi");
  });
});

describe("nextActive", () => {
  test("đi xuống từ chưa chọn → item đầu, quay vòng ở cuối", () => {
    expect(nextActive(-1, 1, 3)).toBe(0);
    expect(nextActive(2, 1, 3)).toBe(0);
  });

  test("đi lên từ chưa chọn → item cuối, quay vòng ở đầu", () => {
    expect(nextActive(-1, -1, 3)).toBe(2);
    expect(nextActive(0, -1, 3)).toBe(2);
  });

  test("danh sách rỗng thì không có gì được chọn", () => {
    expect(nextActive(-1, 1, 0)).toBe(-1);
  });
});
