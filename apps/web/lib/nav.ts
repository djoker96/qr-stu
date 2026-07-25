import {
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
  href: string;
  label: string;
  icon: LucideIcon;
  /** Cần một workspace mới vào được — khi chưa có thì hiển thị dạng vô hiệu hoá thay vì link chết. */
  disabled?: boolean;
}

// Nguồn duy nhất cho điều hướng: sidebar desktop và menu điều hướng trên mobile dùng chung.
export function navGroups(ws: string | null, isAdmin: boolean): { title: string; items: NavItem[] }[] {
  const wsLink = (path: string): Pick<NavItem, "href" | "disabled"> =>
    ws ? { href: `/workspaces/${ws}${path}` } : { href: "/workspaces", disabled: true };

  const groups = [
    {
      title: "Làm việc",
      items: [
        { href: "/dashboard", label: "Tổng quan", icon: LayoutGrid },
        { ...wsLink("/qr"), label: "Mã QR", icon: QrCode },
        { ...wsLink("/campaigns"), label: "Chiến dịch", icon: Flag },
        { ...wsLink("/qr/bulk"), label: "Tạo hàng loạt", icon: Layers },
        { ...wsLink("/analytics"), label: "Phân tích", icon: BarChart3 },
      ] as NavItem[],
    },
    {
      title: "Tài khoản",
      items: [
        { href: ws ? `/workspaces/${ws}` : "/workspaces", label: "Nhóm", icon: Users },
        { ...wsLink("/billing"), label: "Thanh toán", icon: CreditCard },
        { href: ws ? `/workspaces/${ws}/settings` : "/settings", label: "Cài đặt", icon: Settings },
      ] as NavItem[],
    },
  ];

  if (isAdmin) {
    groups.push({
      title: "System",
      items: [{ href: "/admin", label: "Admin Panel", icon: ShieldAlert }],
    });
  }

  return groups;
}

export function isNavItemActive(path: string, item: NavItem): boolean {
  if (item.disabled) return false;
  if (path === item.href || path === item.href + "/") return true;
  // "Nhóm" trỏ tới workspace home nên không được match cả sub-page
  if (item.label === "Nhóm") return false;
  return path.startsWith(item.href + "/");
}
