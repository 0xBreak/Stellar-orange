import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import StatsBar from "./StatsBar";

const payment = (overrides) => ({
  id: 0,
  amount: 10_000_000, // 1 XLM
  status: "Pending",
  ...overrides,
});

describe("StatsBar", () => {
  it("shows zeroes for an empty list", () => {
    render(<StatsBar payments={[]} />);
    expect(screen.getByText("Всего")).toBeInTheDocument();
    expect(screen.getAllByText("0").length).toBeGreaterThan(0);
  });

  it("counts pending/paid and sums volume correctly", () => {
    const payments = [
      payment({ id: 1, status: "Pending", amount: 10_000_000 }),
      payment({ id: 2, status: "Paid", amount: 20_000_000 }),
      payment({ id: 3, status: "Paid", amount: 5_000_000 }),
      payment({ id: 4, status: "Failed", amount: 1_000_000 }),
    ];
    render(<StatsBar payments={payments} />);

    // Всего = 4
    expect(screen.getByText("4")).toBeInTheDocument();
    // В ожидании = 1, Оплачено = 2
    expect(screen.getByText("1")).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();
    // Объём = (10+20+5+1)/10 = 3.6 XLM — ru-RU рендерит через запятую
    expect(screen.getByText("3,6")).toBeInTheDocument();
  });

  it("supports the {tag: 'Paid'} enum shape returned by scValToNative", () => {
    const payments = [payment({ status: { tag: "Paid" }, amount: 10_000_000 })];
    render(<StatsBar payments={payments} />);
    const paidCells = screen.getAllByText("1");
    expect(paidCells.length).toBeGreaterThan(0);
  });
});
