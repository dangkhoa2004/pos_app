import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DataTable, type Column } from "@/components/ui";

interface Row {
  id: number;
  name: string;
}
const columns: Column<Row>[] = [{ key: "name", header: "Tên", cell: (r) => r.name }];

describe("DataTable", () => {
  it("renders rows and reports clicks", async () => {
    const onRowClick = vi.fn();
    render(
      <DataTable
        columns={columns}
        rows={[{ id: 1, name: "Cà phê" }]}
        rowKey={(r) => r.id}
        onRowClick={onRowClick}
      />,
    );
    expect(screen.getByRole("columnheader", { name: "Tên" })).toBeInTheDocument();
    await userEvent.click(screen.getByText("Cà phê"));
    expect(onRowClick).toHaveBeenCalledWith({ id: 1, name: "Cà phê" });
  });

  it("shows the empty state", () => {
    render(<DataTable columns={columns} rows={[]} rowKey={(r) => r.id} emptyTitle="Chưa có gì" />);
    expect(screen.getByText("Chưa có gì")).toBeInTheDocument();
  });
});
