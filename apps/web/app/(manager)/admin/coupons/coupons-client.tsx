"use client";

import { useEffect, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

interface Coupon {
  id: string;
  code: string;
  discountType: "fixed" | "percent";
  discountValue: number;
  maxUses: number | null;
  usedCount: number;
  expiresAt: string | null;
  createdAt: string;
}

function fmtVnd(n: number): string {
  return n.toLocaleString("vi-VN");
}

export default function CouponsClient() {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    code: "",
    discountType: "fixed",
    discountValue: "",
    maxUses: "",
    expiresAt: "",
  });
  const [submitting, setSubmitting] = useState(false);

  const fetchCoupons = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/coupons");
      if (!res.ok) throw new Error("failed");
      const data = await res.json();
      setCoupons(data.coupons ?? []);
    } catch {
      setError("Không tải được danh sách coupon.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchCoupons(); }, [fetchCoupons]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const body: Record<string, unknown> = {
        code: form.code.toUpperCase(),
        discountType: form.discountType,
        discountValue: Number(form.discountValue),
        maxUses: form.maxUses === "" ? null : Number(form.maxUses),
        expiresAt: form.expiresAt || null,
      };
      const res = await fetch("/api/admin/coupons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "failed");
      }
      setForm({ code: "", discountType: "fixed", discountValue: "", maxUses: "", expiresAt: "" });
      await fetchCoupons();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tạo coupon thất bại.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* create form */}
      <form onSubmit={submit} className="rounded-[var(--radius)] border p-4 grid gap-3 sm:grid-cols-[1fr_1fr_1fr_1fr_auto_auto]">
        <Input
          value={form.code}
          onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
          placeholder="MÃ COUPON"
          required
        />
        <select
          value={form.discountType}
          onChange={(e) => setForm({ ...form, discountType: e.target.value as "fixed" | "percent" })}
          className="rounded-md border px-3 py-2 text-[13px]"
          style={{ borderColor: "var(--border)", background: "var(--card)" }}
        >
          <option value="fixed">Fixed (VND)</option>
          <option value="percent">Percent (%)</option>
        </select>
        <Input
          type="number"
          min={1}
          value={form.discountValue}
          onChange={(e) => setForm({ ...form, discountValue: e.target.value })}
          placeholder="Giá trị"
          required
        />
        <Input
          type="number"
          min={1}
          value={form.maxUses}
          onChange={(e) => setForm({ ...form, maxUses: e.target.value })}
          placeholder="Max uses (rỗng = ∞)"
        />
        <Input
          type="date"
          value={form.expiresAt}
          onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
          placeholder="Hết hạn"
        />
        <Button type="submit" disabled={submitting}>
          {submitting ? "Đang tạo..." : "Tạo"}
        </Button>
      </form>

      {error && (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-[13px] text-destructive">
          {error}
        </div>
      )}

      {/* list */}
      {loading ? (
        <div className="text-[13px] text-muted-foreground">Đang tải...</div>
      ) : (
        <div className="rounded-[var(--radius)] border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Loại</TableHead>
                <TableHead>Giá trị</TableHead>
                <TableHead>Max / Đã dùng</TableHead>
                <TableHead>Hết hạn</TableHead>
                <TableHead>Ngày tạo</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {coupons.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-[13px] text-muted-foreground py-10">
                    Chưa có coupon nào.
                  </TableCell>
                </TableRow>
              ) : (
                coupons.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-mono text-[13px] font-semibold">{c.code}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-[11px]">
                        {c.discountType}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-[13px]">
                      {c.discountType === "fixed" ? `${fmtVnd(c.discountValue)}đ` : `${c.discountValue}%`}
                    </TableCell>
                    <TableCell className="text-[13px]">
                      {c.maxUses ?? "∞"} / {c.usedCount}
                    </TableCell>
                    <TableCell className="text-[13px]">
                      {c.expiresAt ? new Date(c.expiresAt).toLocaleDateString("vi-VN") : "—"}
                    </TableCell>
                    <TableCell className="text-[12.5px] text-muted-foreground">
                      {new Date(c.createdAt).toLocaleDateString("vi-VN")}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}