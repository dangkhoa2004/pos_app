import { useState, type SyntheticEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { Database, Eye, EyeOff, LogIn } from "lucide-react";
import { api } from "@/api";
import { useAuthStore } from "@/stores/auth-store";
import { Button, Card, Field, Input } from "@/components/ui";
import { TitleBar } from "@/components/layout/TitleBar";
import { APP_NAME } from "@/lib/platform";
import posIcon from "@/assets/pos-icon.png";

export function LoginPage() {
  const token = useAuthStore((s) => s.token);
  const signIn = useAuthStore((s) => s.signIn);
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const health = useQuery({
    queryKey: ["health"],
    queryFn: () => api.system.health(),
    refetchInterval: 5000,
  });

  if (token) return <Navigate to="/" replace />;

  const submit = async (e: SyntheticEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError("Hãy nhập tên đăng nhập và mật khẩu");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await api.auth.login(username.trim(), password);
      signIn(result.token, result.employee);
      const from = (location.state as { from?: string } | null)?.from;
      void navigate(from && from !== "/login" ? from : "/", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đăng nhập thất bại");
    } finally {
      setBusy(false);
    }
  };

  const dbOk = health.data?.database === "ok";
  const status = health.isError
    ? { tone: "text-danger", text: "Không kết nối được máy chủ API" }
    : health.data && !dbOk
      ? { tone: "text-warning", text: "API đang chạy nhưng chưa kết nối được MySQL (XAMPP)" }
      : dbOk
        ? { tone: "text-success", text: "Đã kết nối cơ sở dữ liệu pos_app" }
        : { tone: "text-text-muted", text: "Đang kiểm tra kết nối…" };

  return (
    <div className="flex h-full flex-col">
      <TitleBar />
      <div className="flex flex-1 items-center justify-center p-6">
        <Card className="animate-enter w-full max-w-sm p-8!">
          <div className="mb-6 flex flex-col items-center gap-3 text-center">
            <img src={posIcon} alt="" className="h-14 w-14" draggable={false} />
            <div>
              <h1 className="text-xl font-semibold text-text-primary">{APP_NAME}</h1>
              <p className="text-sm text-text-secondary">Đăng nhập để bắt đầu bán hàng</p>
            </div>
          </div>
          <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
            <Field label="Tên đăng nhập">
              <Input
                autoFocus
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </Field>
            <Field label="Mật khẩu">
              <div className="relative">
                <Input
                  type={show ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pr-10"
                />
                <button
                  type="button"
                  aria-label={show ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  onClick={() => setShow((v) => !v)}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 p-1 text-text-muted hover:text-text-primary"
                >
                  {show ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </Field>
            {error ? (
              <p role="alert" className="text-sm text-danger">
                {error}
              </p>
            ) : null}
            <Button type="submit" variant="primary" size="lg" loading={busy} className="w-full">
              {!busy ? <LogIn size={16} aria-hidden="true" /> : null}
              Đăng nhập
            </Button>
          </form>
          <p className={`mt-6 flex items-center justify-center gap-2 text-xs ${status.tone}`}>
            <Database size={13} aria-hidden="true" />
            {status.text}
          </p>
        </Card>
      </div>
    </div>
  );
}
