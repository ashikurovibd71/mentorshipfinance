"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Banknote,
  Download,
  Edit3,
  Landmark,
  Printer,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/money";
import { formatDateDisplay, PAYMENT_METHOD_LABELS } from "@/lib/utils";
import { downloadTableReportPdf } from "@/lib/pdf/voucher-pdf";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/form-controls";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ModalDialog } from "@/components/ui/modal-dialog";
import type { AccountItem } from "./accounts-manager";

interface StatementEntry {
  id: string;
  referenceNumber: string;
  date: string;
  type: string;
  title: string;
  categoryName: string | null;
  counterparty: string | null;
  paymentMethod: string;
  inflow: string;
  outflow: string;
  runningBalance: string;
}

export function AccountDetailClient({
  initialAccount,
  initialPeriodStartBalance,
  initialClosingBalance,
  initialEntries,
  currencySymbol = "৳",
}: {
  initialAccount: AccountItem;
  initialPeriodStartBalance: string;
  initialClosingBalance: string;
  initialEntries: StatementEntry[];
  currencySymbol?: string;
}) {
  const router = useRouter();
  const [account, setAccount] = React.useState(initialAccount);
  const [entries, setEntries] = React.useState(initialEntries);
  const [periodStartBalance, setPeriodStartBalance] = React.useState(
    initialPeriodStartBalance
  );
  const [closingBalance, setClosingBalance] = React.useState(
    initialClosingBalance
  );
  const [startDate, setStartDate] = React.useState("");
  const [endDate, setEndDate] = React.useState("");

  const [editOpen, setEditOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);

  // Edit form
  const [accName, setAccName] = React.useState(account.name);
  const [accType, setAccType] = React.useState<"bank" | "cash">(account.accountType);
  const [bankName, setBankName] = React.useState(account.bankName || "");
  const [accountNumber, setAccountNumber] = React.useState(account.accountNumber || "");
  const [branch, setBranch] = React.useState(account.branch || "");
  const [openingBalance, setOpeningBalance] = React.useState(account.openingBalance);
  const [notes, setNotes] = React.useState(account.notes || "");

  async function reloadStatement(from = startDate, to = endDate) {
    const params = new URLSearchParams();
    if (from) params.set("startDate", from);
    if (to) params.set("endDate", to);
    const res = await fetch(`/api/accounts/${account.id}?${params.toString()}`);
    if (res.ok) {
      const json = await res.json();
      setAccount(json.account);
      setEntries(json.entries || []);
      setPeriodStartBalance(json.periodStartBalance);
      setClosingBalance(json.closingBalance);
    }
  }

  async function handleUpdateAccount(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch(`/api/accounts/${account.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: accName,
          accountType: accType,
          bankName: accType === "bank" ? bankName : null,
          accountNumber: accType === "bank" ? accountNumber : null,
          branch: accType === "bank" ? branch : null,
          openingBalance,
          notes: notes || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to update account");
        return;
      }
      toast.success("Account updated");
      setEditOpen(false);
      await reloadStatement();
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteAccount() {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/accounts/${account.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Cannot delete account");
        return;
      }
      toast.success("Account deleted");
      router.push("/accounts");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/accounts"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Bank &amp; Cash Accounts
        </Link>

        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4" aria-hidden="true" />
            Print Statement
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              downloadTableReportPdf({
                title: `Account Statement - ${account.name}`,
                subtitle: `${startDate || "Start"} to ${endDate || "Present"}`,
                summaryLines: [
                  ["Period Opening Balance", formatCurrency(periodStartBalance, "BDT ")],
                  ["Period Closing Balance", formatCurrency(closingBalance, "BDT ")],
                ],
                columns: ["Date", "Reference", "Type", "Description", "Inflow", "Outflow", "Balance"],
                rows: entries.map((e) => [
                  formatDateDisplay(e.date),
                  e.referenceNumber,
                  e.type.toUpperCase(),
                  e.title,
                  e.inflow !== "0.00" ? formatCurrency(e.inflow, "BDT ") : "-",
                  e.outflow !== "0.00" ? formatCurrency(e.outflow, "BDT ") : "-",
                  formatCurrency(e.runningBalance, "BDT "),
                ]),
                filename: `statement-${account.name.toLowerCase().replace(/\s+/g, "-")}`,
              })
            }
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Download PDF
          </Button>
          <Button type="button" variant="secondary" size="sm" onClick={() => setEditOpen(true)}>
            <Edit3 className="h-4 w-4" aria-hidden="true" />
            Edit Account
          </Button>
          <Button type="button" variant="destructive" size="sm" onClick={() => setDeleteOpen(true)}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Delete
          </Button>
        </div>
      </div>

      {/* Account Info Card */}
      <Card>
        <CardContent className="p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-3">
            <span
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                account.accountType === "bank"
                  ? "bg-blue-50 text-blue-700"
                  : "bg-amber-50 text-amber-700"
              }`}
            >
              {account.accountType === "bank" ? (
                <Landmark className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Banknote className="h-5 w-5" aria-hidden="true" />
              )}
            </span>
            <div>
              <h1 className="text-xl font-bold text-slate-900">{account.name}</h1>
              <p className="text-sm text-slate-500">
                {account.accountType === "bank"
                  ? `${account.bankName || "Bank"} ${account.accountNumber ? `• Acct: ${account.accountNumber}` : ""} ${account.branch ? `• ${account.branch}` : ""}`
                  : "Cash in Hand"}
              </p>
              {account.notes ? (
                <p className="mt-1 text-xs text-slate-500">{account.notes}</p>
              ) : null}
            </div>
          </div>
          <div className="sm:text-right">
            <p className="text-xs text-slate-500">Current Balance</p>
            <p className="text-3xl font-bold text-slate-900 tabular-nums">
              {formatCurrency(account.currentBalance, currencySymbol)}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              Opening: {formatCurrency(account.openingBalance, currencySymbol)}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Statement */}
      <Card className="print-container">
        <CardHeader className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <CardTitle>Account Statement</CardTitle>
            <CardDescription>
              Full ledger activity with running balance
            </CardDescription>
          </div>
          <div className="no-print flex flex-wrap items-end gap-2 w-full sm:w-auto">
            <div className="min-w-0 flex-1 sm:flex-none">
              <Label htmlFor="ad-from" className="text-xs">From</Label>
              <Input
                id="ad-from"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="h-9 w-full sm:w-36 text-xs"
              />
            </div>
            <div className="min-w-0 flex-1 sm:flex-none">
              <Label htmlFor="ad-to" className="text-xs">To</Label>
              <Input
                id="ad-to"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="h-9 w-full sm:w-36 text-xs"
              />
            </div>
            <Button type="button" size="sm" onClick={() => void reloadStatement()}>
              Filter
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {entries.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="No transactions on this account"
                description="Transactions affecting this account will appear in chronological order."
              />
            </div>
          ) : (
            <div className="table-wrapper" tabIndex={0} role="region" aria-label="Account statement">
              <table className="w-full text-sm text-left border-collapse">
                <caption className="visually-hidden">Account statement</caption>
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-medium">Date</th>
                    <th scope="col" className="px-4 py-3 font-medium">Reference</th>
                    <th scope="col" className="px-4 py-3 font-medium">Particulars</th>
                    <th scope="col" className="px-4 py-3 font-medium">Type</th>
                    <th scope="col" className="px-4 py-3 font-medium text-right">Inflow</th>
                    <th scope="col" className="px-4 py-3 font-medium text-right">Outflow</th>
                    <th scope="col" className="px-4 py-3 font-medium text-right">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr className="bg-slate-50/60 font-medium text-slate-600">
                    <td className="px-4 py-2.5" colSpan={6}>
                      Period Opening Balance
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-slate-900">
                      {formatCurrency(periodStartBalance, currencySymbol)}
                    </td>
                  </tr>
                  {entries.map((entry) => (
                    <tr key={entry.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                        {formatDateDisplay(entry.date)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap font-mono text-xs text-slate-500">
                        {entry.referenceNumber}
                      </td>
                      <td className="px-4 py-3">
                        {entry.type === "income" || entry.type === "expense" ? (
                          <Link
                            href={`/${entry.type === "income" ? "income" : "expenses"}/${entry.id}`}
                            className="font-medium text-brand-800 hover:underline"
                          >
                            {entry.title}
                          </Link>
                        ) : (
                          <p className="font-medium text-slate-900">{entry.title}</p>
                        )}
                        <p className="text-xs text-slate-500">
                          {PAYMENT_METHOD_LABELS[entry.paymentMethod] || entry.paymentMethod}
                          {entry.counterparty ? ` • ${entry.counterparty}` : ""}
                        </p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <Badge
                          variant={
                            entry.type === "income"
                              ? "income"
                              : entry.type === "expense"
                                ? "expense"
                                : entry.type === "transfer"
                                  ? "transfer"
                                  : "default"
                          }
                          className="capitalize"
                        >
                          {entry.type === "income"
                            ? "Credit"
                            : entry.type === "expense"
                              ? "Debit"
                              : entry.type}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-right font-medium text-emerald-700 tabular-nums">
                        {entry.inflow !== "0.00"
                          ? `+${formatCurrency(entry.inflow, currencySymbol)}`
                          : "-"}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-right font-medium text-rose-700 tabular-nums">
                        {entry.outflow !== "0.00"
                          ? `-${formatCurrency(entry.outflow, currencySymbol)}`
                          : "-"}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-right font-semibold text-slate-900 tabular-nums">
                        {formatCurrency(entry.runningBalance, currencySymbol)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <ModalDialog open={editOpen} title="Edit Account" onClose={() => setEditOpen(false)}>
        <form onSubmit={handleUpdateAccount} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <Label htmlFor="ea-name" required>Account Name</Label>
              <Input id="ea-name" required value={accName} onChange={(e) => setAccName(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="ea-type" required>Account Type</Label>
              <Select
                id="ea-type"
                value={accType}
                onChange={(e) => setAccType(e.target.value as "bank" | "cash")}
              >
                <option value="bank">Bank Account</option>
                <option value="cash">Cash Account</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="ea-open" required>Opening Balance</Label>
              <Input
                id="ea-open"
                required
                inputMode="decimal"
                value={openingBalance}
                onChange={(e) => setOpeningBalance(e.target.value)}
              />
            </div>
            {accType === "bank" ? (
              <>
                <div>
                  <Label htmlFor="ea-bank">Bank Name</Label>
                  <Input id="ea-bank" value={bankName} onChange={(e) => setBankName(e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="ea-num">Account Number</Label>
                  <Input id="ea-num" value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} />
                </div>
                <div className="sm:col-span-2">
                  <Label htmlFor="ea-branch">Branch</Label>
                  <Input id="ea-branch" value={branch} onChange={(e) => setBranch(e.target.value)} />
                </div>
              </>
            ) : null}
            <div className="sm:col-span-2">
              <Label htmlFor="ea-notes">Notes</Label>
              <Textarea id="ea-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={submitting}>{submitting ? "Saving..." : "Save Changes"}</Button>
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={deleteOpen}
        title="Delete Account?"
        description={`Are you sure you want to delete "${account.name}"? Accounts with active transactions cannot be deleted until those transactions are removed.`}
        confirmLabel="Yes, Delete Account"
        isLoading={submitting}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={handleDeleteAccount}
      />
    </div>
  );
}
