import { describe, expect, it } from "vitest";
import {
  formatMoney,
  initials,
  parseMoneyInput,
  toDateInput,
  fromDateTimeInput,
} from "@/lib/format";
import { quickAmounts } from "@/lib/payment";
import { discountState } from "@/lib/discount";
import { fillDays } from "@/lib/report";
import { stockTone } from "@/lib/stock";
import type { Discount, ReportSummary } from "@/api/types";

describe("format", () => {
  it("formats VND without decimals", () => {
    expect(formatMoney(25000).replace(/\s/g, " ")).toBe("25.000 ₫");
  });
  it("parses typed money", () => {
    expect(parseMoneyInput("1.250.000 ₫")).toBe(1250000);
    expect(parseMoneyInput("")).toBe(0);
  });
  it("makes initials", () => {
    expect(initials("Quản trị viên")).toBe("QV");
    expect(initials("admin")).toBe("A");
    expect(initials("  ")).toBe("?");
  });
  it("round-trips date inputs", () => {
    expect(toDateInput(new Date(2026, 0, 5))).toBe("2026-01-05");
    expect(fromDateTimeInput("2026-12-18T09:30")).toBe("2026-12-18T09:30:00");
    expect(fromDateTimeInput("")).toBeNull();
  });
});

describe("quickAmounts", () => {
  it("offers the exact total and rounded notes above it", () => {
    expect(quickAmounts(54450)).toEqual([54450, 60000, 100000, 200000, 500000]);
    expect(quickAmounts(100000)).toEqual([100000, 200000, 500000]);
  });
});

describe("discountState", () => {
  const base: Discount = {
    id: 1,
    code: "SALE10",
    description: null,
    discountType: "percent",
    value: 10,
    startDate: "2026-12-01T00:00:00",
    endDate: "2026-12-31T23:59:00",
    active: true,
  };
  const now = new Date("2026-12-18T10:00:00");
  it("knows active, expired, future and disabled codes", () => {
    expect(discountState(base, now).tone).toBe("success");
    expect(discountState({ ...base, endDate: "2026-12-10T00:00:00" }, now).label).toBe("Hết hạn");
    expect(discountState({ ...base, startDate: "2027-01-01T00:00:00" }, now).label).toBe(
      "Chưa bắt đầu",
    );
    expect(discountState({ ...base, active: false }, now).label).toBe("Đang tắt");
  });
});

describe("fillDays", () => {
  it("adds zero days so every day of the range has a bar", () => {
    const summary = {
      from: "2026-12-16",
      to: "2026-12-18",
      revenueByDay: [{ date: "2026-12-17", revenue: 50000, invoices: 2 }],
    } as ReportSummary;
    expect(fillDays(summary).map((d) => [d.date, d.revenue])).toEqual([
      ["2026-12-16", 0],
      ["2026-12-17", 50000],
      ["2026-12-18", 0],
    ]);
  });
});

describe("stockTone", () => {
  it("flags empty and low stock", () => {
    expect(stockTone(0)).toBe("danger");
    expect(stockTone(10)).toBe("warning");
    expect(stockTone(11)).toBe("success");
  });
});
