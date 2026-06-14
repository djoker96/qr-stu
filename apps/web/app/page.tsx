import { PLANS, type Tier } from "@qr/billing-core";

const TIERS: Tier[] = ["free", "pro", "business", "enterprise"];

function formatVnd(v: number): string {
  if (v < 0) return "Liên hệ";
  if (v === 0) return "Miễn phí";
  return v.toLocaleString("vi-VN") + "đ/tháng";
}

export default function Home() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-16">
      <h1 className="text-4xl font-bold tracking-tight">QR Code SaaS</h1>
      <p className="mt-3 text-lg text-gray-600">
        Tạo, quản lý, theo dõi và tối ưu QR Code cho marketing, bán hàng và vận hành.
      </p>

      <section className="mt-12">
        <h2 className="text-2xl font-semibold">Bảng giá</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {TIERS.map((tier) => {
            const p = PLANS[tier];
            return (
              <div key={tier} className="rounded-xl border border-gray-200 p-5">
                <h3 className="text-lg font-semibold capitalize">{tier}</h3>
                <p className="mt-1 text-xl font-bold">{formatVnd(p.priceMonthly)}</p>
                <ul className="mt-4 space-y-1 text-sm text-gray-600">
                  <li>{p.dynamicQrLimit < 0 ? "Dynamic QR: tùy chỉnh" : `${p.dynamicQrLimit} Dynamic QR`}</li>
                  <li>
                    {p.scanQuotaMonthly < 0
                      ? "Scan: tùy chỉnh"
                      : `${p.scanQuotaMonthly.toLocaleString("vi-VN")} scan/tháng`}
                  </li>
                  <li>{p.teamSeats < 0 ? "Team: tùy chỉnh" : `${p.teamSeats} thành viên`}</li>
                </ul>
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
