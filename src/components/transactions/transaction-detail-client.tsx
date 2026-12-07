"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Download,
  Edit3,
  FileText,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { amountToWords, formatCurrency } from "@/lib/money";
import { formatDateDisplay, PAYMENT_METHOD_LABELS } from "@/lib/utils";
import { downloadTransactionVoucherPdf } from "@/lib/pdf/voucher-pdf";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
import {
  AttachmentsGallery,
  type AttachmentItem,
} from "@/components/attachments/attachments-gallery";

export interface TransactionDetailData extends EditableTransaction {
  createdAt: string;
  updatedAt: string;
  employeeId?: string | null;
  purchaseId?: string | null;
  account?: { id: string; name: string; accountType: string } | null;
  category?: { id: string; code?: string | null; name: string } | null;
  employee?: { id: string; name: string } | null;
  attachments?: AttachmentItem[];
}

export function TransactionDetailClient({
  kind,
  initialTx,
  accounts,
  categories,
  currencySymbol = "৳",
}: {
  kind: "income" | "expense";
  initialTx: TransactionDetailData;
  accounts: AccountOption[];
  categories: CategoryOption[];
  currencySymbol?: string;
}) {
  const router = useRouter();
  const [tx, setTx] = React.useState(initialTx);
  const [editOpen, setEditOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [previewDoc, setPreviewDoc] = React.useState<PrintableDocument | null>(
    null
  );

  const isIncome = kind === "income";
  const backHref = isIncome ? "/income" : "/expenses";

  async function reloadTx() {
    const res = await fetch(`/api/transactions/${tx.id}`);
    if (res.ok) {
      const json = await res.json();
      if (json.transaction) setTx(json.transaction);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      const res = await fetch(`/api/transactions/${tx.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to delete");
        return;
      }
      toast.success(
        `${isIncome ? "Credit" : "Debit"} deleted and account balance reversed`
      );
      router.push(backHref);
      router.refresh();
    } finally {
      setDeleting(false);
    }
  }

  const printable: PrintableDocument = {
    docKind: kind,
    referenceNumber: tx.referenceNumber,
    title: tx.title,
    description: tx.description,
    amount: tx.amount,
    transactionDate: tx.transactionDate,
    paymentMethod: tx.paymentMethod,
    accountName: tx.account?.name || "Account",
    categoryName: tx.category?.name,
    categoryCode: tx.category?.code,
    partyName: tx.partyName,
    lineItems: tx.lineItems,
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to {isIncome ? "Credit" : "Debit"}
        </Link>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setPreviewDoc(printable)}
          >
            <FileText className="h-4 w-4" aria-hidden="true" />
            Print A4
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              downloadTransactionVoucherPdf({
                kind,
                referenceNumber: tx.referenceNumber,
                title: tx.title,
                description: tx.description,
                amount: tx.amount,
                transactionDate: tx.transactionDate,
                paymentMethod: tx.paymentMethod,
                accountName: tx.account?.name || "Account",
                categoryName: tx.category?.name,
                categoryCode: tx.category?.code,
                partyName: tx.partyName,
                lineItems: tx.lineItems,
                currencySymbol,
              })
            }
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Download PDF
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setEditOpen(true)}
          >
            <Edit3 className="h-4 w-4" aria-hidden="true" />
            Edit
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={() => setDeleteOpen(true)}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Delete
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Badge variant={isIncome ? "income" : "expense"}>
                {isIncome ? "Credit Receipt" : "Debit Voucher"}
              </Badge>
              <span className="font-mono text-xs text-slate-500">
                {tx.referenceNumber}
              </span>
            </div>
            <CardTitle className="mt-2 text-xl">{tx.title}</CardTitle>
            <CardDescription className="mt-1">
              Recorded on {formatDateDisplay(tx.transactionDate)}
            </CardDescription>
          </div>
          <div className="sm:text-right">
            <p className="text-xs text-slate-500">Amount</p>
            <p
              className={`text-3xl font-bold tabular-nums ${
                isIncome ? "text-emerald-700" : "text-rose-700"
              }`}
            >
              {formatCurrency(tx.amount, currencySymbol)}
            </p>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm border-b border-slate-100 pb-6">
            <div>
              <dt className="text-xs font-medium uppercase text-slate-400">
                {isIncome ? "Received From" : "Vendor / Receiver"}
              </dt>
              <dd className="mt-1 font-medium text-slate-900">
                {tx.partyName || "-"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase text-slate-400">
                Category
              </dt>
              <dd className="mt-1 font-medium text-slate-900">
                {tx.category?.name || "Uncategorized"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase text-slate-400">
                {isIncome ? "Deposited Account" : "Paid From Account"}
              </dt>
              <dd className="mt-1 font-medium text-slate-900">
                {tx.account ? (
                  <Link
                    href={`/accounts/${tx.account.id}`}
                    className="text-brand-700 hover:underline"
                  >
                    {tx.account.name} ({tx.account.accountType.toUpperCase()})
                  </Link>
                ) : (
                  "-"
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase text-slate-400">
                Payment Method
              </dt>
              <dd className="mt-1 font-medium text-slate-900">
                {PAYMENT_METHOD_LABELS[tx.paymentMethod] || tx.paymentMethod}
              </dd>
            </div>
          </dl>

          {tx.employee ? (
            <div className="rounded-lg bg-brand-50/70 border border-brand-200 px-4 py-3 text-sm">
              Linked to Teacher/Employee Ledger:{" "}
              <Link
                href={`/ledger/${tx.employee.id}`}
                className="font-semibold text-brand-800 hover:underline"
              >
                {tx.employee.name}
              </Link>
            </div>
          ) : null}

          {tx.purchaseId ? (
            <div className="rounded-lg bg-blue-50/70 border border-blue-200 px-4 py-3 text-sm">
              Linked to Purchase Record:{" "}
              <Link
                href={`/purchases/${tx.purchaseId}`}
                className="font-semibold text-blue-800 hover:underline"
              >
                View Purchase Details
              </Link>
            </div>
          ) : null}

          {tx.lineItems && tx.lineItems.length > 0 ? (
            <div className="space-y-2">
              <h2 className="text-sm font-semibold text-slate-900">
                Voucher Line Items ({isIncome ? "C.V" : "D.V"} Breakdown)
              </h2>
              <div className="table-wrapper rounded-lg border border-slate-200">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-600 border-b border-slate-200">
                    <tr>
                      <th scope="col" className="px-3 py-2.5 w-24">Code</th>
                      <th scope="col" className="px-4 py-2.5">Particulars</th>
                      <th scope="col" className="px-4 py-2.5 text-right w-32">Dr</th>
                      <th scope="col" className="px-4 py-2.5 text-right w-32">Cr</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {tx.lineItems.map((item, idx) => (
                      <tr key={`${item.categoryCode}-${idx}`}>
                        <td className="px-3 py-2.5 font-mono text-xs font-semibold text-brand-700">
                          {item.categoryCode || "-"}
                        </td>
                        <td className="px-4 py-2.5 font-medium text-slate-900">
                          {item.particulars}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-slate-900">
                          {!isIncome ? formatCurrency(item.amount, currencySymbol) : "-"}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-slate-900">
                          {isIncome ? formatCurrency(item.amount, currencySymbol) : "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-brand-50/50 border-t border-slate-200 font-semibold">
                    <tr>
                      <td colSpan={2} className="px-4 py-2 text-xs text-slate-700">
                        In Word: <span className="italic font-normal">{amountToWords(tx.amount)}</span>
                      </td>
                      <td className="px-4 py-2 text-right tabular-nums text-slate-900">
                        {!isIncome ? formatCurrency(tx.amount, currencySymbol) : formatCurrency(tx.amount, currencySymbol)}
                      </td>
                      <td className="px-4 py-2 text-right tabular-nums text-slate-900">
                        {formatCurrency(tx.amount, currencySymbol)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          ) : null}

          <div className="space-y-2">
            <h2 className="text-sm font-semibold text-slate-900">
              Description &amp; Notes
            </h2>
            <p className="text-sm text-slate-600 whitespace-pre-wrap">
              {tx.description || "No description provided."}
            </p>
            {tx.notes ? (
              <p className="text-xs text-slate-500 pt-1">Notes: {tx.notes}</p>
            ) : null}
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100">
            <h2 className="text-sm font-semibold text-slate-900">
              Supporting Attachments ({tx.attachments?.length || 0})
            </h2>
            <AttachmentsGallery
              attachments={tx.attachments || []}
              emptyText="No invoice or receipt files attached. Use Edit to attach an image (uploaded to ImgBB) or PDF."
              onDeleted={() => void reloadTx()}
            />
          </div>
        </CardContent>
      </Card>

      <ModalDialog
        open={editOpen}
        title={isIncome ? "Edit Credit" : "Edit Debit"}
        description="Saving changes automatically adjusts your account balance."
        onClose={() => setEditOpen(false)}
        maxWidthClass="w-[min(95vw,680px)]"
      >
        {editOpen ? (
          <TransactionForm
            kind={kind}
            accounts={accounts}
            categories={categories}
            initialData={tx}
            onSuccess={() => {
              setEditOpen(false);
              void reloadTx();
            }}
          />
        ) : null}
      </ModalDialog>

      <VoucherPreviewModal
        voucher={previewDoc}
        currencySymbol={currencySymbol}
        onClose={() => setPreviewDoc(null)}
      />

      <ConfirmDialog
        open={deleteOpen}
        title={`Delete ${isIncome ? "Credit" : "Debit"}?`}
        description={`Are you sure you want to delete "${tx.title}" (${tx.referenceNumber}) for ${formatCurrency(tx.amount, currencySymbol)}? The account balance will be automatically reversed.`}
        confirmLabel="Yes, Delete & Reverse"
        isLoading={deleting}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
