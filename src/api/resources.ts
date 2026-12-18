import type { HttpClient } from "./http";
import type {
  AuditLog,
  AuditQuery,
  CartLine,
  CartQuote,
  Category,
  CategoryInput,
  CheckoutRequest,
  CheckoutResponse,
  Customer,
  CustomerInput,
  DiningTable,
  DiningTableInput,
  Discount,
  DiscountInput,
  Employee,
  EmployeeInput,
  Health,
  Invoice,
  InvoiceDetail,
  InvoiceQuery,
  ListResponse,
  LoginResponse,
  PageParams,
  Product,
  ProductInput,
  ProductQuery,
  ReportSummary,
  Role,
  Settings,
  StockInput,
  StockMovement,
  StockQuery,
} from "./types";

/**
 * A REST collection: `GET /path`, `GET/PUT/DELETE /path/:id`, `POST /path`.
 * Resource classes extend it and add their own endpoints.
 */
export class CrudResource<T, Input, Query extends object = PageParams> {
  constructor(
    protected readonly http: HttpClient,
    readonly path: string,
  ) {}

  list(query?: Query): Promise<ListResponse<T>> {
    return this.http.get(this.path, query);
  }

  get(id: number): Promise<T> {
    return this.http.get(`${this.path}/${id}`);
  }

  create(input: Input): Promise<T> {
    return this.http.post(this.path, input);
  }

  update(id: number, input: Input): Promise<T> {
    return this.http.put(`${this.path}/${id}`, input);
  }

  remove(id: number): Promise<void> {
    return this.http.delete(`${this.path}/${id}`);
  }
}

export class AuthApi {
  constructor(private readonly http: HttpClient) {}

  login(username: string, password: string): Promise<LoginResponse> {
    return this.http.post("/auth/login", { username, password });
  }

  logout(): Promise<void> {
    return this.http.post("/auth/logout");
  }

  me(): Promise<Employee> {
    return this.http.get("/auth/me");
  }

  changePassword(currentPassword: string, newPassword: string): Promise<void> {
    return this.http.put("/auth/password", { currentPassword, newPassword });
  }
}

export class ProductApi extends CrudResource<Product, ProductInput, ProductQuery> {
  byBarcode(code: string): Promise<Product> {
    return this.http.get(`${this.path}/barcode/${encodeURIComponent(code)}`);
  }

  /** Uploads an image file and returns the name to store as `imagePath`. */
  async uploadImage(file: File): Promise<string> {
    const form = new FormData();
    form.append("file", file);
    const result = await this.http.upload<{ imagePath: string }>(`${this.path}/images`, form);
    return result.imagePath;
  }
}

export class StockApi {
  constructor(private readonly http: HttpClient) {}

  list(query?: StockQuery): Promise<ListResponse<StockMovement>> {
    return this.http.get("/stock", query);
  }

  record(kind: "in" | "out", input: StockInput): Promise<Product> {
    return this.http.post(`/stock/${kind}`, input);
  }
}

export class DiscountApi extends CrudResource<Discount, DiscountInput> {
  /** A code usable right now; rejects with the reason when it is not. */
  byCode(code: string): Promise<Discount> {
    return this.http.get(`${this.path}/code/${encodeURIComponent(code)}`);
  }
}

export class InvoiceApi {
  constructor(private readonly http: HttpClient) {}

  list(query?: InvoiceQuery): Promise<ListResponse<Invoice>> {
    return this.http.get("/invoices", query);
  }

  get(id: number): Promise<InvoiceDetail> {
    return this.http.get(`/invoices/${id}`);
  }

  quote(items: CartLine[], discountCode?: string | null): Promise<CartQuote> {
    return this.http.post("/cart/quote", { items, discountCode });
  }

  checkout(request: CheckoutRequest): Promise<CheckoutResponse> {
    return this.http.post("/invoices", request);
  }

  /** Cancels the invoice; with `restock` the goods return to stock. */
  refund(id: number, restock: boolean): Promise<void> {
    return this.http.delete(`/invoices/${id}`, { restock });
  }
}

export class SettingsApi {
  constructor(private readonly http: HttpClient) {}

  get(): Promise<Settings> {
    return this.http.get("/settings");
  }

  update(input: Settings): Promise<Settings> {
    return this.http.put("/settings", input);
  }
}

export class SystemApi {
  constructor(private readonly http: HttpClient) {}

  health(): Promise<Health> {
    return this.http.get("/health");
  }

  roles(): Promise<ListResponse<Role>> {
    return this.http.get("/roles");
  }

  auditLogs(query?: AuditQuery): Promise<ListResponse<AuditLog>> {
    return this.http.get("/audit-logs", query);
  }

  report(from?: string, to?: string): Promise<ReportSummary> {
    return this.http.get("/reports/summary", { from, to });
  }
}

/** Every API resource, built around one HTTP client. */
export function createApi(http: HttpClient) {
  return {
    auth: new AuthApi(http),
    categories: new CrudResource<Category, CategoryInput>(http, "/categories"),
    products: new ProductApi(http, "/products"),
    stock: new StockApi(http),
    customers: new CrudResource<Customer, CustomerInput>(http, "/customers"),
    employees: new CrudResource<Employee, EmployeeInput>(http, "/employees"),
    tables: new CrudResource<DiningTable, DiningTableInput>(http, "/tables"),
    discounts: new DiscountApi(http, "/discounts"),
    invoices: new InvoiceApi(http),
    settings: new SettingsApi(http),
    system: new SystemApi(http),
  };
}

export type Api = ReturnType<typeof createApi>;
