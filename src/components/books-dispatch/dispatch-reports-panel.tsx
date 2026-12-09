"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  BarChart3,
  BookOpen,
  Calendar,
  Download,
  FileSpreadsheet,
  Printer,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import type { DispatchReportPeriod } from "@/lib/books/dispatch-report";
import { exportToCsv, exportToExcel } from "@/lib/export/spreadsheet";
import { downloadTableReportPdf } from "@/lib/pdf/voucher-pdf";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input, Label } from "@/components/ui/form-controls";

export interface BookDispatchReportPayload {
  range: {
    period: DispatchReportPeriod;
    startDate: string;
    endDate: string;
    label: string;
  };
  totals: {
    totalStockedIn: number;
    totalDispatched: number;
    bookedCount: number;
    deliveredCount: number;
    failedCount: number;
    currentAvailableStock: number;
    pendingStudentsCount: number;
    activeBooksCount: number;
  };
  byBook: Array<{
    bookId: string;
    labelCode: string;
    title: string;
    subject: string | null;
    imageUrl: string | null;
    stockedInCount: number;
    dispatchedCount: number;
    bookedCount: number;
    deliveredCount: number;
    failedCount: number;
    currentAvailableStock: number;
    totalReceivedAllTime: number;
    totalDispatchedAllTime: number;
    pendingStudentsCount: number;
  }>;
  byCourier: Array<{
    provider: string;
    total: number;
    booked: number;
    delivered: number;
    failed: number;
  }>;
  dailyBreakdown: Array<{
    date: string;
    stockedInCount: number;
    dispatchedCount: number;
    deliveredCount: number;
  }>;
}

export function DispatchReportsPanel({
  initialReport,
  companyName,
  tagline = "EdTech Accounting & Financial Management",
}: {
  initialReport: BookDispatchReportPayload;
  companyName: string;
  tagline?: string;
}) {
  const [report, setReport] =
    React.useState<BookDispatchReportPayload>(initialReport);
  const [period, setPeriod] = React.useState<DispatchReportPeriod>(
    initialReport.range.period
  );
  const [anchorDate, setAnchorDate] = React.useState(
    initialReport.range.endDate
  );
  const [startDate, setStartDate] = React.useState(
    initialReport.range.startDate
  );
  const [endDate, setEndDate] = React.useState(initialReport.range.endDate);
  const [loading, setLoading] = React.useState(false);

  const loadReport = React.useCallback(
    async (
      nextPeriod: DispatchReportPeriod,
      nextAnchor = anchorDate,
      nextStart = startDate,
      nextEnd = endDate
    ) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ period: nextPeriod });
        if (nextPeriod === "custom") {
          if (nextStart) params.set("startDate", nextStart);
          if (nextEnd) params.set("endDate", nextEnd);
        } else if (nextAnchor) {
          params.set("date", nextAnchor);
        }

        const res = await fetch(`/api/books/reports?${params.toString()}`);
        const json = await res.json();
        if (!res.ok) {
          toast.error(json.error || "Failed to load book summary report");
          return;
        }
        setReport(json);
      } catch {
        toast.error("Failed to fetch book summary report");
      } finally {
        setLoading(false);
      }
    },
    [anchorDate, startDate, endDate]
  );

  function handlePeriodSwitch(next: DispatchReportPeriod) {
    setPeriod(next);
    void loadReport(next, anchorDate, startDate, endDate);
  }

  function getExportRows() {
    const columns = [
      "Label Code",
      "Book Title",
      "Stocked In (Period)",
      "Dispatched (Period)",
      "Delivered (Period)",
      "API Failed (Period)",
      "Current Stock",
      "Pending Students",
    ];
    const rows = report.byBook.map((b) => [
      b.labelCode,
      b.title,
      b.stockedInCount,
      b.dispatchedCount,
      b.deliveredCount,
      b.failedCount,
      b.currentAvailableStock,
      b.pendingStudentsCount,
    ]);
    return { columns, rows };
  }

  async function handleDownloadPdf() {
    const { columns, rows } = getExportRows();
    await downloadTableReportPdf({
      title: `Book Stock & Dispatch Summary (${report.range.period.toUpperCase()})`,
      subtitle: `${companyName} · ${report.range.startDate} to ${report.range.endDate}`,
      summaryLines: [
        ["Period", report.range.label],
        ["Total Books Stocked-In (Period)", String(report.totals.totalStockedIn)],
        ["Total Books Dispatched (Period)", String(report.totals.totalDispatched)],
        ["Delivered (Period)", String(report.totals.deliveredCount)],
        ["Current Available Stock (Live)", String(report.totals.currentAvailableStock)],
        ["Pending Students Waiting", String(report.totals.pendingStudentsCount)],
      ],
      columns,
      rows,
      filename: `book-summary-${report.range.period}-${report.range.startDate}`,
      companyName,
      tagline,
      includeSignature: true,
    });
  }

  async function handleExportExcel() {
    const { columns, rows } = getExportRows();
    await exportToExcel(
      `book-summary-${report.range.period}-${report.range.startDate}`,
      columns,
      rows
    );
  }

  function handleExportCsv() {
    const { columns, rows } = getExportRows();
    exportToCsv(
      `book-summary-${report.range.period}-${report.range.startDate}`,
      columns,
      rows
    );
  }

  const PERIOD_OPTIONS: Array<{ id: DispatchReportPeriod; label: string }> = [
    { id: "daily", label: "Daily" },
    { id: "weekly", label: "Weekly" },
    { id: "monthly", label: "Monthly" },
    { id: "custom", label: "Custom" },
  ];

  return (
    <div className="space-y-5">
      {/* Controls & Export Bar */}
      <Card className="no-print">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <BarChart3 className="h-5 w-5 text-brand-700" aria-hidden="true" />
              Summary Reports
            </CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => window.print()}
              >
                <Printer className="h-4 w-4" aria-hidden="true" />
                Print
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handleDownloadPdf()}
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                PDF
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handleExportExcel()}
              >
                <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
                Excel
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleExportCsv}
              >
                CSV
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {PERIOD_OPTIONS.map((opt) => (
              <Button
                key={opt.id}
                type="button"
                size="sm"
                variant={period === opt.id ? "default" : "outline"}
                onClick={() => handlePeriodSwitch(opt.id)}
              >
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                {opt.label}
              </Button>
            ))}
          </div>

          <div className="flex flex-wrap items-end gap-2.5">
            {period === "custom" ? (
              <>
                <div>
                  <Label htmlFor="rpt-start" className="text-xs">From</Label>
                  <Input
                    id="rpt-start"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="rpt-end" className="text-xs">To</Label>
                  <Input
                    id="rpt-end"
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                  />
                </div>
              </>
            ) : (
              <div>
                <Label htmlFor="rpt-anchor" className="text-xs">
                  {period === "monthly" ? "Month" : "Date"}
                </Label>
                <Input
                  id="rpt-anchor"
                  type="date"
                  value={anchorDate}
                  onChange={(e) => setAnchorDate(e.target.value)}
                />
              </div>
            )}
            <Button
              type="button"
              disabled={loading}
              onClick={() => void loadReport(period, anchorDate, startDate, endDate)}
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              {loading ? "Loading..." : "Apply"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Printable Report Header (matches official Invoice branding) */}
      <div className="hidden print:flex items-start justify-between gap-4 border-b-2 border-brand-700 pb-4 mb-4">
        <div className="flex items-center gap-3">
          <Image
            src="/logo.png"
            alt={companyName}
            width={48}
            height={48}
            unoptimized
            className="h-12 w-12 shrink-0 rounded-lg border border-brand-200 bg-white p-1 object-contain"
          />
          <div>
            <h2 className="text-xl font-bold text-brand-800">{companyName}</h2>
            <p className="text-xs text-slate-500">{tagline}</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-base font-bold uppercase tracking-wide text-slate-900">
            Book Stock &amp; Dispatch Summary
          </p>
          <p className="font-mono text-xs text-slate-600 mt-0.5">
            {report.range.label}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            {report.range.startDate} to {report.range.endDate}
          </p>
        </div>
      </div>

      {/* Period Summary Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">
              Stocked-In ({report.range.period})
            </p>
            <p className="mt-1 text-2xl font-bold text-brand-800">
              {report.totals.totalStockedIn}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              {report.range.startDate === report.range.endDate
                ? report.range.startDate
                : `${report.range.startDate} → ${report.range.endDate}`}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">
              Dispatched ({report.range.period})
            </p>
            <p className="mt-1 text-2xl font-bold text-emerald-700">
              {report.totals.totalDispatched}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              {report.totals.deliveredCount} delivered · {report.totals.failedCount} failed
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">
              Live Available Stock
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {report.totals.currentAvailableStock}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              Across {report.totals.activeBooksCount} active books
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">
              Pending Students
            </p>
            <p className="mt-1 text-2xl font-bold text-amber-700">
              {report.totals.pendingStudentsCount}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">In dispatch queue</p>
          </CardContent>
        </Card>
      </div>

      {/* Book-wise Stock & Delivery Table */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">
            Book Breakdown ({report.range.label})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div
            tabIndex={0}
            role="region"
            aria-label="Book stock and delivery summary table"
            className="overflow-x-auto"
          >
            <table className="w-full text-sm text-left">
              <caption className="visually-hidden">
                Book-wise stock and courier delivery summary
              </caption>
              <thead className="border-b border-slate-200 bg-slate-50/70 text-xs uppercase text-slate-500">
                <tr>
                  <th scope="col" className="px-4 py-3">Book</th>
                  <th scope="col" className="px-4 py-3 text-right">Stocked-In</th>
                  <th scope="col" className="px-4 py-3 text-right">Dispatched</th>
                  <th scope="col" className="px-4 py-3 text-right">Delivered</th>
                  <th scope="col" className="px-4 py-3 text-right">API Failed</th>
                  <th scope="col" className="px-4 py-3 text-right">Current Stock</th>
                  <th scope="col" className="px-4 py-3 text-right">Pending Students</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.byBook.map((row) => (
                  <tr key={row.bookId} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        {row.imageUrl ? (
                          <Image
                            src={row.imageUrl}
                            alt={row.title}
                            width={28}
                            height={36}
                            unoptimized
                            className="h-9 w-7 shrink-0 rounded border border-slate-200 object-cover"
                          />
                        ) : (
                          <BookOpen
                            className="h-4 w-4 shrink-0 text-slate-400"
                            aria-hidden="true"
                          />
                        )}
                        <div>
                          <Link
                            href={`/books-dispatch/books/${row.bookId}`}
                            className="font-medium text-brand-700 hover:underline print:no-underline print:text-slate-900"
                          >
                            {row.title}
                          </Link>
                          <p className="font-mono text-xs text-slate-500">
                            {row.labelCode}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-brand-800">
                      {row.stockedInCount}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-emerald-700">
                      {row.dispatchedCount}
                    </td>
                    <td className="px-4 py-3 text-right font-mono">
                      {row.deliveredCount}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-rose-600">
                      {row.failedCount}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-slate-900">
                      {row.currentAvailableStock}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-amber-700">
                      {row.pendingStudentsCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Courier & Day-by-Day Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Courier Partner Breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            {report.byCourier.length === 0 ? (
              <p className="text-sm text-slate-500">
                No courier deliveries recorded in this period.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <tr>
                      <th scope="col" className="py-2 pr-3">Courier</th>
                      <th scope="col" className="py-2 pr-3 text-right">Total</th>
                      <th scope="col" className="py-2 pr-3 text-right">Booked</th>
                      <th scope="col" className="py-2 pr-3 text-right">Delivered</th>
                      <th scope="col" className="py-2 text-right">Failed</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {report.byCourier.map((c) => (
                      <tr key={c.provider}>
                        <td className="py-2 pr-3">
                          <Badge variant="neutral">
                            {c.provider.toUpperCase()}
                          </Badge>
                        </td>
                        <td className="py-2 pr-3 text-right font-mono font-semibold">
                          {c.total}
                        </td>
                        <td className="py-2 pr-3 text-right font-mono text-emerald-700">
                          {c.booked}
                        </td>
                        <td className="py-2 pr-3 text-right font-mono">
                          {c.delivered}
                        </td>
                        <td className="py-2 text-right font-mono text-rose-600">
                          {c.failed}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Day-by-Day Activity</CardTitle>
          </CardHeader>
          <CardContent>
            {report.dailyBreakdown.length === 0 ? (
              <p className="text-sm text-slate-500">
                No scan or delivery activity in this period.
              </p>
            ) : (
              <div className="overflow-x-auto max-h-72 overflow-y-auto">
                <table className="w-full text-sm text-left">
                  <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <tr>
                      <th scope="col" className="py-2 pr-3">Date (BDT)</th>
                      <th scope="col" className="py-2 pr-3 text-right">Stocked-In</th>
                      <th scope="col" className="py-2 pr-3 text-right">Dispatched</th>
                      <th scope="col" className="py-2 text-right">Delivered</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {report.dailyBreakdown.map((day) => (
                      <tr key={day.date}>
                        <td className="py-2 pr-3 font-mono text-xs font-medium">
                          {day.date}
                        </td>
                        <td className="py-2 pr-3 text-right font-mono text-brand-800">
                          {day.stockedInCount}
                        </td>
                        <td className="py-2 pr-3 text-right font-mono text-emerald-700">
                          {day.dispatchedCount}
                        </td>
                        <td className="py-2 text-right font-mono">
                          {day.deliveredCount}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Printable Signature Footer */}
      <div className="hidden print:flex justify-end pt-8 text-center text-xs text-slate-600">
        <div className="w-60">
          <Image
            src="/signature.png"
            alt="Zahidul Islam signature"
            width={180}
            height={45}
            unoptimized
            className="mx-auto h-11 w-auto object-contain"
          />
          <div className="border-t border-slate-400 pt-1.5 space-y-0.5">
            <p className="font-semibold text-slate-800">Authorized Signature</p>
            <p className="text-[11px] font-medium text-slate-600">
              Zahidul Islam
            </p>
            <p className="text-[11px] font-semibold text-brand-700">
              Chairman of Mentorship
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
