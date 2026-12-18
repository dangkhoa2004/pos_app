import { useQuery } from "@tanstack/react-query";
import { api } from "@/api";

/** Small lists used by forms and filters on several pages. */

export function useCategories() {
  return useQuery({ queryKey: ["categories"], queryFn: () => api.categories.list() });
}

export function useAllCustomers() {
  return useQuery({
    queryKey: ["customers", "all"],
    queryFn: () => api.customers.list({ pageSize: 200 }),
  });
}

export function useTables() {
  return useQuery({ queryKey: ["tables"], queryFn: () => api.tables.list() });
}

export function useRoles() {
  return useQuery({ queryKey: ["roles"], queryFn: () => api.system.roles(), staleTime: Infinity });
}

export function useEmployees() {
  return useQuery({ queryKey: ["employees"], queryFn: () => api.employees.list() });
}

export function useSettings() {
  return useQuery({ queryKey: ["settings"], queryFn: () => api.settings.get() });
}

export function useDiscounts() {
  return useQuery({ queryKey: ["discounts"], queryFn: () => api.discounts.list() });
}
