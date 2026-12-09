import { fromCents, toCents } from "@/lib/money";
import type { DeliveryStatus } from "@/entities";

export interface DeliveryEarningsInput {
  id: string;
  bookId: string;
  bookLabel: string;
  courierStatus: DeliveryStatus;
  codAmount: string | number | null;
  incomePostedAt?: Date | string | null;
  book?: {
    id: string;
    labelCode: string;
    title: string;
    author?: string | null;
    unitPrice?: string | number | null;
    imageUrl?: string | null;
  } | null;
}

export interface BookEarningsRow {
  bookId: string;
  labelCode: string;
  title: string;
  author: string | null;
  imageUrl: string | null;
  unpostedCount: number;
  unpostedAmount: string;
  postedCount: number;
  postedAmount: string;
  inTransitCount: number;
  inTransitAmount: string;
}

export interface CourierEarningsSummary {
  totalUnpostedAmount: string;
  unpostedCount: number;
  totalPostedAmount: string;
  postedCount: number;
  inTransitAmount: string;
  inTransitCount: number;
  byBook: BookEarningsRow[];
}

export function resolveDeliveryEarningCents(delivery: {
  codAmount: string | number | null;
  book?: { unitPrice?: string | number | null } | null;
}): bigint {
  try {
    const cod = toCents(delivery.codAmount ?? "0.00");
    if (cod > 0n) return cod;
  } catch {
    // fall back to book unit price
  }
  try {
    const price = toCents(delivery.book?.unitPrice ?? "0.00");
    return price > 0n ? price : 0n;
  } catch {
    return 0n;
  }
}

export function summarizeCourierEarnings(
  deliveries: DeliveryEarningsInput[]
): CourierEarningsSummary {
  let totalUnpostedCents = 0n;
  let unpostedCount = 0;
  let totalPostedCents = 0n;
  let postedCount = 0;
  let inTransitCents = 0n;
  let inTransitCount = 0;

  const bookMap = new Map<
    string,
    {
      bookId: string;
      labelCode: string;
      title: string;
      author: string | null;
      imageUrl: string | null;
      unpostedCents: bigint;
      unpostedCount: number;
      postedCents: bigint;
      postedCount: number;
      inTransitCents: bigint;
      inTransitCount: number;
    }
  >();

  for (const d of deliveries) {
    const amountCents = resolveDeliveryEarningCents(d);
    const key = d.bookId;
    const entry = bookMap.get(key) ?? {
      bookId: d.bookId,
      labelCode: d.book?.labelCode || d.bookLabel,
      title: d.book?.title || d.bookLabel,
      author: d.book?.author ?? null,
      imageUrl: d.book?.imageUrl ?? null,
      unpostedCents: 0n,
      unpostedCount: 0,
      postedCents: 0n,
      postedCount: 0,
      inTransitCents: 0n,
      inTransitCount: 0,
    };

    if (d.courierStatus === "delivered") {
      if (d.incomePostedAt) {
        postedCount += 1;
        totalPostedCents += amountCents;
        entry.postedCount += 1;
        entry.postedCents += amountCents;
      } else {
        unpostedCount += 1;
        totalUnpostedCents += amountCents;
        entry.unpostedCount += 1;
        entry.unpostedCents += amountCents;
      }
    } else if (
      d.courierStatus === "booked" ||
      d.courierStatus === "in_review" ||
      d.courierStatus === "in_transit"
    ) {
      inTransitCount += 1;
      inTransitCents += amountCents;
      entry.inTransitCount += 1;
      entry.inTransitCents += amountCents;
    }

    bookMap.set(key, entry);
  }

  const byBook: BookEarningsRow[] = Array.from(bookMap.values())
    .filter(
      (b) =>
        b.unpostedCount > 0 || b.postedCount > 0 || b.inTransitCount > 0
    )
    .sort((a, b) => {
      if (a.unpostedCents !== b.unpostedCents) {
        return b.unpostedCents > a.unpostedCents ? 1 : -1;
      }
      return b.inTransitCents > a.inTransitCents ? 1 : b.inTransitCents < a.inTransitCents ? -1 : 0;
    })
    .map((b) => ({
      bookId: b.bookId,
      labelCode: b.labelCode,
      title: b.title,
      author: b.author,
      imageUrl: b.imageUrl,
      unpostedCount: b.unpostedCount,
      unpostedAmount: fromCents(b.unpostedCents),
      postedCount: b.postedCount,
      postedAmount: fromCents(b.postedCents),
      inTransitCount: b.inTransitCount,
      inTransitAmount: fromCents(b.inTransitCents),
    }));

  return {
    totalUnpostedAmount: fromCents(totalUnpostedCents),
    unpostedCount,
    totalPostedAmount: fromCents(totalPostedCents),
    postedCount,
    inTransitAmount: fromCents(inTransitCents),
    inTransitCount,
    byBook,
  };
}
