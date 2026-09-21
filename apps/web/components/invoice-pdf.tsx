// apps/web/components/invoice-pdf.tsx
import { existsSync } from "node:fs";
import { join } from "node:path";
import { Document, Font, Page, Text, View, StyleSheet } from "@react-pdf/renderer";
import { formatMoney, type InvoicePdfData } from "@qr/billing-core";

const fontDirectories = [
  join(process.cwd(), "public/fonts"),
  join(process.cwd(), "apps/web/public/fonts"),
];

function invoiceFontPath(fileName: string): string {
  const directory = fontDirectories.find((candidate) =>
    existsSync(join(candidate, fileName)),
  );
  if (!directory) throw new Error(`invoice_font_missing: ${fileName}`);
  return join(directory, fileName);
}

Font.register({
  family: "NotoSans",
  fonts: [
    { src: invoiceFontPath("NotoSans-Regular.ttf"), fontWeight: 400 },
    { src: invoiceFontPath("NotoSans-Bold.ttf"), fontWeight: 700 },
  ],
});

const styles = StyleSheet.create({
  page: {
    fontFamily: "NotoSans",
    fontSize: 11,
    padding: 48,
    color: "#111",
    backgroundColor: "#fff",
  },
  header: { marginBottom: 32 },
  title: { fontSize: 22, fontWeight: "bold", marginBottom: 4 },
  subtitle: { fontSize: 11, color: "#555" },
  divider: { borderBottom: "1pt solid #e5e7eb", marginVertical: 16 },
  row: { flexDirection: "row", justifyContent: "space-between", marginBottom: 6 },
  label: { color: "#6b7280" },
  value: { fontWeight: "bold" },
  amountBox: {
    backgroundColor: "#f9fafb",
    border: "1pt solid #e5e7eb",
    borderRadius: 4,
    padding: 12,
    marginTop: 20,
  },
  amountLabel: { fontSize: 10, color: "#6b7280", marginBottom: 4 },
  amountValue: { fontSize: 18, fontWeight: "bold" },
  footer: { marginTop: 40, fontSize: 9, color: "#9ca3af", textAlign: "center" },
});

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function InvoiceDocument({ data }: { data: InvoicePdfData }) {
  const { number, issuedAt, amount, currency, taxInfo } = data;
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>BIÊN NHẬN THANH TOÁN</Text>
          <Text style={styles.subtitle}>QR Studio - Create. Manage. Track.</Text>
        </View>

        <View style={styles.divider} />

        {/* Invoice meta */}
        <View style={styles.row}>
          <Text style={styles.label}>Số biên nhận</Text>
          <Text style={styles.value}>{number}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>Ngày phát hành</Text>
          <Text>{fmtDate(issuedAt)}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>Đơn vị tiền tệ</Text>
          <Text>{currency}</Text>
        </View>

        {/* Tax info (nếu có) */}
        {(taxInfo.companyName || taxInfo.taxCode) && (
          <>
            <View style={styles.divider} />
            <Text style={{ marginBottom: 8, fontWeight: "bold" }}>Thông tin thanh toán</Text>
            {taxInfo.companyName && (
              <View style={styles.row}>
                <Text style={styles.label}>Đơn vị</Text>
                <Text>{taxInfo.companyName}</Text>
              </View>
            )}
            {taxInfo.taxCode && (
              <View style={styles.row}>
                <Text style={styles.label}>Mã số thuế</Text>
                <Text>{taxInfo.taxCode}</Text>
              </View>
            )}
            {taxInfo.address && (
              <View style={styles.row}>
                <Text style={styles.label}>Địa chỉ</Text>
                <Text>{taxInfo.address}</Text>
              </View>
            )}
            {taxInfo.email && (
              <View style={styles.row}>
                <Text style={styles.label}>Email</Text>
                <Text>{taxInfo.email}</Text>
              </View>
            )}
          </>
        )}

        {/* Amount */}
        <View style={styles.amountBox}>
          <Text style={styles.amountLabel}>TỔNG THANH TOÁN</Text>
          <Text style={styles.amountValue}>{formatMoney(amount, currency, currency === "USD" ? "en-US" : "vi-VN")}</Text>
        </View>

        <View style={styles.footer}>
          <Text>Đây là biên nhận thanh toán tự động, không mặc định là hoá đơn điện tử hợp pháp.</Text>
        </View>
      </Page>
    </Document>
  );
}
