import { Suspense } from "react";
import { Navigate, Outlet, useLocation, useNavigate } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/api";
import { useAuthStore } from "@/stores/auth-store";
import { Spinner } from "@/components/ui";
import { TitleBar } from "./TitleBar";
import { Sidebar } from "./Sidebar";

/** Frame shared by every signed-in page: title bar, sidebar and the routed content. */
export function AppShell() {
  const token = useAuthStore((s) => s.token);
  const clear = useAuthStore((s) => s.clear);
  const location = useLocation();
  const navigate = useNavigate();
  const qc = useQueryClient();

  if (!token) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  const logout = () => {
    void api.auth
      .logout()
      .catch(() => undefined)
      .finally(() => {
        clear();
        qc.clear();
        void navigate("/login", { replace: true });
      });
  };

  return (
    <div className="relative flex h-full flex-col">
      <TitleBar />
      <div className="flex min-h-0 flex-1 gap-1 p-2">
        <Sidebar onLogout={logout} />
        <main id="main" className="min-w-0 flex-1" tabIndex={-1}>
          {/* Keyed by path so each page change replays the enter animation. */}
          <div key={location.pathname} className="h-full animate-enter">
            <Suspense fallback={<Spinner />}>
              <Outlet />
            </Suspense>
          </div>
        </main>
      </div>
    </div>
  );
}
