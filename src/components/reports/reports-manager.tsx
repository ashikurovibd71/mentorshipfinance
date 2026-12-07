"use client";

import * as React from "react";
import {
  Download,
  FileSpreadsheet,
  FileText,
  Printer,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/money";
import { currentYearMonth, formatDateDisplay, formatMonthDisplay } from "@/lib/utils";
import { downloadTableReportPdf } from "@/lib/pdf/voucher-pdf";
import { exportToCsv, exportToExcel } from "@/lib/export/spreadsheet";
import type { ReportType } from "@/services/report.service";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/form-controls";
import { EmptyState } from "@/components/ui/empty-state";
import type { AccountOption } from "@/components/transactions/transaction-form";

const REPORT_DEFINITIONS: Array<{
  type: ReportType;
  label: string;
  description: string;
}> = [
  { type: "monthly_pnl", label: "Monthly Profit & Loss Summary", description: "Month-by-month operating credits, debits, and net profit/loss" },
  { type: "yearly_financial", label: "Yearly Financial Report", description: "Full-year monthly credit, debit, and surplus summary" },
  { type: "daily_income", label: "Daily Credit Report", description: "Day-by-day credit transactions with receipt references" },
  { type: "daily_expense", label: "Daily Debit Report", description: "Day-by-day debit vouchers and operational payouts" },
  { type: "monthly_income", label: "Monthly Credit Report", description: "All credit entries within the selected month or range" },
  { type: "monthly_expense", label: "Monthly Debit Report", description: "All debit entries within the selected month or range" },
  { type: "account_balances", label: "Current Account Balance", description: "Live balances across all Bank and Cash accounts" },
  { type: "bank_statement", label: "Bank Account Statement", description: "Detailed bank inflows, outflows, transfers, and running balance" },
  { type: "cash_statement", label: "Cash Account Statement", description: "Detailed cash-in-hand inflows, outflows, and running balance" },
  { type: "teacher_payments", label: "Teacher Payment Report", description: "Honorariums and payments made to teachers & mentors" },
  { type: "employee_payments", label: "Employee Payment Report", description: "Payroll and salaries paid to staff members" },
  { type: "purchases", label: "Purchase Report", description: "Regular supplies and fixed asset purchase history" },
  { type: "category_expenses", label: "Category-wise Debit Report", description: "Debit totals and percentage share per category" },
];

interface ReportPayload {
  reportType: ReportType;
  summary: {
    openingBalance: string;
    totalIncome: string;
    totalExpenses: string;
    netProfitLoss: string;
    netBalance: string;
    startDate: string | null;
    endDate: string | null;
  };
  columns: string[];
  rows: Array<Record<string, unknown>>;
}

export function ReportsManager({
  initialReport,
  accounts,
  currencySymbol = "৳",
}: {
  initialReport: ReportPayload;
  accounts: AccountOption[];
  currencySymbol?: string;
}) {
  const [reportType, setReportType] = React.useState<ReportType>(
    initialReport.reportType
  );
  const [report, setReport] = React.useState<ReportPayload>(initialReport);
  const [month, setMonth] = React.useState(currentYearMonth());
  const [year, setYear] = React.useState(String(new Date().getFullYear()));
  const [startDate, setStartDate] = React.useState("");
  const [endDate, setEndDate] = React.useState("");
  const [accountId, setAccountId] = React.useState("");
  const [search, setSearch] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  const activeDef =
    REPORT_DEFINITIONS.find((r) => r.type === reportType) ||
    REPORT_DEFINITIONS[0];

  const runReport = React.useCallback(
    async (overrideType?: ReportType) => {
      const targetType = overrideType ?? reportType;
      setLoading(true);
      try {
        const params = new URLSearchParams({ reportType: targetType });
        if (startDate) params.set("startDate", startDate);
        if (endDate) params.set("endDate", endDate);
        if (!startDate && !endDate) {
          if (targetType === "yearly_financial") {
            params.set("year", year);
          } else if (
            targetType === "monthly_income" ||
            targetType === "monthly_expense" ||
            targetType === "teacher_payments" ||
            targetType === "employee_payments"
          ) {
            if (month) params.set("month", month);
          } else if (targetType === "monthly_pnl") {
            params.set("year", year);
          }
        }
        if (accountId) params.set("accountId", accountId);
        if (search.trim()) params.set("search", search.trim());

        const res = await fetch(`/api/reports?${params.toString()}`);
        const json = await res.json();
        if (!res.ok) {
          toast.error(json.error || "Failed to generate report");
          return;
        }
        setReport(json);
      } catch {
        toast.error("Failed to load financial report");
      } finally {
        setLoading(false);
      }
    },
    [reportType, startDate, endDate, year, month, accountId, search]
  );

  function formatCellRow(row: Record<string, unknown>): Array<string | number> {
    const entries = Object.entries(row).filter(([k]) => k !== "id");
    return entries.map(([key, val]) => {
      if (val === null || val === undefined) return "-";
      const str = String(val);
      if (key.toLowerCase().includes("date")) return formatDateDisplay(str);
      if (key === "month" && /^\d{4}-\d{2}$/.test(str)) return formatMonthDisplay(str);
      if (
        [
          "amount",
          "income",
          "expense",
          "net",
          "openingBalance",
          "currentBalance",
          "inflow",
          "outflow",
          "runningBalance",
          "unitPrice",
          "totalAmount",
          "total",
        ].includes(key)
      ) {
        return formatCurrency(str, currencySymbol);
      }
      return str;
    });
  }

  function handlePdfDownload() {
    const pdfSym = currencySymbol === "৳" ? "BDT " : currencySymbol;
    const rowsForPdf = report.rows.map((r) =>
      formatCellRow(r).map((c) =>
        typeof c === "string" ? c.replace(/৳/g, pdfSym) : c
      )
    );
    downloadTableReportPdf({
      title: activeDef.label,
      subtitle: `${report.summary.startDate || "All Dates"} to ${report.summary.endDate || "Present"}`,
      summaryLines: [
        ["Opening Balance", formatCurrency(report.summary.openingBalance, pdfSym)],
        ["Total Credit", formatCurrency(report.summary.totalIncome, pdfSym)],
        ["Total Debit", formatCurrency(report.summary.totalExpenses, pdfSym)],
        ["Net Balance (Opening + Credit - Debit)", formatCurrency(report.summary.netBalance, pdfSym)],
      ],
      columns: report.columns,
      rows: rowsForPdf,
      filename: `${report.reportType}-${new Date().toISOString().slice(0, 10)}`,
    });
  }

  function handleCsvDownload() {
    exportToCsv(
      `${report.reportType}-${new Date().toISOString().slice(0, 10)}`,
      report.columns,
      report.rows.map(formatCellRow)
    );
  }

  async function handleExcelDownload() {
    await exportToExcel(
      `${report.reportType}-${new Date().toISOString().slice(0, 10)}`,
      report.columns,
      report.rows.map(formatCellRow)
    );
  }

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Reports &amp; Financial Statements
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Generate, print, and export accurate financial statements in PDF, CSV, or Excel.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4" aria-hidden="true" />
            Print A4
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={handleCsvDownload}>
            <FileText className="h-4 w-4" aria-hidden="true" />
            Export CSV
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => void handleExcelDownload()}>
            <FileSpreadsheet className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            Export Excel
          </Button>
          <Button type="button" size="sm" onClick={handlePdfDownload}>
            <Download className="h-4 w-4" aria-hidden="true" />
            Download PDF
          </Button>
        </div>
      </div>

      {/* Report Selector & Filter Controls */}
      <Card className="no-print">
        <CardContent className="p-4 sm:p-5">
          <search>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runReport();
              }}
              className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 items-end"
            >
              <div className="sm:col-span-2 lg:col-span-2 xl:col-span-2 min-w-0">
                <Label htmlFor="rpt-type" step={1} className="text-xs">Report Type</Label>
                <Select
                  id="rpt-type"
                  value={reportType}
                  onChange={(e) => {
                    const next = e.target.value as ReportType;
                    setReportType(next);
                    void runReport(next);
                  }}
                >
                  {REPORT_DEFINITIONS.map((def) => (
                    <option key={def.type} value={def.type}>
                      {def.label}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="min-w-0">
                <Label htmlFor="rpt-from" step={2} className="text-xs">Start Date</Label>
                <Input
                  id="rpt-from"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>

              <div className="min-w-0">
                <Label htmlFor="rpt-to" step={3} className="text-xs">End Date</Label>
                <Input
                  id="rpt-to"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>

              {reportType === "bank_statement" || reportType === "cash_statement" ? (
                <div className="min-w-0">
                  <Label htmlFor="rpt-acc" step={4} className="text-xs">Account</Label>
                  <Select
                    id="rpt-acc"
                    value={accountId}
                    onChange={(e) => setAccountId(e.target.value)}
                  >
                    <option value="">Default Account</option>
                    {accounts
                      .filter((a) =>
                        reportType === "bank_statement"
                          ? a.accountType === "bank"
                          : a.accountType === "cash"
                      )
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                  </Select>
                </div>
              ) : reportType === "yearly_financial" || reportType === "monthly_pnl" ? (
                <div className="min-w-0">
                  <Label htmlFor="rpt-year" step={4} className="text-xs">Year</Label>
                  <Input
                    id="rpt-year"
                    type="number"
                    min={2020}
                    max={2100}
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                  />
                </div>
              ) : (
                <div className="min-w-0">
                  <Label htmlFor="rpt-month" step={4} className="text-xs">Month</Label>
                  <Input
                    id="rpt-month"
                    type="month"
                    value={month}
                    onChange={(e) => setMonth(e.target.value)}
                  />
                </div>
              )}

              <div className="min-w-0">
                <Label htmlFor="rpt-q" className="text-xs">Search</Label>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-2.5 top-3 h-3.5 w-3.5 text-slate-400"
                    aria-hidden="true"
                  />
                  <Input
                    id="rpt-q"
                    type="search"
                    placeholder="Keyword..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-8"
                  />
                </div>
              </div>

              <div className="col-span-full flex flex-wrap items-center justify-end gap-2 pt-1">
                <Button type="submit" disabled={loading} className="w-full sm:w-auto">
                  {loading ? "Running..." : "Apply Filters"}
                </Button>
              </div>
            </form>
          </search>
        </CardContent>
      </Card>

      {/* Accounting Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">Opening Balance</p>
            <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
              {formatCurrency(report.summary.openingBalance, currencySymbol)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">Total Credit</p>
            <p className="mt-1 text-xl font-bold text-emerald-700 tabular-nums">
              {formatCurrency(report.summary.totalIncome, currencySymbol)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">Total Debit</p>
            <p className="mt-1 text-xl font-bold text-rose-700 tabular-nums">
              {formatCurrency(report.summary.totalExpenses, currencySymbol)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">
              Net Balance (Opening + Credit &minus; Debit)
            </p>
            <p className="mt-1 text-xl font-bold text-brand-800 tabular-nums">
              {formatCurrency(report.summary.netBalance, currencySymbol)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Printable Report Table */}
      <Card className="print-container">
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <CardTitle>{activeDef.label}</CardTitle>
              <CardDescription>{activeDef.description}</CardDescription>
            </div>
            <p className="text-xs text-slate-500">
              Internal bank &amp; cash transfers are excluded from Credit &amp; Debit totals.
            </p>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {report.rows.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="No matching records for this report"
                description="Try adjusting the date range, month, or search filter."
              />
            </div>
          ) : (
            <div
              className="table-wrapper"
              tabIndex={0}
              role="region"
              aria-label={activeDef.label}
            >
              <table className="w-full text-sm text-left border-collapse">
                <caption className="visually-hidden">{activeDef.label}</caption>
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    {report.columns.map((col) => (
                      <th key={col} scope="col" className="px-4 py-3 font-medium">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.rows.map((row, idx) => {
                    const formatted = formatCellRow(row);
                    return (
                      <tr key={String(row.id || idx)} className="hover:bg-slate-50/70">
                        {formatted.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className="px-4 py-3 whitespace-nowrap text-slate-800 tabular-nums"
                          >
                            {cell}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
