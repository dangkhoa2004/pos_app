import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus } from "lucide-react";
import { api } from "@/api";
import type { Employee, EmployeeInput } from "@/api/types";
import {
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  Field,
  FormDialog,
  Input,
  Page,
  PageHeader,
  RowActions,
  Select,
  type Column,
} from "@/components/ui";
import { saveWith, useCrudMutations } from "@/hooks/use-crud";
import { useDialogState } from "@/hooks/use-dialog-state";
import { useEmployees, useRoles } from "@/hooks/use-lookups";
import { initials } from "@/lib/format";
import { isAdmin, useAuthStore, useIsAdmin } from "@/stores/auth-store";

function schemaFor(creating: boolean) {
  return z.object({
    name: z.string().trim().min(1, "Nhập họ tên").max(100),
    username: z
      .string()
      .trim()
      .min(1, "Nhập tên đăng nhập")
      .max(50)
      .regex(/^\S+$/, "Không có khoảng trắng"),
    password: creating
      ? z.string().min(6, "Ít nhất 6 ký tự")
      : z.union([z.literal(""), z.string().min(6, "Ít nhất 6 ký tự")]),
    roleId: z.string(),
    phone: z
      .string()
      .trim()
      .regex(/^[\d\s+.-]*$/, "Chỉ gồm chữ số")
      .max(20),
    email: z.union([z.literal(""), z.email("Email không hợp lệ")]),
  });
}

export function EmployeesPage() {
  const list = useEmployees();
  const admin = useIsAdmin();
  const me = useAuthStore((s) => s.employee);
  const dialogs = useDialogState<Employee>();
  const mutations = useCrudMutations(api.employees, { key: "employees", noun: "nhân viên" });

  const columns: Column<Employee>[] = [
    {
      key: "name",
      header: "Nhân viên",
      cell: (e) => (
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/20 text-xs font-semibold text-primary">
            {initials(e.name)}
          </div>
          <div>
            <p className="font-medium">
              {e.name}
              {e.id === me?.id ? <span className="ml-2 text-xs text-text-muted">(bạn)</span> : null}
            </p>
            <p className="text-xs text-text-muted">@{e.username}</p>
          </div>
        </div>
      ),
    },
    {
      key: "role",
      header: "Chức vụ",
      cell: (e) => <Badge tone={isAdmin(e) ? "info" : "neutral"}>{e.roleName ?? "—"}</Badge>,
    },
    { key: "phone", header: "Điện thoại", cell: (e) => e.phone ?? "—" },
    { key: "email", header: "Email", cell: (e) => e.email ?? "—" },
    ...(admin
      ? [
          {
            key: "actions",
            header: "",
            align: "right" as const,
            cell: (e: Employee) => (
              <RowActions
                onEdit={() => dialogs.openEdit(e)}
                {...(e.id !== me?.id ? { onDelete: () => dialogs.askDelete(e) } : {})}
              />
            ),
          },
        ]
      : []),
  ];

  return (
    <Page>
      <PageHeader
        title="Nhân viên"
        subtitle={
          admin
            ? "Tài khoản đăng nhập và phân quyền"
            : "Chỉ quản trị viên được thêm hoặc sửa nhân viên"
        }
        actions={
          admin ? (
            <Button variant="primary" onClick={dialogs.openCreate}>
              <Plus size={16} aria-hidden="true" /> Thêm nhân viên
            </Button>
          ) : null
        }
      />
      <DataTable
        columns={columns}
        rows={list.data?.items}
        rowKey={(e) => e.id}
        loading={list.isLoading}
        {...(admin ? { onRowClick: dialogs.openEdit } : {})}
      />
      <EmployeeForm
        open={dialogs.formOpen}
        employee={dialogs.editing ?? null}
        onClose={dialogs.closeForm}
        onSave={(input) => saveWith(mutations, dialogs.editing?.id ?? null, input)}
      />
      <ConfirmDialog
        open={dialogs.deleting !== null}
        onOpenChange={(o) => !o && dialogs.closeDelete()}
        title="Xóa nhân viên?"
        description={`Tài khoản ${dialogs.deleting?.username ?? ""} sẽ bị xóa. Nhân viên đã lập hóa đơn thì không xóa được.`}
        loading={mutations.remove.isPending}
        onConfirm={() => {
          if (dialogs.deleting)
            mutations.remove.mutate(dialogs.deleting.id, { onSuccess: dialogs.closeDelete });
        }}
      />
    </Page>
  );
}

function EmployeeForm({
  open,
  employee,
  onClose,
  onSave,
}: {
  open: boolean;
  employee: Employee | null;
  onClose: () => void;
  onSave: (input: EmployeeInput) => Promise<unknown>;
}) {
  const roles = useRoles();
  const form = useForm({
    resolver: zodResolver(schemaFor(employee === null)),
    values: {
      name: employee?.name ?? "",
      username: employee?.username ?? "",
      password: "",
      roleId:
        employee?.roleId?.toString() ??
        roles.data?.items.find((r) => r.name !== "Admin")?.id.toString() ??
        "",
      phone: employee?.phone ?? "",
      email: employee?.email ?? "",
    },
  });
  const { errors, isSubmitting } = form.formState;
  const submit = form.handleSubmit(async (v) => {
    await onSave({
      name: v.name,
      username: v.username,
      ...(v.password ? { password: v.password } : {}),
      roleId: v.roleId ? Number(v.roleId) : null,
      phone: v.phone || null,
      email: v.email || null,
    }).then(onClose, () => undefined);
  });
  return (
    <FormDialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={employee ? "Sửa nhân viên" : "Thêm nhân viên"}
      onSubmit={(e) => void submit(e)}
      submitting={isSubmitting}
    >
      <Field label="Họ tên" error={errors.name?.message}>
        <Input autoFocus {...form.register("name")} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Tên đăng nhập" error={errors.username?.message}>
          <Input autoComplete="off" {...form.register("username")} />
        </Field>
        <Field
          label={employee ? "Mật khẩu mới" : "Mật khẩu"}
          error={errors.password?.message}
          hint={employee ? "Để trống để giữ mật khẩu cũ" : undefined}
        >
          <Input type="password" autoComplete="new-password" {...form.register("password")} />
        </Field>
        <Field label="Chức vụ">
          <Select {...form.register("roleId")}>
            {roles.data?.items.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Số điện thoại" error={errors.phone?.message}>
          <Input inputMode="tel" {...form.register("phone")} />
        </Field>
      </div>
      <Field label="Email" error={errors.email?.message}>
        <Input type="email" {...form.register("email")} />
      </Field>
    </FormDialog>
  );
}
