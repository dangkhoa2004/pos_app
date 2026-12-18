import { lazy } from "react";
import { createBrowserRouter, createMemoryRouter, type RouteObject } from "react-router";
import { AppShell } from "@/components/layout/AppShell";
import { LoginPage } from "@/pages/login/LoginPage";
import { NotFoundPage } from "@/pages/NotFoundPage";

// Each page is its own chunk, loaded when first opened.
const page = <K extends string>(load: () => Promise<Record<K, React.ComponentType>>, name: K) =>
  lazy(() => load().then((m) => ({ default: m[name] })));

const DashboardPage = page(() => import("@/pages/dashboard/DashboardPage"), "DashboardPage");
const PosPage = page(() => import("@/pages/pos/PosPage"), "PosPage");
const InvoicesPage = page(() => import("@/pages/invoices/InvoicesPage"), "InvoicesPage");
const ProductsPage = page(() => import("@/pages/products/ProductsPage"), "ProductsPage");
const CategoriesPage = page(() => import("@/pages/categories/CategoriesPage"), "CategoriesPage");
const StockPage = page(() => import("@/pages/stock/StockPage"), "StockPage");
const CustomersPage = page(() => import("@/pages/customers/CustomersPage"), "CustomersPage");
const DiscountsPage = page(() => import("@/pages/discounts/DiscountsPage"), "DiscountsPage");
const TablesPage = page(() => import("@/pages/tables/TablesPage"), "TablesPage");
const EmployeesPage = page(() => import("@/pages/employees/EmployeesPage"), "EmployeesPage");
const AuditLogsPage = page(() => import("@/pages/audit-logs/AuditLogsPage"), "AuditLogsPage");
const SettingsPage = page(() => import("@/pages/settings/SettingsPage"), "SettingsPage");

export const appRoutes: RouteObject[] = [
  { path: "/login", element: <LoginPage /> },
  {
    element: <AppShell />,
    children: [
      { path: "/", element: <DashboardPage /> },
      { path: "/pos", element: <PosPage /> },
      { path: "/invoices", element: <InvoicesPage /> },
      { path: "/products", element: <ProductsPage /> },
      { path: "/categories", element: <CategoriesPage /> },
      { path: "/stock", element: <StockPage /> },
      { path: "/customers", element: <CustomersPage /> },
      { path: "/discounts", element: <DiscountsPage /> },
      { path: "/tables", element: <TablesPage /> },
      { path: "/employees", element: <EmployeesPage /> },
      { path: "/audit-logs", element: <AuditLogsPage /> },
      { path: "/settings", element: <SettingsPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];

export function createAppRouter() {
  return createBrowserRouter(appRoutes);
}

/** Router for tests: starts at a given path with in-memory history. */
export function createTestRouter(initialEntries: string[] = ["/"]) {
  return createMemoryRouter(appRoutes, { initialEntries });
}
