import { useState, type SyntheticEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Database, KeyRound, Store } from "lucide-react";
import { api, API_ORIGIN } from "@/api";
import type { Settings } from "@/api/types";
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  Page,
  PageHeader,
  Skeleton,
  Textarea,
} from "@/components/ui";
import { useSettings } from "@/hooks/use-lookups";
import { useIsAdmin } from "@/stores/auth-store";
import { toast } from "@/stores/toast-store";

const schema = z.object({
  storeName: z.string().trim().min(1, "Nhập tên cửa hàng").max(100),
  address: z.string().trim(),
  phone: z.string().trim().max(20),
  email: z.union([z.literal(""), z.email("Email không hợp lệ")]),
  taxRate: z.number({ error: "Nhập thuế" }).min(0, "Từ 0").max(100, "Tối đa 100"),
  currency: z.string().trim().min(1).max(10),
  invoicePrefix: z.string().trim().max(20),
  printerName: z.string().trim(),
  defaultLanguage: z.string().trim().min(1).max(10),
  backupPath: z.string().trim(),
});

export function SettingsPage() {
  const admin = useIsAdmin();
  return (
    <Page className="max-w-4xl">
      <PageHeader title="Cài đặt" subtitle="Thông tin cửa hàng, hóa đơn và tài khoản" />
      <StoreSettings readOnly={!admin} />
      <PasswordCard />
      <ConnectionCard />
    </Page>
  );
}

function SectionTitle({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-text-primary">
      <span className="text-primary">{icon}</span>
      {children}
    </h2>
  );
}

function StoreSettings({ readOnly }: { readOnly: boolean }) {
  const settings = useSettings();
  const qc = useQueryClient();
  const s = settings.data;
  const form = useForm({
    resolver: zodResolver(schema),
    values: s
      ? {
          storeName: s.storeName,
          address: s.address ?? "",
          phone: s.phone ?? "",
          email: s.email ?? "",
          taxRate: s.taxRate,
          currency: s.currency,
          invoicePrefix: s.invoicePrefix,
          printerName: s.printerName ?? "",
          defaultLanguage: s.defaultLanguage,
          backupPath: s.backupPath ?? "",
        }
      : undefined,
  });
  const save = useMutation({
    mutationFn: (input: Settings) => api.settings.update(input),
    onSuccess: (next) => {
      qc.setQueryData(["settings"], next);
      void qc.invalidateQueries({ queryKey: ["quote"] });
      toast.success("Đã lưu cài đặt");
    },
    onError: toast.error,
  });
  const { errors, isDirty } = form.formState;
  const submit = form.handleSubmit((v) =>
    save.mutate({
      ...v,
      address: v.address || null,
      phone: v.phone || null,
      email: v.email || null,
      printerName: v.printerName || null,
      backupPath: v.backupPath || null,
      logoPath: s?.logoPath ?? null,
    }),
  );

  if (!s) return <Skeleton className="h-96 rounded-(--radius-card)" />;
  return (
    <Card>
      <SectionTitle icon={<Store size={16} />}>
        Cửa hàng {readOnly ? <Badge dot={false}>Chỉ quản trị viên được sửa</Badge> : null}
      </SectionTitle>
      <form onSubmit={(e) => void submit(e)} noValidate>
        <fieldset disabled={readOnly} className="grid grid-cols-2 gap-4">
          <Field label="Tên cửa hàng" error={errors.storeName?.message} className="col-span-2">
            <Input {...form.register("storeName")} />
          </Field>
          <Field label="Địa chỉ" className="col-span-2">
            <Textarea className="min-h-14" {...form.register("address")} />
          </Field>
          <Field label="Số điện thoại">
            <Input {...form.register("phone")} />
          </Field>
          <Field label="Email" error={errors.email?.message}>
            <Input type="email" {...form.register("email")} />
          </Field>
          <Field label="Thuế VAT (%)" error={errors.taxRate?.message}>
            <Input
              type="number"
              step="0.1"
              min={0}
              max={100}
              {...form.register("taxRate", { valueAsNumber: true })}
            />
          </Field>
          <Field label="Tiền tệ">
            <Input {...form.register("currency")} />
          </Field>
          <Field label="Tiền tố số hóa đơn" hint="VD: INV- → INV-000012">
            <Input {...form.register("invoicePrefix")} />
          </Field>
          <Field label="Ngôn ngữ">
            <Input {...form.register("defaultLanguage")} />
          </Field>
          <Field label="Tên máy in">
            <Input {...form.register("printerName")} />
          </Field>
          <Field label="Thư mục sao lưu">
            <Input {...form.register("backupPath")} />
          </Field>
        </fieldset>
        {!readOnly ? (
          <div className="mt-5 flex justify-end">
            <Button type="submit" variant="primary" loading={save.isPending} disabled={!isDirty}>
              Lưu cài đặt
            </Button>
          </div>
        ) : null}
      </form>
    </Card>
  );
}

function PasswordCard() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const change = useMutation({
    mutationFn: () => api.auth.changePassword(current, next),
    onSuccess: () => {
      toast.success("Đã đổi mật khẩu");
      setCurrent("");
      setNext("");
      setConfirm("");
    },
    onError: (e) => setError(e.message),
  });
  const submit = (e: SyntheticEvent) => {
    e.preventDefault();
    setError(null);
    if (next.length < 6) return setError("Mật khẩu mới phải có ít nhất 6 ký tự");
    if (next !== confirm) return setError("Mật khẩu nhập lại không khớp");
    change.mutate();
  };
  return (
    <Card>
      <SectionTitle icon={<KeyRound size={16} />}>Đổi mật khẩu</SectionTitle>
      <form onSubmit={submit} className="grid grid-cols-3 gap-4" noValidate>
        <Field label="Mật khẩu hiện tại">
          <Input
            type="password"
            autoComplete="current-password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
          />
        </Field>
        <Field label="Mật khẩu mới">
          <Input
            type="password"
            autoComplete="new-password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
          />
        </Field>
        <Field label="Nhập lại">
          <Input
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </Field>
        <div className="col-span-3 flex items-center justify-end gap-3">
          {error ? (
            <p role="alert" className="mr-auto text-sm text-danger">
              {error}
            </p>
          ) : null}
          <Button type="submit" loading={change.isPending} disabled={!current || !next}>
            Đổi mật khẩu
          </Button>
        </div>
      </form>
    </Card>
  );
}

function ConnectionCard() {
  const health = useQuery({ queryKey: ["health"], queryFn: () => api.system.health() });
  const ok = health.data?.database === "ok";
  return (
    <Card>
      <SectionTitle icon={<Database size={16} />}>Kết nối</SectionTitle>
      <dl className="grid grid-cols-[160px_1fr] gap-y-2 text-sm">
        <dt className="text-text-secondary">Máy chủ API</dt>
        <dd className="font-mono text-text-primary">{API_ORIGIN}/api/v1</dd>
        <dt className="text-text-secondary">Phiên bản API</dt>
        <dd className="text-text-primary">{health.data?.version ?? "—"}</dd>
        <dt className="text-text-secondary">MySQL (pos_app)</dt>
        <dd>
          {health.isLoading ? (
            "…"
          ) : ok ? (
            <Badge tone="success">Đã kết nối</Badge>
          ) : (
            <Badge tone="danger">
              {health.error?.message ?? health.data?.database ?? "Mất kết nối"}
            </Badge>
          )}
        </dd>
      </dl>
    </Card>
  );
}
