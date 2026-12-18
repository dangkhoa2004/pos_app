import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Download, ShieldAlert } from "lucide-react";
import { api } from "@/api";
import type { AuditAction, AuditLog } from "@/api/types";
import {
  Badge,
  Button,
  Card,
  DataTable,
  DateRange,
  Dialog,
  EmptyState,
  Page,
  PageHeader,
  Pagination,
  Select,
  type Column,
} from "@/components/ui";
import { formatDateTime } from "@/lib/format";
import { AUDIT_ACTIONS, TABLE_NAMES } from "@/lib/labels";
import { useIsAdmin } from "@/stores/auth-store";
import { toLogLine } from "@/lib/audit";

const PAGE_SIZE = 30;

function pretty(json: string | null): string {
  if (!json) return "—";
  try {
    return JSON.stringify(JSON.parse(json), null, 2);
  } catch {
    return json;
  }
}

export function AuditLogsPage() {
  const admin = useIsAdmin();
  const [action, setAction] = useState("");
  const [table, setTable] = useState("");
  const [range, setRange] = useState({ from: "", to: "" });
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<AuditLog | null>(null);
  const query = {
    page,
    pageSize: PAGE_SIZE,
    ...(action ? { actionType: action as AuditAction } : {}),
    ...(table ? { tableName: table } : {}),
    ...(range.from ? { from: range.from } : {}),
    ...(range.to ? { to: range.to } : {}),
  };
  const list = useQuery({
    queryKey: ["audit", query],
    queryFn: () => api.system.auditLogs(query),
    placeholderData: keepPreviousData,
    enabled: admin,
  });

  if (!admin) {
    return (
      <Page>
        <Card>
          <EmptyState icon={<ShieldAlert size={20} />} title="Chỉ dành cho quản trị viên" />
        </Card>
      </Page>
    );
  }

  const exportLog = () => {
    const text = (list.data?.items ?? []).map(toLogLine).join("\n");
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `audit-${new Date().toISOString().slice(0, 10)}.log`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const columns: Column<AuditLog>[] = [
    { key: "time", header: "Thời gian", cell: (l) => formatDateTime(l.actionTime) },
    {
      key: "action",
      header: "Thao tác",
      cell: (l) => (
        <Badge tone={AUDIT_ACTIONS[l.actionType].tone}>{AUDIT_ACTIONS[l.actionType].label}</Badge>
      ),
    },
    {
      key: "table",
      header: "Đối tượng",
      cell: (l) => (
        <span>
          {TABLE_NAMES[l.tableName ?? ""] ?? l.tableName ?? "—"}
          {l.recordId ? <span className="text-text-muted"> #{l.recordId}</span> : null}
        </span>
      ),
    },
    { key: "employee", header: "Nhân viên", cell: (l) => l.employeeName ?? "—" },
  ];

  return (
    <Page>
      <PageHeader
        title="Nhật ký thao tác"
        subtitle="Ai đã thêm, sửa, xóa gì và khi nào"
        actions={
          <Button onClick={exportLog} disabled={!list.data?.items.length}>
            <Download size={15} aria-hidden="true" /> Xuất file .log
          </Button>
        }
      />
      <div className="flex flex-wrap items-center gap-3">
        <Select
          aria-label="Thao tác"
          value={action}
          onChange={(e) => {
            setAction(e.target.value);
            setPage(1);
          }}
          className="w-44"
        >
          <option value="">Mọi thao tác</option>
          {(Object.keys(AUDIT_ACTIONS) as AuditAction[]).map((a) => (
            <option key={a} value={a}>
              {AUDIT_ACTIONS[a].label}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Đối tượng"
          value={table}
          onChange={(e) => {
            setTable(e.target.value);
            setPage(1);
          }}
          className="w-48"
        >
          <option value="">Mọi đối tượng</option>
          {Object.entries(TABLE_NAMES).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </Select>
        <DateRange
          from={range.from}
          to={range.to}
          onChange={(r) => {
            setRange(r);
            setPage(1);
          }}
        />
      </div>
      <DataTable
        columns={columns}
        rows={list.data?.items}
        rowKey={(l) => l.id}
        loading={list.isLoading}
        onRowClick={setOpen}
        emptyTitle="Không có thao tác nào"
      />
      <Pagination
        page={page}
        pageSize={PAGE_SIZE}
        total={list.data?.total ?? 0}
        onPageChange={setPage}
      />
      <Dialog
        open={open !== null}
        onOpenChange={(o) => !o && setOpen(null)}
        title={
          open
            ? `${AUDIT_ACTIONS[open.actionType].label} · ${TABLE_NAMES[open.tableName ?? ""] ?? open.tableName ?? ""}`
            : ""
        }
        description={
          open ? `${formatDateTime(open.actionTime)} · ${open.employeeName ?? ""}` : undefined
        }
        size="lg"
      >
        {open ? (
          <div className="grid grid-cols-2 gap-3">
            {[
              ["Trước", open.oldData],
              ["Sau", open.newData],
            ].map(([label, data]) => (
              <div key={label} className="min-w-0">
                <p className="mb-1.5 text-xs font-medium text-text-secondary">{label}</p>
                <pre className="glass-chip max-h-96 overflow-auto rounded-xl p-3 text-xs whitespace-pre-wrap text-text-primary select-text">
                  {pretty(data ?? null)}
                </pre>
              </div>
            ))}
          </div>
        ) : null}
      </Dialog>
    </Page>
  );
}
