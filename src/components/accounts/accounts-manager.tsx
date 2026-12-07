"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDownCircle,
  ArrowLeftRight,
  ArrowUpCircle,
  Banknote,
  Download,
  Edit3,
  Eye,
  Landmark,
  Plus,
  Printer,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { addMoney, formatCurrency } from "@/lib/money";
import { formatDateDisplay, PAYMENT_METHOD_OPTIONS, todayIsoDate } from "@/lib/utils";
import { downloadTableReportPdf } from "@/lib/pdf/voucher-pdf";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/form-controls";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ModalDialog } from "@/components/ui/modal-dialog";

export interface AccountItem {
  id: string;
  name: string;
  accountType: "bank" | "cash";
  bankName: string | null;
  accountNumber: string | null;
  branch: string | null;
  openingBalance: string;
  currentBalance: string;
  isDefault: boolean;
  notes: string | null;
}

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

export function AccountsManager({
  initialAccounts,
  currencySymbol = "৳",
}: {
  initialAccounts: AccountItem[];
  currencySymbol?: string;
}) {
  const router = useRouter();
  const [accounts, setAccounts] = React.useState<AccountItem[]>(initialAccounts);
  const [selectedAccountId, setSelectedAccountId] = React.useState<string>(
    initialAccounts[0]?.id || ""
  );
  const [startDate, setStartDate] = React.useState("");
  const [endDate, setEndDate] = React.useState("");
  const [statement, setStatement] = React.useState<{
    account: AccountItem;
    periodStartBalance: string;
    closingBalance: string;
    entries: StatementEntry[];
  } | null>(null);
  const [loadingStmt, setLoadingStmt] = React.useState(false);

  // Modals
  const [accountModalOpen, setAccountModalOpen] = React.useState(false);
  const [editingAccount, setEditingAccount] = React.useState<AccountItem | null>(null);
  const [deletingAccount, setDeletingAccount] = React.useState<AccountItem | null>(null);
  const [movementModalOpen, setMovementModalOpen] = React.useState<"deposit" | "withdrawal" | null>(null);
  const [editingMovementId, setEditingMovementId] = React.useState<string | null>(null);
  const [transferModalOpen, setTransferModalOpen] = React.useState(false);
  const [editingTransferId, setEditingTransferId] = React.useState<string | null>(null);
  const [deletingTx, setDeletingTx] = React.useState<StatementEntry | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  // Account form state
  const [accName, setAccName] = React.useState("");
  const [accType, setAccType] = React.useState<"bank" | "cash">("bank");
  const [bankName, setBankName] = React.useState("");
  const [accountNumber, setAccountNumber] = React.useState("");
  const [branch, setBranch] = React.useState("");
  const [openingBalance, setOpeningBalance] = React.useState("0.00");
  const [accNotes, setAccNotes] = React.useState("");

  // Movement form state
  const [movAccountId, setMovAccountId] = React.useState("");
  const [movAmount, setMovAmount] = React.useState("");
  const [movDate, setMovDate] = React.useState(todayIsoDate());
  const [movTitle, setMovTitle] = React.useState("");
  const [movMethod, setMovMethod] = React.useState("cash");
  const [movDesc, setMovDesc] = React.useState("");

  // Transfer form state
  const [fromAccId, setFromAccId] = React.useState("");
  const [toAccId, setToAccId] = React.useState("");
  const [trfAmount, setTrfAmount] = React.useState("");
  const [trfDate, setTrfDate] = React.useState(todayIsoDate());
  const [trfTitle, setTrfTitle] = React.useState("Bank / Cash Internal Transfer");
  const [trfMethod, setTrfMethod] = React.useState("bank_transfer");
  const [trfDesc, setTrfDesc] = React.useState("");

  const loadAccounts = React.useCallback(async () => {
    const res = await fetch("/api/accounts");
    if (res.ok) {
      const json = await res.json();
      setAccounts(json.accounts || []);
    }
  }, []);

  const loadStatement = React.useCallback(
    async (accId: string, from = startDate, to = endDate) => {
      if (!accId) return;
      setLoadingStmt(true);
      try {
        const params = new URLSearchParams();
        if (from) params.set("startDate", from);
        if (to) params.set("endDate", to);
        const res = await fetch(`/api/accounts/${accId}?${params.toString()}`);
        if (res.ok) {
          setStatement(await res.json());
        }
      } finally {
        setLoadingStmt(false);
      }
    },
    [startDate, endDate]
  );

  React.useEffect(() => {
    if (selectedAccountId) {
      void loadStatement(selectedAccountId);
    }
  }, [selectedAccountId, loadStatement]);

  function openNewAccountModal() {
    setEditingAccount(null);
    setAccName("");
    setAccType("bank");
    setBankName("");
    setAccountNumber("");
    setBranch("");
    setOpeningBalance("0.00");
    setAccNotes("");
    setAccountModalOpen(true);
  }

  function openEditAccountModal(acc: AccountItem) {
    setEditingAccount(acc);
    setAccName(acc.name);
    setAccType(acc.accountType);
    setBankName(acc.bankName || "");
    setAccountNumber(acc.accountNumber || "");
    setBranch(acc.branch || "");
    setOpeningBalance(acc.openingBalance);
    setAccNotes(acc.notes || "");
    setAccountModalOpen(true);
  }

  async function handleSaveAccount(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const url = editingAccount
        ? `/api/accounts/${editingAccount.id}`
        : "/api/accounts";
      const method = editingAccount ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: accName,
          accountType: accType,
          bankName: accType === "bank" ? bankName : null,
          accountNumber: accType === "bank" ? accountNumber : null,
          branch: accType === "bank" ? branch : null,
          openingBalance: openingBalance || "0.00",
          notes: accNotes || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to save account");
        return;
      }
      toast.success(editingAccount ? "Account updated" : "Account created");
      setAccountModalOpen(false);
      await loadAccounts();
      if (json.account?.id) {
        setSelectedAccountId(json.account.id);
        await loadStatement(json.account.id);
      }
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function openEditStatementTx(entry: StatementEntry) {
    const res = await fetch(`/api/transactions/${entry.id}`);
    if (!res.ok) {
      toast.error("Failed to load transaction details");
      return;
    }
    const json = await res.json();
    const tx = json.transaction;
    if (!tx) return;

    if (tx.type === "transfer") {
      setEditingTransferId(tx.id);
      setFromAccId(tx.accountId);
      setToAccId(tx.targetAccountId || "");
      setTrfAmount(tx.amount);
      setTrfDate(tx.transactionDate);
      setTrfMethod(tx.paymentMethod);
      setTrfTitle(tx.title);
      setTrfDesc(tx.description || "");
      setTransferModalOpen(true);
    } else if (tx.type === "deposit" || tx.type === "withdrawal") {
      setEditingMovementId(tx.id);
      setMovAccountId(tx.accountId);
      setMovAmount(tx.amount);
      setMovDate(tx.transactionDate);
      setMovMethod(tx.paymentMethod);
      setMovTitle(tx.title);
      setMovDesc(tx.description || "");
      setMovementModalOpen(tx.type);
    }
  }

  async function handleSaveMovement(e: React.FormEvent) {
    e.preventDefault();
    if (!movementModalOpen) return;
    setSubmitting(true);
    try {
      const url = editingMovementId
        ? `/api/transactions/${editingMovementId}`
        : "/api/accounts/movement";
      const method = editingMovementId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actionType: movementModalOpen,
          accountId: movAccountId,
          amount: movAmount,
          transactionDate: movDate,
          paymentMethod: movMethod,
          title: movTitle,
          description: movDesc || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to save movement");
        return;
      }
      toast.success(
        editingMovementId
          ? "Transaction updated and balance reconciled"
          : movementModalOpen === "deposit"
            ? "Deposit recorded"
            : "Withdrawal recorded"
      );
      setMovementModalOpen(null);
      setEditingMovementId(null);
      await loadAccounts();
      if (selectedAccountId) await loadStatement(selectedAccountId);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveTransfer(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const url = editingTransferId
        ? `/api/transactions/${editingTransferId}`
        : "/api/accounts/transfer";
      const method = editingTransferId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fromAccountId: fromAccId,
          toAccountId: toAccId,
          amount: trfAmount,
          transactionDate: trfDate,
          paymentMethod: trfMethod,
          title: trfTitle,
          description: trfDesc || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Transfer failed");
        return;
      }
      toast.success(
        editingTransferId
          ? "Transfer updated and balances reconciled"
          : "Internal transfer completed without affecting P&L"
      );
      setTransferModalOpen(false);
      setEditingTransferId(null);
      await loadAccounts();
      if (selectedAccountId) await loadStatement(selectedAccountId);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteAccount() {
    if (!deletingAccount) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/accounts/${deletingAccount.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to delete account");
        return;
      }
      toast.success("Account deleted");
      setDeletingAccount(null);
      await loadAccounts();
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteStatementTx() {
    if (!deletingTx) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/transactions/${deletingTx.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to delete entry");
        return;
      }
      toast.success("Transaction reversed and deleted");
      setDeletingTx(null);
      await loadAccounts();
      if (selectedAccountId) await loadStatement(selectedAccountId);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  let totalBank = "0.00";
  let totalCash = "0.00";
  for (const a of accounts) {
    if (a.accountType === "bank") totalBank = addMoney(totalBank, a.currentBalance);
    else totalCash = addMoney(totalCash, a.currentBalance);
  }
  const combinedTotal = addMoney(totalBank, totalCash);

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Bank &amp; Cash Accounts
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Manage bank accounts, cash-in-hand, deposits, withdrawals, and internal transfers.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setEditingMovementId(null);
              setMovAccountId(selectedAccountId || accounts[0]?.id || "");
              setMovAmount("");
              setMovDate(todayIsoDate());
              setMovTitle("Capital / Cash Deposit");
              setMovDesc("");
              setMovementModalOpen("deposit");
            }}
          >
            <ArrowDownCircle className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            Deposit
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setEditingMovementId(null);
              setMovAccountId(selectedAccountId || accounts[0]?.id || "");
              setMovAmount("");
              setMovDate(todayIsoDate());
              setMovTitle("Owner / Cash Withdrawal");
              setMovDesc("");
              setMovementModalOpen("withdrawal");
            }}
          >
            <ArrowUpCircle className="h-4 w-4 text-rose-600" aria-hidden="true" />
            Withdraw
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              setEditingTransferId(null);
              setFromAccId(accounts[0]?.id || "");
              setToAccId(accounts[1]?.id || accounts[0]?.id || "");
              setTrfAmount("");
              setTrfDate(todayIsoDate());
              setTrfTitle("Internal Fund Transfer");
              setTrfDesc("");
              setTransferModalOpen(true);
            }}
          >
            <ArrowLeftRight className="h-4 w-4 text-blue-600" aria-hidden="true" />
            Transfer Funds
          </Button>
          <Button type="button" onClick={openNewAccountModal}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Account
          </Button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="no-print grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Total Company Funds</p>
              <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
                {formatCurrency(combinedTotal, currencySymbol)}
              </p>
            </div>
            <Badge variant="teal">Bank + Cash</Badge>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Total Bank Balance</p>
              <p className="mt-1 text-xl font-bold text-blue-700 tabular-nums">
                {formatCurrency(totalBank, currencySymbol)}
              </p>
            </div>
            <Landmark className="h-6 w-6 text-blue-500" aria-hidden="true" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Total Cash Balance</p>
              <p className="mt-1 text-xl font-bold text-amber-700 tabular-nums">
                {formatCurrency(totalCash, currencySymbol)}
              </p>
            </div>
            <Banknote className="h-6 w-6 text-amber-500" aria-hidden="true" />
          </CardContent>
        </Card>
      </div>

      {/* Individual Accounts Grid */}
      <div className="no-print grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {accounts.map((acc) => {
          const isSelected = acc.id === selectedAccountId;
          return (
            <Card
              key={acc.id}
              className={`transition-colors ${
                isSelected ? "border-brand-600 ring-1 ring-brand-600/20" : "border-slate-200"
              }`}
            >
              <CardContent className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                        acc.accountType === "bank"
                          ? "bg-blue-50 text-blue-700"
                          : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      {acc.accountType === "bank" ? (
                        <Landmark className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Banknote className="h-4 w-4" aria-hidden="true" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <Link
                        href={`/accounts/${acc.id}`}
                        className="block truncate font-semibold text-brand-800 hover:underline text-sm"
                      >
                        {acc.name}
                      </Link>
                      <p className="truncate text-xs text-slate-500">
                        {acc.accountType === "bank"
                          ? acc.bankName || "Bank Account"
                          : "Cash in Hand"}
                      </p>
                    </div>
                  </div>
                  <div className="inline-flex items-center gap-0.5 shrink-0">
                    <Link
                      href={`/accounts/${acc.id}`}
                      aria-label={`View details for ${acc.name}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                    >
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Edit ${acc.name}`}
                      onClick={() => openEditAccountModal(acc)}
                    >
                      <Edit3 className="h-4 w-4 text-slate-500" aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete ${acc.name}`}
                      onClick={() => setDeletingAccount(acc)}
                    >
                      <Trash2 className="h-4 w-4 text-rose-600" aria-hidden="true" />
                    </Button>
                  </div>
                </div>

                <div>
                  <p className="text-xs text-slate-500">Current Balance</p>
                  <p className="text-2xl font-bold text-slate-900 tabular-nums">
                    {formatCurrency(acc.currentBalance, currencySymbol)}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs text-slate-500">
                  <span>
                    Opening: {formatCurrency(acc.openingBalance, currencySymbol)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedAccountId(acc.id)}
                    className="font-medium text-brand-700 hover:underline cursor-pointer"
                  >
                    {isSelected ? "Viewing Statement" : "View Statement"}
                  </button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Account Statement / Transaction History */}
      <Card className="print-container">
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <CardTitle>
              Account Statement{" "}
              {statement?.account ? `— ${statement.account.name}` : ""}
            </CardTitle>
            <CardDescription>
              Chronological inflows, outflows, internal transfers, and running balance
            </CardDescription>
          </div>

          <div className="no-print flex flex-wrap items-end gap-2">
            <div>
              <Label htmlFor="stmt-acc" className="text-xs">Account</Label>
              <Select
                id="stmt-acc"
                value={selectedAccountId}
                onChange={(e) => setSelectedAccountId(e.target.value)}
                className="h-9 w-48 text-xs"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="stmt-from" className="text-xs">From</Label>
              <Input
                id="stmt-from"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="h-9 w-36 text-xs"
              />
            </div>
            <div>
              <Label htmlFor="stmt-to" className="text-xs">To</Label>
              <Input
                id="stmt-to"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="h-9 w-36 text-xs"
              />
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => window.print()}
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              Print
            </Button>
            {statement ? (
              <Button
                type="button"
                size="sm"
                onClick={() =>
                  downloadTableReportPdf({
                    title: `Account Statement - ${statement.account.name}`,
                    subtitle: `${startDate || "Start"} to ${endDate || "Present"}`,
                    summaryLines: [
                      ["Period Opening Balance", formatCurrency(statement.periodStartBalance, "BDT ")],
                      ["Period Closing Balance", formatCurrency(statement.closingBalance, "BDT ")],
                    ],
                    columns: ["Date", "Reference", "Type", "Description", "Inflow", "Outflow", "Balance"],
                    rows: statement.entries.map((e) => [
                      formatDateDisplay(e.date),
                      e.referenceNumber,
                      e.type.toUpperCase(),
                      e.title,
                      e.inflow !== "0.00" ? formatCurrency(e.inflow, "BDT ") : "-",
                      e.outflow !== "0.00" ? formatCurrency(e.outflow, "BDT ") : "-",
                      formatCurrency(e.runningBalance, "BDT "),
                    ]),
                    filename: `statement-${statement.account.name.toLowerCase().replace(/\s+/g, "-")}`,
                  })
                }
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                PDF
              </Button>
            ) : null}
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {loadingStmt ? (
            <div className="p-6 text-sm text-slate-500">Loading statement...</div>
          ) : !statement || statement.entries.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="No transactions for this account"
                description="Income, expenses, deposits, withdrawals, or transfers on this account will appear here."
              />
            </div>
          ) : (
            <div
              className="table-wrapper"
              tabIndex={0}
              role="region"
              aria-label="Account statement ledger"
            >
              <table className="w-full text-sm text-left border-collapse">
                <caption className="visually-hidden">
                  Account transaction statement
                </caption>
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-medium">Date</th>
                    <th scope="col" className="px-4 py-3 font-medium">Reference</th>
                    <th scope="col" className="px-4 py-3 font-medium">Particulars</th>
                    <th scope="col" className="px-4 py-3 font-medium">Type</th>
                    <th scope="col" className="px-4 py-3 font-medium text-right">Inflow</th>
                    <th scope="col" className="px-4 py-3 font-medium text-right">Outflow</th>
                    <th scope="col" className="px-4 py-3 font-medium text-right">Balance</th>
                    <th scope="col" className="no-print px-4 py-3 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr className="bg-slate-50/60 font-medium text-slate-600">
                    <td className="px-4 py-2.5" colSpan={6}>
                      Period Opening Balance
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-slate-900">
                      {formatCurrency(statement.periodStartBalance, currencySymbol)}
                    </td>
                    <td className="no-print" />
                  </tr>
                  {statement.entries.map((entry) => (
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
                        {entry.counterparty ? (
                          <p className="text-xs text-slate-500">{entry.counterparty}</p>
                        ) : null}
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
                      <td className="no-print px-4 py-3 whitespace-nowrap text-right">
                        {entry.type === "income" || entry.type === "expense" ? (
                          <Link
                            href={`/${entry.type === "income" ? "income" : "expenses"}/${entry.id}`}
                            aria-label={`View ${entry.title}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                          >
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          </Link>
                        ) : (
                          <div className="inline-flex items-center gap-0.5">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={`Edit ${entry.title}`}
                              onClick={() => void openEditStatementTx(entry)}
                            >
                              <Edit3 className="h-4 w-4 text-slate-600" aria-hidden="true" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={`Delete ${entry.title}`}
                              onClick={() => setDeletingTx(entry)}
                            >
                              <Trash2 className="h-4 w-4 text-rose-600" aria-hidden="true" />
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add / Edit Account Modal */}
      <ModalDialog
        open={accountModalOpen}
        title={editingAccount ? "Edit Account" : "Add Bank or Cash Account"}
        onClose={() => setAccountModalOpen(false)}
      >
        <form onSubmit={handleSaveAccount} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <Label htmlFor="acc-name" step={1} required>Account Name</Label>
              <Input
                id="acc-name"
                required
                placeholder="e.g., Dutch-Bangla Corporate Account"
                value={accName}
                onChange={(e) => setAccName(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="acc-type" step={2} required>Account Type</Label>
              <Select
                id="acc-type"
                value={accType}
                onChange={(e) => setAccType(e.target.value as "bank" | "cash")}
              >
                <option value="bank">Bank Account</option>
                <option value="cash">Cash Account</option>
              </Select>
            </div>

            <div>
              <Label htmlFor="acc-open" step={3} required>Opening Balance</Label>
              <Input
                id="acc-open"
                required
                inputMode="decimal"
                value={openingBalance}
                onChange={(e) => setOpeningBalance(e.target.value)}
              />
            </div>

            {accType === "bank" ? (
              <>
                <div>
                  <Label htmlFor="acc-bank" step={4}>Bank Name</Label>
                  <Input
                    id="acc-bank"
                    placeholder="e.g., BRAC Bank"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="acc-num" step={5}>Account Number</Label>
                  <Input
                    id="acc-num"
                    placeholder="e.g., 15012045..."
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-2">
                  <Label htmlFor="acc-branch" step={6}>Branch</Label>
                  <Input
                    id="acc-branch"
                    placeholder="e.g., Dhanmondi Branch"
                    value={branch}
                    onChange={(e) => setBranch(e.target.value)}
                  />
                </div>
              </>
            ) : null}

            <div className="sm:col-span-2">
              <Label htmlFor="acc-notes" step={7}>Notes</Label>
              <Textarea
                id="acc-notes"
                value={accNotes}
                onChange={(e) => setAccNotes(e.target.value)}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setAccountModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Saving..." : "Save Account"}
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Deposit / Withdrawal Modal */}
      <ModalDialog
        open={Boolean(movementModalOpen)}
        title={movementModalOpen === "deposit" ? "Deposit Money" : "Withdraw Money"}
        description="Direct deposits and withdrawals adjust account balance without inflating operational income or expenses."
        onClose={() => setMovementModalOpen(null)}
      >
        <form onSubmit={handleSaveMovement} className="space-y-4">
          <div>
            <Label htmlFor="mov-acc" step={1} required>Account</Label>
            <Select
              id="mov-acc"
              required
              value={movAccountId}
              onChange={(e) => setMovAccountId(e.target.value)}
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({formatCurrency(a.currentBalance, currencySymbol)})
                </option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="mov-amt" step={2} required>Amount</Label>
              <Input
                id="mov-amt"
                required
                inputMode="decimal"
                placeholder="0.00"
                value={movAmount}
                onChange={(e) => setMovAmount(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="mov-date" step={3} required>Date</Label>
              <Input
                id="mov-date"
                required
                type="date"
                value={movDate}
                onChange={(e) => setMovDate(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="mov-title" step={4} required>Title</Label>
              <Input
                id="mov-title"
                required
                value={movTitle}
                onChange={(e) => setMovTitle(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="mov-method" step={5} required>Method</Label>
              <Select
                id="mov-method"
                value={movMethod}
                onChange={(e) => setMovMethod(e.target.value)}
              >
                {PAYMENT_METHOD_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div>
            <Label htmlFor="mov-desc" step={6}>Notes</Label>
            <Textarea
              id="mov-desc"
              value={movDesc}
              onChange={(e) => setMovDesc(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setMovementModalOpen(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting
                ? "Processing..."
                : movementModalOpen === "deposit"
                  ? "Confirm Deposit"
                  : "Confirm Withdrawal"}
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Internal Transfer Modal */}
      <ModalDialog
        open={transferModalOpen}
        title="Internal Transfer (Bank ↔ Cash)"
        description="Internal transfers move funds between your accounts and are NOT counted as income or expenses."
        onClose={() => setTransferModalOpen(false)}
      >
        <form onSubmit={handleSaveTransfer} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="trf-from" step={1} required>From Account</Label>
              <Select
                id="trf-from"
                required
                value={fromAccId}
                onChange={(e) => setFromAccId(e.target.value)}
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({formatCurrency(a.currentBalance, currencySymbol)})
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="trf-to" step={2} required>To Account</Label>
              <Select
                id="trf-to"
                required
                value={toAccId}
                onChange={(e) => setToAccId(e.target.value)}
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({formatCurrency(a.currentBalance, currencySymbol)})
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="trf-amt" step={3} required>Amount</Label>
              <Input
                id="trf-amt"
                required
                inputMode="decimal"
                placeholder="10000.00"
                value={trfAmount}
                onChange={(e) => setTrfAmount(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="trf-date" step={4} required>Transfer Date</Label>
              <Input
                id="trf-date"
                required
                type="date"
                value={trfDate}
                onChange={(e) => setTrfDate(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="trf-title" step={5} required>Transfer Title</Label>
              <Input
                id="trf-title"
                required
                value={trfTitle}
                onChange={(e) => setTrfTitle(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="trf-method" step={6} required>Transfer Method</Label>
              <Select
                id="trf-method"
                value={trfMethod}
                onChange={(e) => setTrfMethod(e.target.value)}
              >
                {PAYMENT_METHOD_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div>
            <Label htmlFor="trf-desc">Description</Label>
            <Textarea
              id="trf-desc"
              placeholder="e.g., Cash withdrawal from bank for petty cash"
              value={trfDesc}
              onChange={(e) => setTrfDesc(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setTransferModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Transferring..." : "Complete Transfer"}
            </Button>
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(deletingAccount)}
        title="Delete Financial Account?"
        description={
          deletingAccount
            ? `Are you sure you want to delete "${deletingAccount.name}"? Accounts with existing transactions cannot be deleted until those transactions are removed.`
            : ""
        }
        confirmLabel="Yes, Delete Account"
        isLoading={submitting}
        onCancel={() => setDeletingAccount(null)}
        onConfirm={handleDeleteAccount}
      />

      <ConfirmDialog
        open={Boolean(deletingTx)}
        title="Reverse & Delete Entry?"
        description={
          deletingTx
            ? `Delete "${deletingTx.title}" (${deletingTx.referenceNumber}) and automatically reverse its effect on account balance(s)?`
            : ""
        }
        confirmLabel="Yes, Reverse & Delete"
        isLoading={submitting}
        onCancel={() => setDeletingTx(null)}
        onConfirm={handleDeleteStatementTx}
      />
    </div>
  );
}
