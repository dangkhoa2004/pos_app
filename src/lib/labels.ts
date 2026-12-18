import type { AuditAction, DiscountType, PaymentMethod, TableStatus } from "@/api/types";
import type { Tone } from "@/components/ui/primitives";

export const PAYMENT_METHODS: Record<PaymentMethod, string> = {
  cash: "Tiền mặt",
  card: "Thẻ / Chuyển khoản",
  momo: "MoMo",
  zalo: "ZaloPay",
  vnpay: "VNPay",
};

export const TABLE_STATUS: Record<TableStatus, { label: string; tone: Tone }> = {
  available: { label: "Trống", tone: "success" },
  occupied: { label: "Có khách", tone: "warning" },
  reserved: { label: "Đã đặt", tone: "info" },
};

export const DISCOUNT_TYPES: Record<DiscountType, string> = {
  percent: "Phần trăm (%)",
  amount: "Số tiền (₫)",
};

export const AUDIT_ACTIONS: Record<AuditAction, { label: string; tone: Tone }> = {
  INSERT: { label: "Thêm", tone: "success" },
  UPDATE: { label: "Sửa", tone: "info" },
  DELETE: { label: "Xóa", tone: "danger" },
  LOGIN: { label: "Đăng nhập", tone: "neutral" },
  LOGOUT: { label: "Đăng xuất", tone: "neutral" },
};

export const TABLE_NAMES: Record<string, string> = {
  products: "Sản phẩm",
  categories: "Danh mục",
  customers: "Khách hàng",
  employees: "Nhân viên",
  invoices: "Hóa đơn",
  stock_in: "Nhập kho",
  stock_out: "Xuất kho",
  tables: "Bàn",
  discounts: "Khuyến mãi",
  settings: "Cấu hình",
  user_sessions: "Phiên đăng nhập",
};

/** Products at or under this quantity are "sắp hết hàng" (matches the API's report). */
export const LOW_STOCK = 10;
