import type { AuditLog } from "@/api/types";

/** One line per entry, for the .log export (as the old Java "terminal" did). */
export function toLogLine(l: AuditLog): string {
  return [
    l.actionTime ?? "",
    l.actionType,
    l.tableName ?? "",
    l.recordId ?? "",
    l.employeeName ?? `#${l.employeeId ?? "?"}`,
    l.newData ?? l.oldData ?? "",
  ].join("\t");
}
