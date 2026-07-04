import { describe, it, expect } from "bun:test";
import { rowsToCsv, periodToDates, rowsToXlsx } from "./report-export";
import type { ExportRow } from "./report-export";
import * as XLSX from "xlsx";

describe("rowsToCsv", () => {
  it("xuất header CSV đúng format", () => {
    const csv = rowsToCsv([]);
    expect(csv).toContain("QR Name,Scanned At,Country,Device,OS,Browser,Is Bot");
  });

  it("xuất đúng 1 row dữ liệu", () => {
    const rows = [
      {
        qrName: "My QR",
        scannedAt: new Date("2026-06-01T10:00:00Z"),
        country: "VN",
        device: "Mobile",
        os: "iOS",
        browser: "Safari",
        isBot: false,
      },
    ];
    const csv = rowsToCsv(rows);
    expect(csv).toContain("My QR");
    expect(csv).toContain("2026-06-01");
    expect(csv).toContain("VN");
    expect(csv).toContain("false");
  });

  it("escape dấu phẩy trong tên QR", () => {
    const rows = [
      {
        qrName: "My, QR",
        scannedAt: new Date("2026-06-01T10:00:00Z"),
        country: null,
        device: null,
        os: null,
        browser: null,
        isBot: false,
      },
    ];
    const csv = rowsToCsv(rows);
    expect(csv).toContain('"My, QR"');
  });
});

describe("rowsToXlsx", () => {
  it("trả Uint8Array không rỗng", () => {
    const rows: ExportRow[] = [{
      qrName: "Test QR",
      scannedAt: new Date("2026-06-01T10:00:00Z"),
      country: "VN",
      device: "Mobile",
      os: "Android",
      browser: "Chrome",
      isBot: false,
    }];
    const buf = rowsToXlsx(rows);
    expect(buf).toBeInstanceOf(Uint8Array);
    expect(buf.length).toBeGreaterThan(100);
  });

  it("workbook có sheet tên Scans", () => {
    const buf = rowsToXlsx([]);
    const wb = XLSX.read(buf, { type: "buffer" });
    expect(wb.SheetNames).toContain("Scans");
  });

  it("sheet có đủ 7 cột header", () => {
    const buf = rowsToXlsx([]);
    const wb = XLSX.read(buf, { type: "buffer" });
    const ws = wb.Sheets["Scans"]!;
    const data = XLSX.utils.sheet_to_json<string[]>(ws, { header: 1 });
    expect(data[0]).toHaveLength(7);
  });
});

describe("periodToDates", () => {
  it("period=7 → 7 ngày trước đến hôm nay", () => {
    const now = new Date("2026-06-18T00:00:00Z");
    const { from, to } = periodToDates("7", now);
    expect(from?.toISOString().slice(0, 10)).toBe("2026-06-11");
    expect(to).toBeUndefined();
  });

  it("period=30 → 30 ngày trước", () => {
    const now = new Date("2026-06-18T00:00:00Z");
    const { from } = periodToDates("30", now);
    expect(from?.toISOString().slice(0, 10)).toBe("2026-05-19");
  });

  it("period=all → không có from/to", () => {
    const { from, to } = periodToDates("all");
    expect(from).toBeUndefined();
    expect(to).toBeUndefined();
  });
});
