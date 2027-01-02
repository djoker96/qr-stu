import {
  Barcode,
  QrCode,
  LayoutGrid,
  Flag,
  Layers,
  BarChart3,
  Users,
  CreditCard,
  Settings,
  ShieldAlert,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  id: string;
  href: string;
  label: string;
  labelKey: string;
  icon: LucideIcon;
  /** Cần một workspace mới vào được — khi chưa có thì hiển thị dạng vô hiệu hoá thay vì link chết. */
  disabled?: boolean;
}

// Nguồn duy nhất cho điều hướng: sidebar desktop và menu điều hướng trên mobile dùng chung.
export function navGroups(ws: string | null, isAdmin: boolean): { title: string; titleKey: string; items: NavItem[] }[] {
  const wsLink = (path: string): Pick<NavItem, "href" | "disabled"> =>
    ws ? { href: `/workspaces/${ws}${path}` } : { href: "/workspaces", disabled: true };

  const groups = [
    {
      title: "Làm việc",
      titleKey: "navWork",
      items: [
        { id: "overview", href: "/dashboard", label: "Tổng quan", labelKey: "navOverview", icon: LayoutGrid },
        { id: "qr", ...wsLink("/qr"), label: "Mã QR", labelKey: "navQr", icon: QrCode },
        { id: "barcodes", ...wsLink("/barcodes"), label: "Mã vạch", labelKey: "navBarcodes", icon: Barcode },
        { id: "campaigns", ...wsLink("/campaigns"), label: "Chiến dịch", labelKey: "navCampaigns", icon: Flag },
        { id: "bulk", ...wsLink("/qr/bulk"), label: "Tạo hàng loạt", labelKey: "navBulk", icon: Layers },
        { id: "analytics", ...wsLink("/analytics"), label: "Phân tích", labelKey: "navAnalytics", icon: BarChart3 },
      ] as NavItem[],
    },
    {
      title: "Tài khoản",
      titleKey: "navAccount",
      items: [
        { id: "workspaces", href: ws ? `/workspaces/${ws}` : "/workspaces", label: "Nhóm", labelKey: "navWorkspaces", icon: Users },
        { id: "billing", ...wsLink("/billing"), label: "Thanh toán", labelKey: "navBilling", icon: CreditCard },
        { id: "settings", href: ws ? `/workspaces/${ws}/settings` : "/settings", label: "Cài đặt", labelKey: "navSettings", icon: Settings },
      ] as NavItem[],
    },
  ];

  if (isAdmin) {
    groups.push({
      title: "System",
      titleKey: "navSystem",
      items: [{ id: "admin", href: "/admin", label: "Admin Panel", labelKey: "navAdmin", icon: ShieldAlert }],
    });
  }

  return groups;
}

export function isNavItemActive(path: string, item: NavItem): boolean {
  if (item.disabled) return false;
  if (path === item.href || path === item.href + "/") return true;
  // "Nhóm" trỏ tới workspace home nên không được match cả sub-page
  if (item.id === "workspaces") return false;
  return path.startsWith(item.href + "/");
}
