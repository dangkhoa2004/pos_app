import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Employee } from "@/api/types";

interface AuthState {
  token: string | null;
  employee: Employee | null;
  signIn: (token: string, employee: Employee) => void;
  setEmployee: (employee: Employee) => void;
  clear: () => void;
}

/** The signed-in employee and their API token, kept across restarts. */
export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      employee: null,
      signIn: (token, employee) => set({ token, employee }),
      setEmployee: (employee) => set({ employee }),
      clear: () => set({ token: null, employee: null }),
    }),
    { name: "pos-auth" },
  ),
);

export function isAdmin(employee: Employee | null | undefined): boolean {
  return employee?.roleName?.toLowerCase() === "admin";
}

/** True when the signed-in employee has the Admin role. */
export function useIsAdmin(): boolean {
  return useAuthStore((s) => isAdmin(s.employee));
}
