import { describe, expect, mock, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

mock.module("next/navigation", () => ({
  useRouter: () => ({ push() {} }),
  usePathname: () => "/settings",
}));

const { default: AppTopbar, searchHref } = await import("./AppTopbar.tsx");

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
