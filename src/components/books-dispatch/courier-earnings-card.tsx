"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRightLeft, RefreshCw, Wallet } from "lucide-react";
import type { CourierEarningsSummary } from "@/lib/books/earnings";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/form-controls";

export interface SimpleAccountOption {
  id: string;
  name: string;
  type: string;
  currentBalance: string;
}

export interface SimpleCategoryOption {
  id: string;
  code: string | null;
  name: string;
}

function fmtMoney(v: string | number): string {
  return `৳${Number(v || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function CourierEarningsCard({
  earnings,
  accounts,
  incomeCategories,
  selectedAccountId,
  selectedCategoryId,
  onAccountChange,
  onCategoryChange,
  posting,
  syncingAll,
  lastPostedTx,
  onSyncAll,
  onPostToIncome,
}: {
  earnings: CourierEarningsSummary;
  accounts: SimpleAccountOption[];
  incomeCategories: SimpleCategoryOption[];
  selectedAccountId: string;
  selectedCategoryId: string;
  onAccountChange: (id: string) => void;
  onCategoryChange: (id: string) => void;
  posting: boolean;
  syncingAll: boolean;
  lastPostedTx: { referenceNumber: string; amount: string } | null;
  onSyncAll: () => void;
  onPostToIncome: (bookId?: string) => void;
}) {
  const unpostedVal = Number(earnings.totalUnpostedAmount || 0);
  const canPost = unpostedVal > 0 && Boolean(selectedAccountId) && !posting;

  return (
    <Card className="border-emerald-200/80">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Wallet className="h-5 w-5 text-emerald-700" aria-hidden="true" />
            <CardTitle className="text-base">Courier Earnings</CardTitle>
            <Badge variant={unpostedVal > 0 ? "income" : "neutral"}>
              {unpostedVal > 0
                ? `${fmtMoney(earnings.totalUnpostedAmount)} Ready`
                : "Settled"}
            </Badge>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {earnings.inTransitCount > 0 ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={syncingAll}
                onClick={onSyncAll}
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${syncingAll ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                {syncingAll ? "Syncing..." : "Sync Courier"}
              </Button>
            ) : null}

            {accounts.length > 0 ? (
              <>
                <Select
                  aria-label="Destination financial account"
                  value={selectedAccountId}
                  onChange={(e) => onAccountChange(e.target.value)}
                  className="h-9 w-44 text-xs"
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name} ({fmtMoney(acc.currentBalance)})
                    </option>
                  ))}
                </Select>

                {incomeCategories.length > 0 ? (
                  <Select
                    aria-label="Income category"
                    value={selectedCategoryId}
                    onChange={(e) => onCategoryChange(e.target.value)}
                    className="h-9 w-40 text-xs"
                  >
                    <option value="">Auto Category</option>
                    {incomeCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code ? `${c.code} · ` : ""}
                        {c.name}
                      </option>
                    ))}
                  </Select>
                ) : null}

                <Button
                  type="button"
                  size="sm"
                  disabled={!canPost}
                  onClick={() => onPostToIncome()}
                  className="bg-emerald-700 hover:bg-emerald-800 text-white"
                >
                  <ArrowRightLeft className="h-4 w-4" aria-hidden="true" />
                  {posting
                    ? "Posting..."
                    : unpostedVal > 0
                      ? `Post ${fmtMoney(earnings.totalUnpostedAmount)} to Income`
                      : "Post to Income"}
                </Button>
              </>
            ) : (
              <Link href="/accounts">
                <Button type="button" size="sm" variant="outline">
                  Add Account First
                </Button>
              </Link>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {lastPostedTx ? (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs text-emerald-900"
          >
            <span>
              <strong>{fmtMoney(lastPostedTx.amount)}</strong> moved to Main Income (
              <span className="font-mono font-semibold">
                {lastPostedTx.referenceNumber}
              </span>
              )
            </span>
            <Link
              href="/income"
              className="font-semibold text-emerald-800 hover:underline"
            >
              View in Main Income ↗
            </Link>
          </div>
        ) : null}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3">
            <p className="text-xs text-slate-600">Confirmed Ready</p>
            <p className="mt-0.5 text-xl font-bold text-emerald-700 font-mono">
              {fmtMoney(earnings.totalUnpostedAmount)}
            </p>
            <p className="text-[11px] text-slate-500">
              {earnings.unpostedCount} delivered orders
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
            <p className="text-xs text-slate-600">Posted to Income</p>
            <p className="mt-0.5 text-xl font-bold text-slate-900 font-mono">
              {fmtMoney(earnings.totalPostedAmount)}
            </p>
            <p className="text-[11px] text-slate-500">
              {earnings.postedCount} settled orders
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
            <p className="text-xs text-slate-600">In Transit / Booked</p>
            <p className="mt-0.5 text-xl font-bold text-brand-800 font-mono">
              {fmtMoney(earnings.inTransitAmount)}
            </p>
            <p className="text-[11px] text-slate-500">
              {earnings.inTransitCount} awaiting delivery
            </p>
          </div>
        </div>

        {earnings.byBook.length > 0 ? (
          <div
            tabIndex={0}
            role="region"
            aria-label="Earnings breakdown by book"
            className="overflow-x-auto rounded-lg border border-slate-200"
          >
            <table className="w-full text-xs text-left">
              <caption className="visually-hidden">
                Per-book courier earnings breakdown
              </caption>
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                <tr>
                  <th scope="col" className="px-3.5 py-2.5">Book</th>
                  <th scope="col" className="px-3.5 py-2.5 text-right">Confirmed</th>
                  <th scope="col" className="px-3.5 py-2.5 text-right">Earned Ready</th>
                  <th scope="col" className="px-3.5 py-2.5 text-right">Posted Income</th>
                  <th scope="col" className="px-3.5 py-2.5 text-right">In Transit</th>
                  <th scope="col" className="px-3.5 py-2.5 text-right">Transfer</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {earnings.byBook.map((row) => {
                  const rowUnposted = Number(row.unpostedAmount || 0);
                  return (
                    <tr key={row.bookId} className="hover:bg-slate-50/60">
                      <td className="px-3.5 py-2.5">
                        <Link
                          href={`/books-dispatch/books/${row.bookId}`}
                          className="font-medium text-brand-700 hover:underline"
                        >
                          {row.title}
                        </Link>
                        <span className="ml-1.5 font-mono text-[11px] text-slate-500">
                          {row.labelCode}
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono">
                        {row.unpostedCount}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono font-bold text-emerald-700">
                        {fmtMoney(row.unpostedAmount)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono text-slate-600">
                        {fmtMoney(row.postedAmount)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono text-slate-500">
                        {row.inTransitCount > 0
                          ? `${row.inTransitCount} (${fmtMoney(row.inTransitAmount)})`
                          : "—"}
                      </td>
                      <td className="px-3.5 py-2.5 text-right">
                        {rowUnposted > 0 && selectedAccountId ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={posting}
                            onClick={() => onPostToIncome(row.bookId)}
                            className="h-7 px-2.5 text-[11px]"
                          >
                            Post
                          </Button>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
