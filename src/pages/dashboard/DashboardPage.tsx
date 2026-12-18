import { useState } from "react";
import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Banknote, Package, ReceiptText, ShoppingBag, Users } from "lucide-react";
import { api } from "@/api";
import {
  BarList,
  Button,
  Card,
  DateRange,
  Page,
  PageHeader,
  SegmentedControl,
  Skeleton,
  StatCard,
} from "@/components/ui";
import { daysAgo, formatMoney, formatNumber, toDateInput } from "@/lib/format";
import { LOW_STOCK, PAYMENT_METHODS } from "@/lib/labels";
import { useAuthStore } from "@/stores/auth-store";
import { RevenueChart } from "./RevenueChart";

type Preset = "today" | "7" | "30" | "custom";

function rangeFor(preset: Exclude<Preset, "custom">) {
  const today = new Date();
  const back = preset === "today" ? 0 : Number(preset) - 1;
  return { from: toDateInput(daysAgo(back, today)), to: toDateInput(today) };
}

export function DashboardPage() {
  const employee = useAuthStore((s) => s.employee);
  const [preset, setPreset] = useState<Preset>("7");
  const [range, setRange] = useState(() => rangeFor("7"));
  const report = useQuery({
    queryKey: ["reports", range.from, range.to],
    queryFn: () => api.system.report(range.from, range.to),
  });
  const s = report.data;

  return (
    <Page>
      <PageHeader
        title={`Xin chào, ${employee?.name ?? ""}`}
        subtitle="Tình hình kinh doanh của cửa hàng"
        actions={
          <>
            <SegmentedControl
              label="Khoảng thời gian"
              value={preset}
              onChange={(p) => {
                setPreset(p);
                if (p !== "custom") setRange(rangeFor(p));
              }}
              options={[
                { value: "today", label: "Hôm nay" },
                { value: "7", label: "7 ngày" },
                { value: "30", label: "30 ngày" },
                { value: "custom", label: "Tùy chọn" },
              ]}
            />
            {preset === "custom" ? (
              <DateRange from={range.from} to={range.to} onChange={setRange} />
            ) : null}
          </>
        }
      />

      {report.isError ? (
        <Card className="text-sm text-danger" role="alert">
          {report.error.message}
        </Card>
      ) : null}

      <div className="grid grid-cols-1 gap-(--gap) sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Doanh thu"
          icon={<Banknote size={18} />}
          loading={report.isLoading}
          value={formatMoney(s?.revenue)}
          hint={s ? `TB ${formatMoney(s.averageOrder)} / đơn` : undefined}
        />
        <StatCard
          label="Hóa đơn"
          icon={<ReceiptText size={18} />}
          loading={report.isLoading}
          value={formatNumber(s?.invoiceCount)}
        />
        <StatCard
          label="Sản phẩm đã bán"
          icon={<ShoppingBag size={18} />}
          loading={report.isLoading}
          value={formatNumber(s?.itemsSold)}
          hint={s ? `${s.productCount} mặt hàng trong danh mục` : undefined}
        />
        <StatCard
          label="Khách hàng"
          icon={<Users size={18} />}
          loading={report.isLoading}
          value={formatNumber(s?.customerCount)}
        />
      </div>

      {s && s.lowStockCount > 0 ? (
        <Card className="flex items-center gap-3 py-3!">
          <AlertTriangle size={18} className="shrink-0 text-warning" aria-hidden="true" />
          <p className="flex-1 text-sm text-text-primary">
            Có <strong>{s.lowStockCount}</strong> sản phẩm còn từ {LOW_STOCK} trở xuống trong kho.
          </p>
          <Link to="/stock">
            <Button size="sm">Nhập kho</Button>
          </Link>
        </Card>
      ) : null}

      <Card>
        <h2 className="mb-4 text-sm font-semibold text-text-primary">Doanh thu theo ngày</h2>
        {s ? <RevenueChart summary={s} /> : <Skeleton className="h-64" />}
      </Card>

      <div className="grid grid-cols-1 gap-(--gap) lg:grid-cols-3">
        <Card>
          <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-text-primary">
            <Package size={15} className="text-primary" aria-hidden="true" /> Bán chạy nhất
          </h2>
          {s ? (
            <BarList
              rows={s.topProducts.map((p) => ({
                key: p.productId,
                label: p.name,
                value: p.quantity,
                hint: formatMoney(p.revenue),
              }))}
              format={(v) => `${formatNumber(v)} sp`}
            />
          ) : (
            <Skeleton className="h-40" />
          )}
        </Card>
        <Card>
          <h2 className="mb-4 text-sm font-semibold text-text-primary">Doanh thu theo danh mục</h2>
          {s ? (
            <BarList
              rows={s.revenueByCategory.map((c) => ({
                key: c.name,
                label: c.name,
                value: c.revenue,
              }))}
              format={formatMoney}
            />
          ) : (
            <Skeleton className="h-40" />
          )}
        </Card>
        <Card>
          <h2 className="mb-4 text-sm font-semibold text-text-primary">Hình thức thanh toán</h2>
          {s ? (
            <BarList
              rows={s.paymentMethods.map((m) => ({
                key: m.method,
                label: PAYMENT_METHODS[m.method],
                value: m.amount,
                hint: `${m.count} lần`,
              }))}
              format={formatMoney}
            />
          ) : (
            <Skeleton className="h-40" />
          )}
        </Card>
      </div>
    </Page>
  );
}
