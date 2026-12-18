import {
  Armchair,
  FolderTree,
  LayoutDashboard,
  Package,
  ReceiptText,
  ScrollText,
  Settings,
  ShoppingCart,
  TicketPercent,
  UserCog,
  Users,
  Warehouse,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Only shown to the Admin role. */
  adminOnly?: boolean;
}

export interface NavGroup {
  heading: string | null;
  items: NavItem[];
}

/** The sidebar, top to bottom. Routes are declared in app/router.tsx. */
export const NAV: NavGroup[] = [
  {
    heading: null,
    items: [
      { to: "/", label: "Tổng quan", icon: LayoutDashboard },
      { to: "/pos", label: "Bán hàng", icon: ShoppingCart },
      { to: "/invoices", label: "Hóa đơn", icon: ReceiptText },
    ],
  },
  {
    heading: "Hàng hóa",
    items: [
      { to: "/products", label: "Sản phẩm", icon: Package },
      { to: "/categories", label: "Danh mục", icon: FolderTree },
      { to: "/stock", label: "Kho hàng", icon: Warehouse },
    ],
  },
  {
    heading: "Bán hàng",
    items: [
      { to: "/customers", label: "Khách hàng", icon: Users },
      { to: "/discounts", label: "Khuyến mãi", icon: TicketPercent },
      { to: "/tables", label: "Bàn", icon: Armchair },
    ],
  },
  {
    heading: "Quản trị",
    items: [
      { to: "/employees", label: "Nhân viên", icon: UserCog },
      { to: "/audit-logs", label: "Nhật ký", icon: ScrollText, adminOnly: true },
      { to: "/settings", label: "Cài đặt", icon: Settings },
    ],
  },
];
