"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Download,
  Edit3,
  Eye,
  FileText,
  Paperclip,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { formatCurrency, sumMoney } from "@/lib/money";
import type { TransactionLineItem } from "@/entities/Transaction";
import { formatDateDisplay, PAYMENT_METHOD_LABELS, PAYMENT_METHOD_OPTIONS } from "@/lib/utils";
import { downloadTransactionVoucherPdf } from "@/lib/pdf/voucher-pdf";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/form-controls";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ModalDialog } from "@/components/ui/modal-dialog";
import {
  TransactionForm,
  type AccountOption,
  type CategoryOption,
  type EditableTransaction,
} from "./transaction-form";
import {
  VoucherPreviewModal,
  type PrintableDocument,
} from "./voucher-preview-modal";

export interface TransactionRow {
  id: string;
  referenceNumber: string;
  type: "income" | "expense";
  title: string;
  description: string | null;
  amount: string;
  transactionDate: string;
  paymentMethod: EditableTransaction["paymentMethod"];
  accountId: string;
  categoryId: string | null;
  partyName: string | null;
  notes: string | null;
  lineItems?: TransactionLineItem[] | null;
  account?: { id: string; name: string } | null;
  category?: { id: string; code?: string | null; name: string; color?: string } | null;
  attachments?: Array<{ id: string; fileName: string; mimeType: string; fileSize: number; url?: string | null }>;
}

export function TransactionsManager({
  kind,
  initialItems,
  accounts,
  categories,
  currencySymbol = "৳",
}: {
  kind: "income" | "expense";
  initialItems: TransactionRow[];
  accounts: AccountOption[];
  categories: CategoryOption[];
  currencySymbol?: string;
}) {
  const router = useRouter();
  const [items, setItems] = React.useState<TransactionRow[]>(initialItems);
  const [loading, setLoading] = React.useState(false);

  // Filters
  const [search, setSearch] = React.useState("");
  const [categoryId, setCategoryId] = React.useState("");
  const [paymentMethod, setPaymentMethod] = React.useState("all");
  const [startDate, setStartDate] = React.useState("");
  const [endDate, setEndDate] = React.useState("");

  // Modals
  const [editing, setEditing] = React.useState<TransactionRow | null>(null);
  const [deleting, setDeleting] = React.useState<TransactionRow | null>(null);
  const [deleteLoading, setDeleteLoading] = React.useState(false);
  const [voucher, setVoucher] = React.useState<PrintableDocument | null>(null);

  const isIncome = kind === "income";

  const fetchFiltered = React.useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ type: kind });
      if (search.trim()) params.set("search", search.trim());
      if (categoryId) params.set("categoryId", categoryId);
      if (paymentMethod && paymentMethod !== "all")
        params.set("paymentMethod", paymentMethod);
      if (startDate) params.set("startDate", startDate);
      if (endDate) params.set("endDate", endDate);

      const res = await fetch(`/api/transactions?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to load records");
        return;
      }
      setItems(json.items || []);
    } catch {
      toast.error("Failed to fetch transactions");
    } finally {
      setLoading(false);
    }
  }, [kind, search, categoryId, paymentMethod, startDate, endDate]);

  async function handleConfirmDelete() {
    if (!deleting) return;
    setDeleteLoading(true);
    try {
      const res = await fetch(`/api/transactions/${deleting.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Delete failed");
        return;
      }
      toast.success(
        `${isIncome ? "Credit" : "Debit"} deleted and account balance reversed`
      );
      setDeleting(null);
      await fetchFiltered();
      router.refresh();
    } catch {
      toast.error("Network error while deleting");
    } finally {
      setDeleteLoading(false);
    }
  }

  function toVoucher(row: TransactionRow): PrintableDocument {
    return {
      docKind: kind,
      referenceNumber: row.referenceNumber,
      title: row.title,
      description: row.description,
      amount: row.amount,
      transactionDate: row.transactionDate,
      paymentMethod: row.paymentMethod,
      accountName: row.account?.name || "Account",
      categoryName: row.category?.name,
      categoryCode: row.category?.code,
      partyName: row.partyName,
      lineItems: row.lineItems,
    };
  }

  const totalFiltered = sumMoney(items.map((i) => i.amount));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {isIncome ? "Credit Management" : "Debit Management"}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {isIncome
              ? "Track course fees, mentorship revenue, and generate official credit receipts"
              : "Record company debits, attach receipts, and generate payment vouchers"}
          </p>
        </div>
        <Link href={isIncome ? "/income/new" : "/expenses/new"}>
          <Button variant={isIncome ? "success" : "destructive"}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {isIncome ? "Add Credit" : "Add Debit"}
          </Button>
        </Link>
      </div>

      {/* Summary & Search Filters */}
      <Card>
        <CardContent className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="text-sm text-slate-600">
              Showing <strong className="text-slate-900">{items.length}</strong>{" "}
              {items.length === 1 ? "entry" : "entries"}
            </div>
            <div className="text-sm">
              <span className="text-slate-500 mr-2">Total:</span>
              <span
                className={`text-lg font-bold tabular-nums ${
                  isIncome ? "text-emerald-700" : "text-rose-700"
                }`}
              >
                {formatCurrency(totalFiltered, currencySymbol)}
              </span>
            </div>
          </div>

          <search>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void fetchFiltered();
              }}
              className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 items-end"
            >
              <div className="sm:col-span-2 lg:col-span-2 xl:col-span-2 min-w-0">
                <Label htmlFor="filter-q" className="text-xs">
                  Search
                </Label>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <Input
                    id="filter-q"
                    type="search"
                    placeholder="Title, reference, party..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </div>

              <div className="min-w-0">
                <Label htmlFor="filter-cat" className="text-xs">
                  Category
                </Label>
                <Select
                  id="filter-cat"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                >
                  <option value="">All Categories</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="min-w-0">
                <Label htmlFor="filter-method" className="text-xs">
                  Method
                </Label>
                <Select
                  id="filter-method"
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
                <Label htmlFor="filter-from" className="text-xs">
                  From Date
                </Label>
                <Input
                  id="filter-from"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>

              <div className="min-w-0">
                <Label htmlFor="filter-to" className="text-xs">
                  To Date
                </Label>
                <Input
                  id="filter-to"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>

              <div className="col-span-full flex flex-wrap items-center justify-end gap-2 pt-1">
                <Button type="submit" disabled={loading} className="w-full sm:w-auto">
                  {loading ? "Filtering..." : "Apply Filters"}
                </Button>
              </div>
            </form>
          </search>
        </CardContent>
      </Card>

      {/* Transactions Table */}
      <Card>
        <CardContent className="p-0">
          {items.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title={isIncome ? "No credit entries found" : "No debit entries found"}
                description={
                  isIncome
                    ? "Add a new credit transaction or adjust your search filters."
                    : "Record a new debit or adjust your search filters."
                }
                action={
                  <Link href={isIncome ? "/income/new" : "/expenses/new"}>
                    <Button size="sm" variant={isIncome ? "success" : "destructive"}>
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      {isIncome ? "Add Credit" : "Add Debit"}
                    </Button>
                  </Link>
                }
              />
            </div>
          ) : (
            <div
              className="table-wrapper"
              tabIndex={0}
              role="region"
              aria-label={isIncome ? "Credit history" : "Debit history"}
            >
              <table className="w-full text-sm text-left border-collapse">
                <caption className="visually-hidden">
                  {isIncome ? "Credit transactions list" : "Debit transactions list"}
                </caption>
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-medium">Date</th>
                    <th scope="col" className="px-4 py-3 font-medium">Reference</th>
                    <th scope="col" className="px-4 py-3 font-medium">Title &amp; Party</th>
                    <th scope="col" className="px-4 py-3 font-medium">Category</th>
                    <th scope="col" className="px-4 py-3 font-medium">Account &amp; Method</th>
                    <th scope="col" className="px-4 py-3 font-medium text-right">Amount</th>
                    <th scope="col" className="px-4 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5 whitespace-nowrap text-slate-600">
                        {formatDateDisplay(row.transactionDate)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap font-mono text-xs text-slate-500">
                        {row.referenceNumber}
                      </td>
                      <td className="px-4 py-3.5">
                        <Link
                          href={`/${isIncome ? "income" : "expenses"}/${row.id}`}
                          className="font-medium text-brand-800 hover:underline"
                        >
                          {row.title}
                        </Link>
                        {row.partyName ? (
                          <p className="text-xs text-slate-500">
                            {isIncome ? "From: " : "To: "}
                            {row.partyName}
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
                                <Paperclip className="h-3 w-3" aria-hidden="true" />
                                {att.fileName}
                              </a>
                            ))}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <Badge variant={isIncome ? "income" : "expense"}>
                          {row.category?.code ? `${row.category.code} · ` : ""}
                          {row.category?.name || "Uncategorized"}
                          {row.lineItems && row.lineItems.length > 1
                            ? ` (+${row.lineItems.length - 1})`
                            : ""}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-slate-600">
                        <p>{row.account?.name || "-"}</p>
                        <p className="text-xs text-slate-400">
                          {PAYMENT_METHOD_LABELS[row.paymentMethod] || row.paymentMethod}
                        </p>
                      </td>
                      <td
                        className={`px-4 py-3.5 whitespace-nowrap text-right font-semibold tabular-nums ${
                          isIncome ? "text-emerald-700" : "text-rose-700"
                        }`}
                      >
                        {formatCurrency(row.amount, currencySymbol)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <Link
                            href={`/${isIncome ? "income" : "expenses"}/${row.id}`}
                            aria-label={`View details ${row.title}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
                          >
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          </Link>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`View voucher ${row.referenceNumber}`}
                            onClick={() => setVoucher(toVoucher(row))}
                          >
                            <FileText className="h-4 w-4 text-slate-600" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Download PDF ${row.referenceNumber}`}
                            onClick={() =>
                              downloadTransactionVoucherPdf({
                                kind,
                                referenceNumber: row.referenceNumber,
                                title: row.title,
                                description: row.description,
                                amount: row.amount,
                                transactionDate: row.transactionDate,
                                paymentMethod: row.paymentMethod,
                                accountName: row.account?.name || "Account",
                                categoryName: row.category?.name,
                                categoryCode: row.category?.code,
                                partyName: row.partyName,
                                lineItems: row.lineItems,
                                currencySymbol,
                              })
                            }
                          >
                            <Download className="h-4 w-4 text-brand-700" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Edit ${row.title}`}
                            onClick={() => setEditing(row)}
                          >
                            <Edit3 className="h-4 w-4 text-slate-600" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Delete ${row.title}`}
                            onClick={() => setDeleting(row)}
                          >
                            <Trash2 className="h-4 w-4 text-rose-600" aria-hidden="true" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit Modal */}
      <ModalDialog
        open={Boolean(editing)}
        title={isIncome ? "Edit Credit" : "Edit Debit"}
        description="Saving changes automatically reconciles your account balance."
        onClose={() => setEditing(null)}
        maxWidthClass="w-[min(95vw,680px)]"
      >
        {editing ? (
          <TransactionForm
            kind={kind}
            accounts={accounts}
            categories={categories}
            initialData={editing}
            onSuccess={() => {
              setEditing(null);
              void fetchFiltered();
            }}
          />
        ) : null}
      </ModalDialog>

      {/* Printable Voucher / Receipt Modal */}
      <VoucherPreviewModal
        voucher={voucher}
        currencySymbol={currencySymbol}
        onClose={() => setVoucher(null)}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleting)}
        title={`Delete ${isIncome ? "Credit" : "Debit"}?`}
        description={
          deleting
            ? `Are you sure you want to delete "${deleting.title}" (${deleting.referenceNumber}) for ${formatCurrency(deleting.amount, currencySymbol)}? The account balance will be automatically reversed.`
            : ""
        }
        confirmLabel="Yes, Delete & Reverse"
        isLoading={deleteLoading}
        onCancel={() => setDeleting(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
