import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ReportSummary } from "@/api/types";
import { formatDate, formatMoney } from "@/lib/format";
import { fillDays } from "@/lib/report";

const compact = new Intl.NumberFormat("vi-VN", { notation: "compact", maximumFractionDigits: 1 });

export function RevenueChart({ summary }: { summary: ReportSummary }) {
  const data = fillDays(summary);
  return (
    <div className="h-64" role="img" aria-label="Doanh thu theo ngày">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barCategoryGap={2}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis
            dataKey="date"
            tickFormatter={(d: string) => d.slice(8, 10) + "/" + d.slice(5, 7)}
            tick={{ fill: "var(--text-muted)", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            minTickGap={16}
          />
          <YAxis
            tickFormatter={(v: number) => compact.format(v)}
            tick={{ fill: "var(--text-muted)", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            width={48}
          />
          <Tooltip
            cursor={{ fill: "var(--surface)" }}
            content={({ active, payload }) => {
              const row = payload?.[0]?.payload as (typeof data)[number] | undefined;
              if (!active || !row) return null;
              return (
                <div className="glass-strong rounded-xl px-3 py-2 text-xs">
                  <p className="font-medium text-text-primary">{formatDate(row.date)}</p>
                  <p className="text-text-secondary">
                    Doanh thu: <span className="text-text-primary">{formatMoney(row.revenue)}</span>
                  </p>
                  <p className="text-text-secondary">
                    Hóa đơn: <span className="text-text-primary">{row.invoices}</span>
                  </p>
                </div>
              );
            }}
          />
          <Bar dataKey="revenue" fill="var(--primary)" radius={[4, 4, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
