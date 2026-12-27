"use client";

import { useState } from "react";
import { KeyRound, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MODELS, type ArtAdminConfig } from "@/lib/qr-art/models";

type Model = ArtAdminConfig["providers"][number];

async function submitSettings(input: object): Promise<ArtAdminConfig> {
  const response = await fetch("/api/admin/ai", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input),
  });
  if (!response.ok) throw new Error("save_failed");
  return response.json();
}

function ModelCard({ item, primary, ready, onSave }: {
  item: Model; primary: boolean; ready: boolean; onSave: (config: ArtAdminConfig) => void;
}) {
  const [key, setKey] = useState("");
  const [enabled, setEnabled] = useState(item.enabled);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState(false);
  const provider = item.id;
  const model = MODELS[provider];

  async function submit(action: "test" | "save" | "remove", form?: FormData) {
    if (action === "remove" && !window.confirm(`Ngắt kết nối ${model.name} và xóa khóa đã lưu?`)) return;
    setBusy(true);
    setNotice("");
    setError(false);
    try {
      const config = await submitSettings({
        action, provider,
        ...(action === "remove" ? {} : { key: key.trim() }),
        ...(form ? { enabled, primary: enabled && (primary || form.has("primary")), dailyLimit: Number(form.get("limit")) } : {}),
      });
      if (action !== "test") { setKey(""); onSave(config); }
      if (action === "remove") setEnabled(false);
      setNotice(action === "test" ? "Khóa hợp lệ. Chỉ lưu khi bạn bấm Lưu cấu hình." :
        action === "remove" ? "Đã ngắt kết nối." : "Đã lưu cấu hình.");
    } catch {
      setError(true);
      setNotice("Không thể xác nhận cấu hình. Kiểm tra khóa, quyền truy cập và kết nối rồi thử lại.");
    } finally { setBusy(false); }
  }

  return <section className="min-w-0 rounded-xl border bg-card p-5">
    <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
      <div><h3 className="font-semibold">{model.name}</h3><code className="text-xs text-muted-foreground">{model.model}</code></div>
      <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-medium">
        {item.enabled ? primary ? "Mặc định" : "Đã bật" : item.connected ? "Đã tắt" : "Chưa kết nối"}
      </span>
    </div>
    <form onSubmit={(event) => { event.preventDefault(); void submit("save", new FormData(event.currentTarget)); }}>
      <fieldset disabled={busy} className="grid min-w-0 gap-4 text-sm">
        <label className="grid gap-2">
          <span className="flex items-center gap-2"><KeyRound size={15} aria-hidden="true" />Khóa API</span>
          <Input type="password" autoComplete="new-password" spellCheck={false} maxLength={2048} value={key}
            placeholder={item.connected ? "••••••••  Giữ nguyên khóa hiện tại" : "Nhập khóa API"}
            disabled={!ready} onChange={(e) => { setKey(e.target.value); setNotice(""); }} />
        </label>
        <label className="grid gap-1.5">Giới hạn yêu cầu mỗi ngày
          <Input type="number" name="limit" key={item.dailyLimit} min={1} max={100000} required defaultValue={item.dailyLimit} />
        </label>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />Bật cho website
          </label>
          <label className="flex items-center gap-2">
            <input key={`${enabled}-${primary}`} name="primary" type="checkbox" defaultChecked={enabled && primary}
              disabled={!enabled || primary} />Chọn mặc định
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => void submit("test")}
            disabled={!ready || (!key.trim() && !item.connected)}>Kiểm tra kết nối</Button>
          <Button size="sm" type="submit" disabled={!item.connected && (!ready || !key.trim())}>
            {busy && <Loader2 className="animate-spin" />}Lưu cấu hình
          </Button>
          {item.connected && <Button type="button" variant="ghost" size="sm" onClick={() => void submit("remove")}>Ngắt kết nối</Button>}
        </div>
      </fieldset>
    </form>
    {notice && <p role="status" className={`mt-3 text-sm ${error ? "text-destructive" : ""}`}>{notice}</p>}
    <dl className="mt-4 grid grid-cols-3 gap-2 border-t pt-4 text-xs text-muted-foreground">
      {([["Thành công", item.success], ["Đang xử lý", item.pending], ["Thất bại", item.failed]] as const).map(([label, value]) =>
        <div key={label}><dt>{label}</dt><dd className="mt-1 text-lg font-medium tabular-nums text-foreground">{value}</dd></div>)}
    </dl>
  </section>;
}

export default function AiSettings({ initial }: { initial: ArtAdminConfig }) {
  const [config, setConfig] = useState(initial);
  const [notice, setNotice] = useState("");
  return <>
    {!config.ready && <p className="rounded-xl border bg-muted p-4 text-sm" role="status">
      Cần đặt QR_ART_MASTER_KEY gồm 64 ký tự hex và REDIS_URL trên máy chủ để kết nối mô hình. Xử lý trên máy vẫn hoạt động.
    </p>}
    <section className="rounded-xl border bg-card p-5">
      <h2 className="font-semibold">Hạn mức mỗi tài khoản</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Free và Pro dùng thử chia sẻ 3 lượt. Pro trả phí có 20 lượt/tháng, Premium có 50 lượt/tháng.
        Chỉ trừ lượt khi xuất được mã đã kiểm tra. Tháng mới bắt đầu theo giờ UTC.
      </p>
      <form className="mt-4 flex flex-wrap items-end gap-3 text-sm" onSubmit={async (event) => {
        event.preventDefault();
        const limit = Number(new FormData(event.currentTarget).get("enterprise"));
        try { setConfig(await submitSettings({ action: "enterprise", limit })); setNotice("Đã lưu hạn mức."); }
        catch { setNotice("Không thể lưu hạn mức."); }
      }}>
        <label className="grid gap-1.5">Enterprise (lượt/tháng)
          <Input name="enterprise" type="number" defaultValue={config.enterpriseLimit} min={0} max={100000} required />
        </label>
        <Button type="submit" variant="outline">Lưu hạn mức</Button>
        <p role="status" className="py-2 text-xs">{notice}</p>
      </form>
    </section>
    <div>
      <h2 className="font-semibold">Mô hình và lượt dùng hôm nay</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Mỗi yêu cầu đã gửi đều tính vào giới hạn ngày của mô hình, kể cả khi không tạo được mã. Số liệu theo giờ UTC.
      </p>
    </div>
    <div className="grid min-w-0 gap-4 lg:grid-cols-2">
      {config.providers.map((item) => <ModelCard key={item.id} item={item} ready={config.ready}
        primary={item.id === config.defaultProvider} onSave={setConfig} />)}
    </div>
  </>;
}
