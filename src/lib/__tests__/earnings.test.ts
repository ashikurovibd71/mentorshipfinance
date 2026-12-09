import { describe, expect, it } from "vitest";
import {
  resolveDeliveryEarningCents,
  summarizeCourierEarnings,
  type DeliveryEarningsInput,
} from "@/lib/books/earnings";

describe("Courier delivery earnings aggregation", () => {
  it("falls back to book unitPrice when delivery codAmount is zero", () => {
    expect(
      resolveDeliveryEarningCents({
        codAmount: "450.00",
        book: { unitPrice: "300.00" },
      })
    ).toBe(45000n);

    expect(
      resolveDeliveryEarningCents({
        codAmount: "0.00",
        book: { unitPrice: "350.00" },
      })
    ).toBe(35000n);
  });

  it("summarizes unposted delivered, posted delivered, and in-transit earnings per book", () => {
    const rows: DeliveryEarningsInput[] = [
      {
        id: "d1",
        bookId: "b1",
        bookLabel: "PHY-01",
        courierStatus: "delivered",
        codAmount: "400.00",
        incomePostedAt: null,
        book: { id: "b1", labelCode: "PHY-01", title: "Physics 1st", unitPrice: "400.00" },
      },
      {
        id: "d2",
        bookId: "b1",
        bookLabel: "PHY-01",
        courierStatus: "delivered",
        codAmount: "0.00",
        incomePostedAt: null,
        book: { id: "b1", labelCode: "PHY-01", title: "Physics 1st", unitPrice: "400.00" },
      },
      {
        id: "d3",
        bookId: "b1",
        bookLabel: "PHY-01",
        courierStatus: "delivered",
        codAmount: "400.00",
        incomePostedAt: "2026-12-08T10:00:00Z",
        book: { id: "b1", labelCode: "PHY-01", title: "Physics 1st", unitPrice: "400.00" },
      },
      {
        id: "d4",
        bookId: "b2",
        bookLabel: "CHE-01",
        courierStatus: "in_transit",
        codAmount: "350.00",
        incomePostedAt: null,
        book: { id: "b2", labelCode: "CHE-01", title: "Chemistry", unitPrice: "350.00" },
      },
      {
        id: "d5",
        bookId: "b2",
        bookLabel: "CHE-01",
        courierStatus: "cancelled",
        codAmount: "350.00",
        incomePostedAt: null,
        book: { id: "b2", labelCode: "CHE-01", title: "Chemistry", unitPrice: "350.00" },
      },
    ];

    const summary = summarizeCourierEarnings(rows);
    expect(summary.totalUnpostedAmount).toBe("800.00");
    expect(summary.unpostedCount).toBe(2);
    expect(summary.totalPostedAmount).toBe("400.00");
    expect(summary.postedCount).toBe(1);
    expect(summary.inTransitAmount).toBe("350.00");
    expect(summary.inTransitCount).toBe(1);
    expect(summary.byBook).toHaveLength(2);
    expect(summary.byBook[0]).toMatchObject({
      bookId: "b1",
      unpostedCount: 2,
      unpostedAmount: "800.00",
      postedCount: 1,
      postedAmount: "400.00",
    });
    expect(summary.byBook[1]).toMatchObject({
      bookId: "b2",
      inTransitCount: 1,
      inTransitAmount: "350.00",
    });
  });
});
