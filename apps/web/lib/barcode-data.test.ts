import { describe, expect, test } from "bun:test";
import {
  BARCODE_FORMATS,
  buildGs1,
  checkDigit,
  coerceBarcodeInput,
  gs1DateToIso,
  isoToGs1Date,
  parseGs1,
  validateBarcode,
  type BarcodeFormat,
} from "./barcode-data";

const issue = (format: BarcodeFormat, value: string, addon?: string) => {
  const result = validateBarcode({ format, value, addon });
  return result.ok ? null : result.issue;
};

describe("barcode data rules", () => {
  test("every published example is valid", () => {
    for (const { id, example } of BARCODE_FORMATS) expect(issue(id, example), id).toBeNull();
  });

  test("asks for data before reporting mistakes", () => {
    for (const { id } of BARCODE_FORMATS) expect(issue(id, "  ")?.code, id).toBe("empty");
  });

  test("computes the GS1 modulo 10 digit", () => {
    expect(checkDigit("400638133393")).toBe("1");
    expect(checkDigit("9638507")).toBe("4");
    expect(checkDigit("03600029145")).toBe("2");
    expect(checkDigit("1540014128876")).toBe("3");
  });

  test("offers the corrected number when the check digit is missing or wrong", () => {
    const cases: [BarcodeFormat, string, string][] = [
      ["ean-13", "400638133393", "4006381333931"],
      ["ean-13", "4006381333932", "4006381333931"],
      ["ean-8", "9638507", "96385074"],
      ["upc-a", "036000291453", "036000291452"],
      ["upc-e", "01234567", "01234565"],
      ["upc-e", "0123456", "01234565"],
      ["itf-14", "1540014128876", "15400141288763"],
      ["isbn", "978030640615", "9780306406157"],
      ["isbn", "0306406153", "0306406152"],
    ];
    for (const [format, value, suggestion] of cases) {
      expect(issue(format, value), `${format} ${value}`).toMatchObject({ code: "check_digit", suggestion });
      expect(issue(format, suggestion), suggestion).toBeNull();
    }
  });

  test("explains a wrong length instead of guessing a number", () => {
    expect(issue("itf-14", "123")).toMatchObject({ code: "length", length: 14 });
    expect(issue("ean-13", "40063A1333931")).toMatchObject({ code: "digits" });
    expect(issue("upc-e", "91234565")).toMatchObject({ code: "upce_system" });
    expect(issue("isbn", "123")?.code).toBe("isbn");
    expect(issue("isbn", "1234567890128")?.code).toBe("isbn");
  });

  test("ignores spaces and dashes in pasted product numbers", () => {
    expect(validateBarcode({ format: "ean-13", value: " 400-6381 333931 " })).toMatchObject({ ok: true, value: "4006381333931" });
    expect(validateBarcode({ format: "isbn", value: "978-0-306-40615-7" })).toMatchObject({ ok: true, value: "978-0-306-40615-7" });
  });

  test("rejects text that scanners would read as different characters", () => {
    expect(issue("code-128", "Mã vạch")?.code).toBe("ascii");
    expect(issue("data-matrix", "Mã vạch")?.code).toBe("ascii");
    expect(issue("code-39", "abc-1")).toMatchObject({ code: "code39", suggestion: "ABC-1" });
    expect(issue("code-39", "abc_def")).toEqual({ code: "code39", field: "value" });
  });

  test("limits the amount of data for each symbol", () => {
    expect(issue("code-128", "A".repeat(80))).toBeNull();
    expect(issue("code-128", "A".repeat(81))).toMatchObject({ code: "too_long", length: 80 });
    expect(issue("code-39", "A".repeat(61))).toMatchObject({ code: "too_long", length: 60 });
    expect(issue("data-matrix", "A".repeat(501))).toMatchObject({ code: "too_long", length: 500 });
  });

  test("accepts add-ons only where the symbol supports them", () => {
    expect(issue("ean-13", "4006381333931", "05")).toBeNull();
    expect(issue("ean-13", "4006381333931", "52250")).toBeNull();
    expect(issue("ean-13", "4006381333931", "123")).toMatchObject({ code: "addon", field: "addon" });
    expect(issue("isbn", "9780306406157", "05")).toMatchObject({ code: "price_addon", field: "addon" });
    expect(validateBarcode({ format: "code-128", value: "A", addon: "05" })).toEqual({ ok: true, value: "A" });
  });
});

describe("GS1-128 fields", () => {
  const fields = [{ ai: "01", value: "15400141288763" }, { ai: "10", value: "LOT-42" }, { ai: "17", value: "271231" }];

  test("round-trips structured fields through the stored string", () => {
    const value = buildGs1(fields);
    expect(value).toBe("(01)15400141288763(10)LOT-42(17)271231");
    expect(parseGs1(value)).toEqual(fields);
    expect(parseGs1("LOT-42")).toBeNull();
    expect(parseGs1("(10)A(B")).toBeNull();
  });

  test("names the identifier that has the invalid value", () => {
    expect(issue("gs1-128", "(01)15400141288764")).toMatchObject({ code: "check_digit", ai: "01", suggestion: "15400141288763" });
    expect(issue("gs1-128", "(00)340123450000000007")).toMatchObject({ code: "check_digit", ai: "00", suggestion: "340123450000000000" });
    expect(issue("gs1-128", "(01)123")).toMatchObject({ code: "gs1_value", ai: "01" });
    expect(issue("gs1-128", "(10)" + "A".repeat(21))).toMatchObject({ code: "gs1_value", ai: "10" });
    expect(issue("gs1-128", "(17)271331")).toMatchObject({ code: "gs1_value", ai: "17" });
    expect(issue("gs1-128", "(17)270230")).toMatchObject({ code: "gs1_value", ai: "17" });
    expect(issue("gs1-128", "(17)271200")).toBeNull();
    expect(issue("gs1-128", "(37)A")).toMatchObject({ code: "gs1_value", ai: "37" });
  });

  test("skips identifiers that were left blank", () => {
    expect(issue("gs1-128", "(01)(10)(17)")?.code).toBe("empty");
    expect(validateBarcode({ format: "gs1-128", value: "(01)15400141288763(10)(17)271231" })).toEqual({ ok: true, value: "(01)15400141288763(17)271231" });
  });

  test("keeps free entry for identifiers without a dedicated form", () => {
    expect(issue("gs1-128", "(01)09521234543213(3103)000123")).toBeNull();
    expect(issue("gs1-128", "ABC")?.code).toBe("gs1_format");
  });

  test("applies the 48 character limit including separators", () => {
    // 2+14 + 2+20+1 separator + 2+7 = 48
    expect(issue("gs1-128", `(01)15400141288763(10)${"A".repeat(20)}(21)${"B".repeat(7)}`)).toBeNull();
    expect(issue("gs1-128", `(01)15400141288763(10)${"A".repeat(20)}(21)${"B".repeat(8)}`)).toMatchObject({ code: "gs1_too_long", length: 48 });
  });

  test("converts dates and keeps the month-end form", () => {
    expect(isoToGs1Date("2027-12-31")).toBe("271231");
    expect(isoToGs1Date("2027-12-05", true)).toBe("271200");
    expect(isoToGs1Date("")).toBe("");
    expect(gs1DateToIso("271231")).toBe("2027-12-31");
    expect(gs1DateToIso("280200")).toBe("2028-02-29");
    expect(gs1DateToIso("279931")).toBe("");
  });
});

describe("untrusted barcode input", () => {
  const input = { format: "ean-13", value: "4006381333931", addon: "05", foreground: "#111111", background: "#ffffff", margin: 12, showText: false };
  test("keeps known fields only", () => {
    expect(coerceBarcodeInput({ ...input, extra: 1 })).toEqual(input as never);
    expect(coerceBarcodeInput({ format: "code-128", value: "A" })).toEqual({
      format: "code-128", value: "A", foreground: "#000000", background: "#ffffff", margin: 12, showText: true,
    });
  });
  test("rejects unknown formats, unsafe colours and margins", () => {
    for (const patch of [{ format: "qr" }, { value: 1 }, { foreground: "url(x)" }, { background: "red" }, { margin: 41 }, { margin: 1.5 }, { margin: "8" }, { showText: "yes" }, { addon: 5 }])
      expect(coerceBarcodeInput({ ...input, ...patch }), JSON.stringify(patch)).toBeNull();
    expect(coerceBarcodeInput(null)).toBeNull();
    expect(coerceBarcodeInput([])).toBeNull();
  });
});
