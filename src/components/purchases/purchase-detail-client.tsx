"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Download,
  Edit3,
  FileText,
  FileUp,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { formatCurrency, multiplyMoney } from "@/lib/money";
import {
  formatDateDisplay,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHOD_OPTIONS,
} from "@/lib/utils";
import { downloadPurchaseVoucherPdf } from "@/lib/pdf/voucher-pdf";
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
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ModalDialog } from "@/components/ui/modal-dialog";
import {
  VoucherPreviewModal,
  type PrintableDocument,
} from "@/components/transactions/voucher-preview-modal";
import type {
  AccountOption,
  CategoryOption,
} from "@/components/transactions/transaction-form";
import {
  AttachmentsGallery,
  type AttachmentItem,
} from "@/components/attachments/attachments-gallery";

export interface PurchaseDetailData {
  id: string;
  referenceNumber: string;
  itemName: string;
  purchaseType: "regular" | "asset";
  quantity: string;
  unitPrice: string;
  totalAmount: string;
  purchaseDate: string;
  vendorName: string;
  paymentMethod: string;
  accountId: string;
  categoryId: string | null;
  description: string | null;
  account?: { id: string; name: string } | null;
  category?: { id: string; name: string } | null;
  attachments?: AttachmentItem[];
  linkedAsset?: { id: string; assetCode: string; name: string } | null;
}

export function PurchaseDetailClient({
  initialPurchase,
  accounts,
  categories,
  currencySymbol = "৳",
}: {
  initialPurchase: PurchaseDetailData;
  accounts: AccountOption[];
  categories: CategoryOption[];
  currencySymbol?: string;
}) {
  const router = useRouter();
  const [purchase, setPurchase] = React.useState(initialPurchase);
  const [editOpen, setEditOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [previewDoc, setPreviewDoc] = React.useState<PrintableDocument | null>(
    null
  );
  const [submitting, setSubmitting] = React.useState(false);

  // Edit state
  const [itemName, setItemName] = React.useState(purchase.itemName);
  const [purchaseType, setPurchaseType] = React.useState<"regular" | "asset">(
    purchase.purchaseType
  );
  const [quantity, setQuantity] = React.useState(purchase.quantity);
  const [unitPrice, setUnitPrice] = React.useState(purchase.unitPrice);
  const [purchaseDate, setPurchaseDate] = React.useState(purchase.purchaseDate);
  const [vendorName, setVendorName] = React.useState(purchase.vendorName);
  const [paymentMethod, setPaymentMethod] = React.useState(purchase.paymentMethod);
  const [accountId, setAccountId] = React.useState(purchase.accountId);
  const [categoryId, setCategoryId] = React.useState(purchase.categoryId || "");
  const [description, setDescription] = React.useState(purchase.description || "");
  const [invoiceFile, setInvoiceFile] = React.useState<File | null>(null);

  const previewTotal = React.useMemo(() => {
    try {
      return multiplyMoney(unitPrice || "0", quantity || "1");
    } catch {
      return "0.00";
    }
  }, [unitPrice, quantity]);

  async function reloadPurchase() {
    const res = await fetch(`/api/purchases/${purchase.id}`);
    if (res.ok) {
      const json = await res.json();
      if (json.purchase) setPurchase(json.purchase);
    }
  }

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append(
        "payload",
        JSON.stringify({
          itemName,
          purchaseType,
          quantity,
          unitPrice,
          purchaseDate,
          vendorName,
          paymentMethod,
          accountId,
          categoryId: categoryId || null,
          description: description || null,
        })
      );
      if (invoiceFile) formData.append("file", invoiceFile);

      const res = await fetch(`/api/purchases/${purchase.id}`, {
        method: "PATCH",
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to update purchase");
        return;
      }
      toast.success("Purchase updated and balance reconciled");
      setEditOpen(false);
      setInvoiceFile(null);
      await reloadPurchase();
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/purchases/${purchase.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to delete purchase");
        return;
      }
      toast.success("Purchase deleted and account balance restored");
      router.push("/purchases");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/purchases"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Purchases
        </Link>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              setPreviewDoc({
                docKind: "purchase",
                referenceNumber: purchase.referenceNumber,
                itemName: purchase.itemName,
                purchaseType: purchase.purchaseType,
                quantity: purchase.quantity,
                unitPrice: purchase.unitPrice,
                totalAmount: purchase.totalAmount,
                purchaseDate: purchase.purchaseDate,
                vendorName: purchase.vendorName,
                paymentMethod: purchase.paymentMethod,
                accountName: purchase.account?.name || "-",
                categoryName: purchase.category?.name,
                description: purchase.description,
              })
            }
          >
            <FileText className="h-4 w-4" aria-hidden="true" />
            Print A4
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              downloadPurchaseVoucherPdf({
                referenceNumber: purchase.referenceNumber,
                itemName: purchase.itemName,
                purchaseType: purchase.purchaseType,
                quantity: purchase.quantity,
                unitPrice: purchase.unitPrice,
                totalAmount: purchase.totalAmount,
                purchaseDate: purchase.purchaseDate,
                vendorName: purchase.vendorName,
                paymentMethod: purchase.paymentMethod,
                accountName: purchase.account?.name || "-",
                categoryName: purchase.category?.name,
                description: purchase.description,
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
              <Badge variant={purchase.purchaseType === "asset" ? "transfer" : "default"}>
                {purchase.purchaseType === "asset" ? "Asset Purchase" : "Regular Purchase"}
              </Badge>
              <span className="font-mono text-xs text-slate-500">
                {purchase.referenceNumber}
              </span>
            </div>
            <CardTitle className="mt-2 text-xl">{purchase.itemName}</CardTitle>
            <CardDescription className="mt-1">
              Purchased on {formatDateDisplay(purchase.purchaseDate)} from {purchase.vendorName}
            </CardDescription>
          </div>
          <div className="sm:text-right">
            <p className="text-xs text-slate-500">Total Amount</p>
            <p className="text-3xl font-bold text-rose-700 tabular-nums">
              {formatCurrency(purchase.totalAmount, currencySymbol)}
            </p>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm border-b border-slate-100 pb-6">
            <div>
              <dt className="text-xs font-medium uppercase text-slate-400">Quantity</dt>
              <dd className="mt-1 font-semibold tabular-nums">{purchase.quantity}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase text-slate-400">Unit Price</dt>
              <dd className="mt-1 font-semibold tabular-nums">
                {formatCurrency(purchase.unitPrice, currencySymbol)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase text-slate-400">Category</dt>
              <dd className="mt-1 font-medium">{purchase.category?.name || "Uncategorized"}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase text-slate-400">Vendor / Shop</dt>
              <dd className="mt-1 font-medium">{purchase.vendorName}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase text-slate-400">Paid From Account</dt>
              <dd className="mt-1 font-medium">
                {purchase.account ? (
                  <Link
                    href={`/accounts/${purchase.account.id}`}
                    className="text-brand-700 hover:underline"
                  >
                    {purchase.account.name}
                  </Link>
                ) : (
                  "-"
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase text-slate-400">Payment Method</dt>
              <dd className="mt-1 font-medium">
                {PAYMENT_METHOD_LABELS[purchase.paymentMethod] || purchase.paymentMethod}
              </dd>
            </div>
          </dl>

          {purchase.linkedAsset ? (
            <div className="rounded-lg bg-brand-50/70 border border-brand-200 px-4 py-3 text-sm">
              Registered in Asset Register:{" "}
              <Link
                href={`/assets/${purchase.linkedAsset.id}`}
                className="font-semibold text-brand-800 hover:underline"
              >
                {purchase.linkedAsset.name} ({purchase.linkedAsset.assetCode})
              </Link>
            </div>
          ) : null}

          <div>
            <h2 className="text-sm font-semibold text-slate-900">Description</h2>
            <p className="mt-1 text-sm text-slate-600 whitespace-pre-wrap">
              {purchase.description || "No description provided."}
            </p>
          </div>

          <div className="pt-2 border-t border-slate-100">
            <h2 className="text-sm font-semibold text-slate-900 mb-2">
              Invoices &amp; Attachments ({purchase.attachments?.length || 0})
            </h2>
            <AttachmentsGallery
              attachments={purchase.attachments || []}
              emptyText="No invoice attached. Use Edit to attach an image (uploaded to ImgBB) or PDF."
              onDeleted={() => void reloadPurchase()}
            />
          </div>
        </CardContent>
      </Card>

      <ModalDialog
        open={editOpen}
        title="Edit Purchase"
        description="Updates linked expense, account balance, and asset register."
        onClose={() => setEditOpen(false)}
        maxWidthClass="w-[min(95vw,660px)]"
      >
        <form onSubmit={handleUpdate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <Label htmlFor="ep-item" required>Product / Item Name</Label>
              <Input id="ep-item" required value={itemName} onChange={(e) => setItemName(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="ep-type" required>Purchase Type</Label>
              <Select
                id="ep-type"
                value={purchaseType}
                onChange={(e) => setPurchaseType(e.target.value as "regular" | "asset")}
              >
                <option value="regular">Regular Purchase</option>
                <option value="asset">Asset Purchase</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="ep-cat">Category</Label>
              <Select id="ep-cat" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                <option value="">Uncategorized</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="ep-qty" required>Quantity</Label>
              <Input id="ep-qty" required inputMode="decimal" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="ep-price" required>Unit Price</Label>
              <Input id="ep-price" required inputMode="decimal" value={unitPrice} onChange={(e) => setUnitPrice(e.target.value)} />
            </div>
            <div className="sm:col-span-2 rounded-lg bg-slate-50 border border-slate-200 px-4 py-2 text-sm flex justify-between">
              <span>New Total:</span>
              <strong>{formatCurrency(previewTotal, currencySymbol)}</strong>
            </div>
            <div>
              <Label htmlFor="ep-date" required>Purchase Date</Label>
              <Input id="ep-date" required type="date" value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="ep-vendor" required>Vendor</Label>
              <Input id="ep-vendor" required value={vendorName} onChange={(e) => setVendorName(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="ep-method" required>Method</Label>
              <Select id="ep-method" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                {PAYMENT_METHOD_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="ep-acc" required>Paid From</Label>
              <Select id="ep-acc" required value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="ep-file">Attach Additional Invoice (Optional)</Label>
              <label
                htmlFor="ep-file"
                className="flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 text-xs text-slate-600"
              >
                <FileUp className="h-4 w-4 text-slate-400" aria-hidden="true" />
                <span className="truncate">{invoiceFile ? invoiceFile.name : "Choose file..."}</span>
              </label>
              <input
                id="ep-file"
                type="file"
                accept=".pdf,image/png,image/jpeg,image/webp"
                className="visually-hidden"
                onChange={(e) => setInvoiceFile(e.target.files?.[0] || null)}
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="ep-desc">Description</Label>
              <Textarea id="ep-desc" value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={submitting}>{submitting ? "Saving..." : "Save Changes"}</Button>
          </div>
        </form>
      </ModalDialog>

      <VoucherPreviewModal
        voucher={previewDoc}
        currencySymbol={currencySymbol}
        onClose={() => setPreviewDoc(null)}
      />

      <ConfirmDialog
        open={deleteOpen}
        title="Delete & Reverse Purchase?"
        description={`Are you sure you want to delete "${purchase.itemName}" (${purchase.referenceNumber})? The account balance and linked asset (if any) will be reversed.`}
        confirmLabel="Yes, Delete Purchase"
        isLoading={submitting}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
