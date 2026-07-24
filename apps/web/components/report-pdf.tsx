import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { ExportRow } from "@/lib/report-export";

const styles = StyleSheet.create({
  page: { padding: 28, fontFamily: "Helvetica", fontSize: 7, color: "#111827" },
  title: { fontSize: 18, fontWeight: "bold", marginBottom: 4 },
  subtitle: { fontSize: 9, color: "#6b7280", marginBottom: 16 },
  row: { flexDirection: "row", borderBottom: "0.5pt solid #e5e7eb", paddingVertical: 4 },
  header: { backgroundColor: "#f3f4f6", fontWeight: "bold", borderTop: "0.5pt solid #d1d5db" },
  date: { width: "18%" },
  name: { width: "25%" },
  country: { width: "10%" },
  device: { width: "13%" },
  os: { width: "12%" },
  browser: { width: "15%" },
  bot: { width: "7%", textAlign: "right" },
});

export function ReportDocument({ rows, periodLabel }: { rows: ExportRow[]; periodLabel: string }) {
  const visibleRows = rows.slice(0, 100);
  return (
    <Document>
      <Page size="A4" orientation="landscape" style={styles.page}>
        <Text style={styles.title}>QR Scan Report</Text>
        <Text style={styles.subtitle}>
          {periodLabel} · {rows.length.toLocaleString("en-US")} scans · Latest {visibleRows.length} shown (use Excel for full details)
        </Text>
        <View style={[styles.row, styles.header]} fixed>
          <Text style={styles.date}>Scanned at</Text>
          <Text style={styles.name}>QR name</Text>
          <Text style={styles.country}>Country</Text>
          <Text style={styles.device}>Device</Text>
          <Text style={styles.os}>OS</Text>
          <Text style={styles.browser}>Browser</Text>
          <Text style={styles.bot}>Bot</Text>
        </View>
        {visibleRows.map((row, index) => (
          <View key={`${row.scannedAt.toISOString()}-${index}`} style={styles.row} wrap={false}>
            <Text style={styles.date}>{row.scannedAt.toISOString().slice(0, 19).replace("T", " ")}</Text>
            <Text style={styles.name}>{row.qrName}</Text>
            <Text style={styles.country}>{row.country ?? ""}</Text>
            <Text style={styles.device}>{row.device ?? ""}</Text>
            <Text style={styles.os}>{row.os ?? ""}</Text>
            <Text style={styles.browser}>{row.browser ?? ""}</Text>
            <Text style={styles.bot}>{row.isBot ? "Yes" : "No"}</Text>
          </View>
        ))}
      </Page>
    </Document>
  );
}
