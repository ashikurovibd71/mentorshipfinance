"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Mail,
  Paperclip,
  Plus,
  Search,
  Trash2,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { formatCurrency, sumMoney } from "@/lib/money";
import {
  formatDateDisplay,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHOD_OPTIONS,
} from "@/lib/utils";
import {
  downloadTableReportPdf,
  downloadTransactionVoucherPdf,
} from "@/lib/pdf/voucher-pdf";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/form-controls";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ModalDialog } from "@/components/ui/modal-dialog";
import {
  VoucherPreviewModal,
  type PrintableDocument,
} from "@/components/transactions/voucher-preview-modal";
import type { EmployeeRow } from "./ledger-manager";
import type { TransactionLineItem } from "@/entities/Transaction";

export interface PaymentTransactionRow {
  id: string;
  referenceNumber: string;
  type: "income" | "expense" | "transfer" | "deposit" | "withdrawal";
  title: string;
  description: string | null;
  amount: string;
  transactionDate: string;
  paymentMethod: "cash" | "bank" | "bkash" | "nagad" | "card" | "other";
  accountId: string;
  targetAccountId: string | null;
  categoryId: string | null;
  partyName: string | null;
  employeeId: string | null;
  purchaseId: string | null;
  notes: string | null;
  lineItems?: TransactionLineItem[] | null;
  account?: { id: string; name: string } | null;
  targetAccount?: { id: string; name: string } | null;
  category?: { id: string; code?: string | null; name: string; color?: string } | null;
  employee?: {
    id: string;
    name: string;
    designation?: string;
    roleType?: string;
  } | null;
  attachments?: Array<{
    id: string;
    fileName: string;
    mimeType: string;
    fileSize: number;
    url?: string | null;
  }>;
}

interface AccountOption {
  id: string;
  name: string;
  type: string;
  currentBalance: string;
}

type PaymentSourceFilter =
  | "all"
  | "income"
  | "expense"
  | "employee"
  | "purchase"
  | "transfer";

const SOURCE_TABS: Array<{ value: PaymentSourceFilter; label: string }> = [
  { value: "all", label: "All Payments" },
  { value: "income", label: "Credit (Money In)" },
  { value: "expense", label: "Debit (Money Out)" },
  { value: "employee", label: "Teacher & Staff" },
  { value: "purchase", label: "Purchases" },
  { value: "transfer", label: "Transfers & Bank/Cash" },
];

function getPaymentMeta(row: PaymentTransactionRow): {
  label: string;
  variant: "income" | "expense" | "transfer" | "warning" | "teal" | "default";
  detailHref: string;
  partyLabel: string | null;
  isCredit: boolean;
  isDebit: boolean;
  isTransfer: boolean;
} {
  if (row.purchaseId) {
    return {
      label: "Purchase",
      variant: "teal",
      detailHref: `/purchases/${row.purchaseId}`,
      partyLabel: row.partyName ? `Vendor: ${row.partyName}` : null,
      isCredit: false,
      isDebit: true,
      isTransfer: false,
    };
  }
  if (row.employeeId) {
    const empName = row.employee?.name || row.partyName;
    const empRole = row.employee?.designation
      ? ` (${row.employee.designation})`
      : "";
    return {
      label: "Staff Payment",
      variant: "warning",
      detailHref: `/ledger/${row.employeeId}`,
      partyLabel: empName ? `Recipient: ${empName}${empRole}` : null,
      isCredit: false,
      isDebit: true,
      isTransfer: false,
    };
  }
  if (row.type === "income") {
    return {
      label: row.category?.name ? `Credit · ${row.category.name}` : "Credit",
      variant: "income",
      detailHref: `/income/${row.id}`,
      partyLabel: row.partyName ? `From: ${row.partyName}` : null,
      isCredit: true,
      isDebit: false,
      isTransfer: false,
    };
  }
  if (row.type === "expense") {
    return {
      label: row.category?.name ? `Debit · ${row.category.name}` : "Debit",
      variant: "expense",
      detailHref: `/expenses/${row.id}`,
      partyLabel: row.partyName ? `To: ${row.partyName}` : null,
      isCredit: false,
      isDebit: true,
      isTransfer: false,
    };
  }

  const transferLabels: Record<string, string> = {
    transfer: "Account Transfer",
    deposit: "Bank Deposit",
    withdrawal: "Cash Withdrawal",
  };
  return {
    label: transferLabels[row.type] || "Transfer",
    variant: "transfer",
    detailHref: `/accounts/${row.accountId}`,
    partyLabel: row.targetAccount?.name
      ? `${row.account?.name || "Account"} -> ${row.targetAccount.name}`
      : row.partyName,
    isCredit: false,
    isDebit: false,
    isTransfer: true,
  };
}

export function PaymentsHistoryManager({
  employees,
  initialTransactions,
  initialTotal,
  accounts,
  currencySymbol = "৳",
}: {
  employees: EmployeeRow[];
  initialTransactions: PaymentTransactionRow[];
  initialTotal: number;
  accounts: AccountOption[];
  currencySymbol?: string;
}) {
  const router = useRouter();
  const [items, setItems] =
    React.useState<PaymentTransactionRow[]>(initialTransactions);
  const [totalCount, setTotalCount] = React.useState(initialTotal);
  const [loading, setLoading] = React.useState(false);

  // Filters
  const [source, setSource] = React.useState<PaymentSourceFilter>("all");
  const [search, setSearch] = React.useState("");
  const [accountId, setAccountId] = React.useState("");
  const [paymentMethod, setPaymentMethod] = React.useState("all");
  const [monthFilter, setMonthFilter] = React.useState("");
  const [startDate, setStartDate] = React.useState("");
  const [endDate, setEndDate] = React.useState("");

  // Record Staff Payment modal
  const [payOpen, setPayOpen] = React.useState(false);
  const [payLoading, setPayLoading] = React.useState(false);
  const [payEmployeeId, setPayEmployeeId] = React.useState(
    employees[0]?.id || ""
  );
  const [payMonth, setPayMonth] = React.useState(
    new Date().toISOString().slice(0, 7)
  );
  const [payDate, setPayDate] = React.useState(
    new Date().toISOString().slice(0, 10)
  );
  const [payAmount, setPayAmount] = React.useState("");
  const [payMethod, setPayMethod] = React.useState("bank");
  const [payAccountId, setPayAccountId] = React.useState(accounts[0]?.id || "");
  const [payPurpose, setPayPurpose] = React.useState("Monthly Salary");
  const [payDescription, setPayDescription] = React.useState("");
  const [paySendEmail, setPaySendEmail] = React.useState(true);
  const [emailingId, setEmailingId] = React.useState<string | null>(null);

  // Delete & Voucher Preview modals
  const [deleting, setDeleting] = React.useState<PaymentTransactionRow | null>(
    null
  );
  const [deleteLoading, setDeleteLoading] = React.useState(false);
  const [voucher, setVoucher] = React.useState<PrintableDocument | null>(null);

  const fetchTransactions = React.useCallback(
    async (overrideSource?: PaymentSourceFilter) => {
      const activeSource = overrideSource ?? source;
      setLoading(true);
      try {
        const params = new URLSearchParams();
        params.set("type", "all");
        params.set("limit", "250");
        if (activeSource && activeSource !== "all") {
          params.set("source", activeSource);
        }
        if (search.trim()) params.set("search", search.trim());
        if (accountId) params.set("accountId", accountId);
        if (paymentMethod && paymentMethod !== "all") {
          params.set("paymentMethod", paymentMethod);
        }
        if (monthFilter) params.set("month", monthFilter);
        if (startDate) params.set("startDate", startDate);
        if (endDate) params.set("endDate", endDate);

        const res = await fetch(`/api/transactions?${params.toString()}`);
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to load payment history");
        }
        setItems(data.items || []);
        setTotalCount(
          typeof data.total === "number" ? data.total : (data.items || []).length
        );
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Failed to load payment history"
        );
      } finally {
        setLoading(false);
      }
    },
    [source, search, accountId, paymentMethod, monthFilter, startDate, endDate]
  );

  function handleSourceChange(nextSource: PaymentSourceFilter) {
    setSource(nextSource);
    void fetchTransactions(nextSource);
  }

  function handleResetFilters() {
    setSource("all");
    setSearch("");
    setAccountId("");
    setPaymentMethod("all");
    setMonthFilter("");
    setStartDate("");
    setEndDate("");
    setLoading(true);
    fetch("/api/transactions?type=all&limit=250")
      .then((res) => res.json())
      .then((data) => {
        setItems(data.items || []);
        setTotalCount(
          typeof data.total === "number" ? data.total : (data.items || []).length
        );
      })
      .catch(() => toast.error("Failed to reset payment history"))
      .finally(() => setLoading(false));
  }

  async function handleRecordStaffPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!payEmployeeId) {
      toast.error("Please select a teacher or employee");
      return;
    }
    setPayLoading(true);
    try {
      const res = await fetch("/api/employee-payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: payEmployeeId,
          paymentMonth: payMonth,
          paymentDate: payDate,
          amount: payAmount,
          paymentMethod: payMethod,
          accountId: payAccountId,
          purpose: payPurpose,
          description: payDescription,
          sendEmail: paySendEmail,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to record payment");
      }
      if (data.emailResult?.sent) {
        toast.success(
          `Staff payment recorded & PDF invoice emailed to ${data.emailResult.recipient}`
        );
      } else if (
        paySendEmail &&
        data.emailResult &&
        !data.emailResult.skipped &&
        data.emailResult.reason
      ) {
        toast.warning(
          `Staff payment recorded, but email failed: ${data.emailResult.reason}`
        );
      } else {
        toast.success("Staff payment recorded and posted to payment history");
      }
      setPayOpen(false);
      setPayAmount("");
      setPayDescription("");
      await fetchTransactions();
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error saving payment");
    } finally {
      setPayLoading(false);
    }
  }

  async function handleSendStaffInvoiceEmail(row: PaymentTransactionRow) {
    setEmailingId(row.id);
    try {
      const res = await fetch(`/api/employee-payments/${row.id}/email`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to send invoice email");
        return;
      }
      toast.success(
        `Invoice PDF emailed to ${data.result?.recipient || "employee"}`
      );
    } finally {
      setEmailingId(null);
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    setDeleteLoading(true);
    try {
      const endpoint = deleting.purchaseId
        ? `/api/purchases/${deleting.purchaseId}`
        : `/api/transactions/${deleting.id}`;
      const res = await fetch(endpoint, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to delete payment record");
      }
      toast.success("Payment record deleted and account balance reversed");
      setDeleting(null);
      await fetchTransactions();
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setDeleteLoading(false);
    }
  }

  function toVoucher(row: PaymentTransactionRow): PrintableDocument | null {
    if (row.type !== "income" && row.type !== "expense") return null;
    return {
      docKind: row.type,
      referenceNumber: row.referenceNumber,
      title: row.title,
      description: row.description,
      amount: row.amount,
      transactionDate: row.transactionDate,
      paymentMethod: row.paymentMethod,
      accountName: row.account?.name || "Account",
      categoryName:
        row.category?.name ||
        (row.employeeId
          ? "Teacher & Staff Payment"
          : row.purchaseId
            ? "Purchase"
            : undefined),
      categoryCode: row.category?.code,
      partyName: row.employee?.name || row.partyName,
      lineItems: row.lineItems,
    };
  }

  function handleExportPdf() {
    downloadTableReportPdf({
      title: "Complete Payment History Ledger",
      subtitle: `Source: ${
        SOURCE_TABS.find((t) => t.value === source)?.label || "All Payments"
      } · Showing ${items.length} entries`,
      columns: [
        "Date",
        "Reference",
        "Type",
        "Title & Party",
        "Account",
        "Method",
        "Amount",
      ],
      rows: items.map((row) => {
        const meta = getPaymentMeta(row);
        const sign = meta.isCredit ? "+" : meta.isDebit ? "-" : "";
        return [
          formatDateDisplay(row.transactionDate),
          row.referenceNumber,
          meta.label,
          row.title + (meta.partyLabel ? ` (${meta.partyLabel})` : ""),
          row.targetAccount?.name
            ? `${row.account?.name || ""} -> ${row.targetAccount.name}`
            : row.account?.name || "-",
          PAYMENT_METHOD_LABELS[row.paymentMethod] || row.paymentMethod,
          `${sign}${currencySymbol}${row.amount}`,
        ];
      }),
      summaryLines: [
        ["Total Credit (Money In)", `+${formatCurrency(totalCredit, currencySymbol)}`],
        ["Total Debit (Money Out)", `-${formatCurrency(totalDebit, currencySymbol)}`],
        ["Transfers / Bank & Cash", formatCurrency(totalTransfers, currencySymbol)],
      ],
      filename: `payment-history-${new Date().toISOString().slice(0, 10)}.pdf`,
    });
  }

  const totalCredit = sumMoney(
    items.filter((i) => i.type === "income").map((i) => i.amount)
  );
  const totalDebit = sumMoney(
    items.filter((i) => i.type === "expense").map((i) => i.amount)
  );
  const totalTransfers = sumMoney(
    items
      .filter(
        (i) =>
          i.type === "transfer" ||
          i.type === "deposit" ||
          i.type === "withdrawal"
      )
      .map((i) => i.amount)
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            All Payment History
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Unified company payment ledger: Credit receipts, Debit expenses,
            Teacher &amp; Staff salaries, Purchases, and Account transfers
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/income/new">
            <Button variant="success" size="sm">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Credit
            </Button>
          </Link>
          <Link href="/expenses/new">
            <Button variant="destructive" size="sm">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Debit
            </Button>
          </Link>
          <Button
            type="button"
            size="sm"
            onClick={() => setPayOpen(true)}
            disabled={employees.length === 0 || accounts.length === 0}
          >
            <Wallet className="h-4 w-4" aria-hidden="true" />
            Record Staff Payment
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportPdf}
            disabled={items.length === 0}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Export PDF
          </Button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">Showing Entries</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
              {items.length}
              {totalCount > items.length ? (
                <span className="ml-1.5 text-xs font-normal text-slate-500">
                  of {totalCount}
                </span>
              ) : null}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">
              Total Credit (Money In)
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-700">
              +{formatCurrency(totalCredit, currencySymbol)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">
              Total Debit (Money Out)
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-rose-700">
              -{formatCurrency(totalDebit, currencySymbol)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">
              Transfers / Bank &amp; Cash
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-blue-700">
              {formatCurrency(totalTransfers, currencySymbol)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filter Bar */}
      <Card>
        <CardContent className="p-4 sm:p-5 space-y-4">
          <div
            role="tablist"
            aria-label="Filter payments by module"
            className="flex flex-wrap gap-2 border-b border-slate-100 pb-3"
          >
            {SOURCE_TABS.map((tab) => {
              const active = source === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleSourceChange(tab.value)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? "bg-brand-700 text-white shadow-xs"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void fetchTransactions();
            }}
            className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 items-end"
          >
            <div className="sm:col-span-2 lg:col-span-2 xl:col-span-2 min-w-0">
              <Label htmlFor="pay-search" step={1}>Search</Label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />
                <Input
                  id="pay-search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Title, party, ref..."
                  className="pl-9"
                />
              </div>
            </div>

            <div className="min-w-0">
              <Label htmlFor="pay-account" step={2}>Account</Label>
              <Select
                id="pay-account"
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
              >
                <option value="">All Accounts</option>
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="min-w-0">
              <Label htmlFor="pay-method" step={3}>Method</Label>
              <Select
                id="pay-method"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
              >
                <option value="all">All Methods</option>
                {PAYMENT_METHOD_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </Select>
            </div>

            <div className="min-w-0">
              <Label htmlFor="pay-month" step={4}>Month</Label>
              <Input
                id="pay-month"
                type="month"
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
              />
            </div>

            <div className="min-w-0">
              <Label htmlFor="pay-from" step={5}>From Date</Label>
              <Input
                id="pay-from"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>

            <div className="min-w-0">
              <Label htmlFor="pay-to" step={6}>To Date</Label>
              <Input
                id="pay-to"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>

            <div className="col-span-full flex flex-wrap justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleResetFilters}
                disabled={loading}
              >
                Reset
              </Button>
              <Button type="submit" variant="secondary" size="sm" disabled={loading}>
                {loading ? "Filtering..." : "Apply Filters"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Unified Payments Table */}
      <Card>
        {items.length === 0 ? (
          <EmptyState
            icon={ArrowLeftRight}
            title="No payment history found"
            description="No credit receipts, debits, staff salaries, purchases, or transfers match your current filters."
          />
        ) : (
          <div
            className="table-wrapper"
            tabIndex={0}
            role="region"
            aria-label="Complete company payment history"
          >
            <table className="w-full text-left text-sm">
              <caption className="visually-hidden">
                Complete payment history across credit, debit, staff payments,
                purchases, and account transfers
              </caption>
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th scope="col" className="px-4 py-3.5">
                    Date
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Reference
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Title &amp; Party
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Type / Module
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Account &amp; Method
                  </th>
                  <th scope="col" className="px-4 py-3.5 text-right">
                    Amount
                  </th>
                  <th scope="col" className="px-4 py-3.5 text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((row) => {
                  const meta = getPaymentMeta(row);
                  const canVoucher =
                    row.type === "income" || row.type === "expense";
                  const voucherDoc = canVoucher ? toVoucher(row) : null;

                  return (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5 whitespace-nowrap text-slate-600">
                        {formatDateDisplay(row.transactionDate)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap font-mono text-xs text-slate-500">
                        {row.referenceNumber}
                      </td>
                      <td className="px-4 py-3.5">
                        <Link
                          href={meta.detailHref}
                          className="font-medium text-brand-800 hover:underline"
                        >
                          {row.title}
                        </Link>
                        {meta.partyLabel ? (
                          <p className="text-xs text-slate-500">
                            {meta.partyLabel}
                          </p>
                        ) : null}
                        {row.attachments && row.attachments.length > 0 ? (
                          <div className="mt-1 flex flex-wrap gap-1.5">
                            {row.attachments.map((att) => (
                              <a
                                key={att.id}
                                href={att.url || `/api/attachments/${att.id}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[11px] text-brand-700 hover:bg-slate-200"
                              >
                                <Paperclip
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                                {att.fileName}
                              </a>
                            ))}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <Badge variant={meta.variant}>{meta.label}</Badge>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-slate-600">
                        <p>
                          {row.account?.name || "-"}
                          {row.targetAccount?.name
                            ? ` → ${row.targetAccount.name}`
                            : ""}
                        </p>
                        <p className="text-xs text-slate-400">
                          {PAYMENT_METHOD_LABELS[row.paymentMethod] ||
                            row.paymentMethod}
                        </p>
                      </td>
                      <td
                        className={`px-4 py-3.5 whitespace-nowrap text-right font-semibold tabular-nums ${
                          meta.isCredit
                            ? "text-emerald-700"
                            : meta.isDebit
                              ? "text-rose-700"
                              : "text-blue-700"
                        }`}
                      >
                        {meta.isCredit ? "+" : meta.isDebit ? "-" : ""}
                        {formatCurrency(row.amount, currencySymbol)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <Link
                            href={meta.detailHref}
                            aria-label={`View details ${row.title}`}
                            title="View Details"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
                          >
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          </Link>

                          {voucherDoc ? (
                            <>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                title="Print / A4 Preview"
                                aria-label={`View voucher ${row.referenceNumber}`}
                                onClick={() => setVoucher(voucherDoc)}
                              >
                                <FileText
                                  className="h-4 w-4 text-slate-600"
                                  aria-hidden="true"
                                />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                title="Download PDF"
                                aria-label={`Download PDF ${row.referenceNumber}`}
                                onClick={() =>
                                  downloadTransactionVoucherPdf({
                                    kind:
                                      row.type === "income"
                                        ? "income"
                                        : "expense",
                                    referenceNumber: row.referenceNumber,
                                    title: row.title,
                                    description: row.description,
                                    amount: row.amount,
                                    transactionDate: row.transactionDate,
                                    paymentMethod: row.paymentMethod,
                                    accountName: row.account?.name || "Account",
                                    categoryName:
                                      row.category?.name ||
                                      (row.employeeId
                                        ? "Teacher & Staff Payment"
                                        : row.purchaseId
                                          ? "Purchase"
                                          : undefined),
                                    categoryCode: row.category?.code,
                                    partyName: row.employee?.name || row.partyName,
                                    lineItems: row.lineItems,
                                    currencySymbol,
                                  })
                                }
                              >
                                <Download
                                  className="h-4 w-4 text-brand-700"
                                  aria-hidden="true"
                                />
                              </Button>
                            </>
                          ) : null}

                          {row.employeeId ? (
                            <>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                title="Send Invoice PDF via Gmail SMTP"
                                aria-label={`Email invoice ${row.referenceNumber}`}
                                disabled={emailingId === row.id}
                                onClick={() => handleSendStaffInvoiceEmail(row)}
                              >
                                <Mail
                                  className={`h-4 w-4 ${
                                    emailingId === row.id
                                      ? "animate-pulse text-slate-400"
                                      : "text-indigo-600"
                                  }`}
                                  aria-hidden="true"
                                />
                              </Button>
                              <Link
                                href={`/ledger/${row.employeeId}`}
                                title="Manage in Teacher & Staff Ledger"
                                aria-label={`Manage ${row.title} in ledger`}
                                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-amber-700 hover:bg-amber-50"
                              >
                                <ExternalLink
                                  className="h-4 w-4"
                                  aria-hidden="true"
                                />
                              </Link>
                            </>
                          ) : null}

                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            title="Delete & reverse balance"
                            aria-label={`Delete ${row.title}`}
                            onClick={() => setDeleting(row)}
                          >
                            <Trash2
                              className="h-4 w-4 text-rose-600"
                              aria-hidden="true"
                            />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Record Staff Payment Modal */}
      <ModalDialog
        open={payOpen}
        onClose={() => setPayOpen(false)}
        title="Record Teacher / Employee Payment"
        description="Creates an official payout record, updates the selected account balance, and posts to Payment History."
      >
        <form onSubmit={handleRecordStaffPayment} className="space-y-4">
          <div>
            <Label htmlFor="hist-emp-select" step={1} required>
              Teacher / Employee
            </Label>
            <Select
              id="hist-emp-select"
              value={payEmployeeId}
              onChange={(e) => setPayEmployeeId(e.target.value)}
            >
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name} ({emp.designation})
                </option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="hist-pay-month" step={2} required>
                Salary / Honorarium Month
              </Label>
              <Input
                id="hist-pay-month"
                type="month"
                value={payMonth}
                onChange={(e) => setPayMonth(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="hist-pay-date" step={3} required>
                Payment Date
              </Label>
              <Input
                id="hist-pay-date"
                type="date"
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="hist-pay-amount" step={4} required>
                Amount
              </Label>
              <Input
                id="hist-pay-amount"
                type="number"
                step="0.01"
                min="0.01"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                placeholder="15000.00"
                required
              />
            </div>
            <div>
              <Label htmlFor="hist-pay-method" step={5} required>
                Payment Method
              </Label>
              <Select
                id="hist-pay-method"
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value)}
              >
                {PAYMENT_METHOD_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="hist-pay-account" step={6} required>
                Paid From Account
              </Label>
              <Select
                id="hist-pay-account"
                value={payAccountId}
                onChange={(e) => setPayAccountId(e.target.value)}
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name} (Bal: {acc.currentBalance})
                  </option>
                ))}
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="hist-pay-purpose" step={7} required>
                Purpose
              </Label>
              <Input
                id="hist-pay-purpose"
                value={payPurpose}
                onChange={(e) => setPayPurpose(e.target.value)}
                required
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="hist-pay-notes" step={8}>Notes (Optional)</Label>
              <Textarea
                id="hist-pay-notes"
                rows={2}
                value={payDescription}
                onChange={(e) => setPayDescription(e.target.value)}
              />
            </div>
            {(() => {
              const selectedEmp = employees.find(
                (item) => item.id === payEmployeeId
              );
              return (
                <div className="sm:col-span-2 flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
                  <input
                    id="hist-pay-send-email"
                    type="checkbox"
                    checked={Boolean(selectedEmp?.email) && paySendEmail}
                    disabled={!selectedEmp?.email}
                    onChange={(e) => setPaySendEmail(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-brand-700"
                  />
                  <label
                    htmlFor="hist-pay-send-email"
                    className="text-xs text-slate-700"
                  >
                    <strong>Send Invoice PDF via Email</strong>
                    <span className="block text-slate-500">
                      {selectedEmp?.email
                        ? `Emails ${selectedEmp.email} automatically with the A4 PDF invoice attached.`
                        : "Selected teacher/employee does not have an email address."}
                    </span>
                  </label>
                </div>
              );
            })()}
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPayOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={payLoading}>
              {payLoading ? "Recording..." : "Save Payment"}
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete payment record?"
        description={
          deleting
            ? deleting.purchaseId
              ? `This will cascade-delete purchase "${deleting.title}" (${deleting.referenceNumber}), any auto-created asset, and restore the paid account balance.`
              : deleting.employeeId
                ? `This will cascade-delete staff payment "${deleting.title}" (${deleting.referenceNumber}) and restore the paid account balance.`
                : `This will delete "${deleting.title}" (${deleting.referenceNumber}) and reverse its account balance effect.`
            : ""
        }
        isLoading={deleteLoading}
        onConfirm={handleDelete}
        onCancel={() => setDeleting(null)}
      />

      {/* A4 Voucher Preview */}
      <VoucherPreviewModal
        voucher={voucher}
        onClose={() => setVoucher(null)}
        currencySymbol={currencySymbol}
      />
    </div>
  );
}
