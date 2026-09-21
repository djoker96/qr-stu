import React from "react";
import { describe, expect, test } from "bun:test";
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { InvoiceDocument } from "./invoice-pdf";

describe("InvoiceDocument", () => {
  test("nhúng font hỗ trợ tiếng Việt và giữ nguyên nội dung hóa đơn", async () => {
    const data = {
      number: "INV-202609-TEST01",
      issuedAt: "2026-09-21T00:00:00.000Z",
      amount: 199000,
      currency: "VND" as const,
      taxInfo: {
        companyName: "Công ty Đặng Thị Hồng",
        taxCode: "0123456789",
        address: "Đường Nguyễn Huệ, Thành phố Hồ Chí Minh",
      },
    };

    const pdf = await renderToBuffer(
      React.createElement(InvoiceDocument, { data }) as unknown as React.ReactElement<DocumentProps>,
    );
    const pdfText = new TextDecoder("latin1").decode(pdf);
    const document = await getDocument({
      data: new Uint8Array(pdf),
      useSystemFonts: true,
    }).promise;
    const page = await document.getPage(1);
    const content = await page.getTextContent();
    const text = content.items
      .map((item) => ("str" in item ? item.str : ""))
      .join(" ");

    expect(pdfText).toContain("NotoSans");
    expect(text).toContain("BIÊN NHẬN THANH TOÁN");
    expect(text).toContain("QR Studio - Create. Manage. Track.");
    expect(text).not.toContain("xQRcode");
    expect(text).toContain(data.taxInfo.companyName);
    expect(text).toContain(data.taxInfo.address);
    expect(text).toContain("₫");

    await document.destroy();
  });
});
