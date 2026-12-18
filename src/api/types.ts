/** Shapes returned by the REST API (server/src/models). Money is a plain number in VND. */

export interface ListResponse<T> {
  items: T[];
  total: number;
}

export interface PageParams {
  q?: string;
  page?: number;
  pageSize?: number;
}

export interface Role {
  id: number;
  name: string;
}

export interface Employee {
  id: number;
  name: string;
  username: string;
  roleId: number | null;
  roleName: string | null;
  phone: string | null;
  email: string | null;
}

export interface EmployeeInput {
  name: string;
  username: string;
  password?: string;
  roleId: number | null;
  phone?: string | null;
  email?: string | null;
}

export interface LoginResponse {
  token: string;
  employee: Employee;
}

export interface Category {
  id: number;
  name: string;
  description: string;
  productCount: number;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface CategoryInput {
  name: string;
  description?: string | null;
}

export interface Product {
  id: number;
  barcode: string | null;
  name: string;
  price: number;
  quantity: number;
  imagePath: string | null;
  categoryId: number | null;
  categoryName: string | null;
  createdAt: string | null;
  version: number;
}

export interface ProductInput {
  barcode?: string | null;
  name: string;
  price: number;
  quantity: number;
  imagePath?: string | null;
  categoryId?: number | null;
  version?: number;
}

export interface ProductQuery extends PageParams {
  categoryId?: number;
  maxQuantity?: number;
}

export type StockKind = "in" | "out";

export interface StockMovement {
  id: number;
  kind: StockKind;
  productId: number | null;
  productName: string | null;
  quantity: number;
  note: string | null;
  createdAt: string | null;
}

export interface StockInput {
  productId: number;
  quantity: number;
  note?: string | null;
}

export interface StockQuery {
  kind?: StockKind;
  productId?: number;
  page?: number;
  pageSize?: number;
}

export interface Customer {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  version: number;
  invoiceCount: number;
  totalSpent: number;
}

export interface CustomerInput {
  name: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  version?: number;
}

export type TableStatus = "available" | "occupied" | "reserved";

export interface DiningTable {
  id: number;
  name: string;
  status: TableStatus;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface DiningTableInput {
  name: string;
  status: TableStatus;
}

export type DiscountType = "percent" | "amount";

export interface Discount {
  id: number;
  code: string;
  description: string | null;
  discountType: DiscountType;
  value: number;
  startDate: string | null;
  endDate: string | null;
  active: boolean;
}

export interface DiscountInput {
  code: string;
  description?: string | null;
  discountType: DiscountType;
  value: number;
  startDate?: string | null;
  endDate?: string | null;
  active: boolean;
}

export type PaymentMethod = "cash" | "card" | "momo" | "zalo" | "vnpay";

export interface Invoice {
  id: number;
  customerId: number | null;
  customerName: string | null;
  employeeId: number | null;
  employeeName: string | null;
  tableId: number | null;
  tableName: string | null;
  discountId: number | null;
  discountCode: string | null;
  total: number;
  itemCount: number;
  paymentMethod: PaymentMethod | null;
  createdAt: string | null;
}

export interface InvoiceItem {
  id: number;
  productId: number | null;
  productName: string | null;
  barcode: string | null;
  quantity: number;
  unitPrice: number;
}

export interface Payment {
  id: number;
  method: PaymentMethod;
  amount: number;
  paidAt: string | null;
  note: string | null;
}

export interface InvoiceDetail extends Invoice {
  code: string;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  items: InvoiceItem[];
  payments: Payment[];
}

export interface InvoiceQuery extends PageParams {
  from?: string;
  to?: string;
  employeeId?: number;
  customerId?: number;
}

export interface CartLine {
  productId: number;
  quantity: number;
  unitPrice?: number;
}

export interface CartQuote {
  subtotal: number;
  discountAmount: number;
  taxRate: number;
  taxAmount: number;
  total: number;
  discount: Discount | null;
}

export interface CheckoutRequest {
  customerId?: number | null;
  tableId?: number | null;
  discountCode?: string | null;
  items: CartLine[];
  paymentMethod: PaymentMethod;
  amountReceived: number;
  note?: string | null;
}

export interface CheckoutResponse {
  invoice: InvoiceDetail;
  change: number;
}

export interface Settings {
  storeName: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  logoPath: string | null;
  taxRate: number;
  currency: string;
  invoicePrefix: string;
  printerName: string | null;
  defaultLanguage: string;
  backupPath: string | null;
  updatedAt?: string | null;
}

export type AuditAction = "INSERT" | "UPDATE" | "DELETE" | "LOGIN" | "LOGOUT";

export interface AuditLog {
  id: number;
  employeeId: number | null;
  employeeName: string | null;
  actionType: AuditAction;
  tableName: string | null;
  recordId: number | null;
  actionTime: string | null;
  oldData: string | null;
  newData: string | null;
}

export interface AuditQuery {
  actionType?: AuditAction;
  tableName?: string;
  employeeId?: number;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}

export interface ReportSummary {
  from: string;
  to: string;
  revenue: number;
  invoiceCount: number;
  averageOrder: number;
  itemsSold: number;
  customerCount: number;
  productCount: number;
  lowStockCount: number;
  revenueByDay: { date: string; revenue: number; invoices: number }[];
  topProducts: { productId: number; name: string; quantity: number; revenue: number }[];
  revenueByCategory: { name: string; revenue: number }[];
  paymentMethods: { method: PaymentMethod; amount: number; count: number }[];
}

export interface Health {
  status: string;
  version: string;
  database: string;
}
