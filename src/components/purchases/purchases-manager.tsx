"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Download,
  Edit3,
  Eye,
  FileText,
  FileUp,
  Paperclip,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { formatCurrency, multiplyMoney, sumMoney } from "@/lib/money";
import {
  formatDateDisplay,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHOD_OPTIONS,
  todayIsoDate,
} from "@/lib/utils";
import { downloadPurchaseVoucherPdf } from "@/lib/pdf/voucher-pdf";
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
import type { AccountOption, CategoryOption } from "@/components/transactions/transaction-form";

export interface PurchaseRow {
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
  attachments?: Array<{ id: string; fileName: string; url?: string | null }>;
}

export function PurchasesManager({
  initialItems,
  accounts,
  categories,
  currencySymbol = "৳",
}: {
  initialItems: PurchaseRow[];
  accounts: AccountOption[];
  categories: CategoryOption[];
  currencySymbol?: string;
}) {
  const router = useRouter();
  const [items, setItems] = React.useState<PurchaseRow[]>(initialItems);
  const [search, setSearch] = React.useState("");
  const [typeFilter, setTypeFilter] = React.useState<"all" | "regular" | "asset">("all");
  const [startDate, setStartDate] = React.useState("");
  const [endDate, setEndDate] = React.useState("");

  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<PurchaseRow | null>(null);
  const [deleting, setDeleting] = React.useState<PurchaseRow | null>(null);
  const [previewDoc, setPreviewDoc] = React.useState<PrintableDocument | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  // Purchase Form State
  const [itemName, setItemName] = React.useState("");
  const [purchaseType, setPurchaseType] = React.useState<"regular" | "asset">("regular");
  const [quantity, setQuantity] = React.useState("1");
  const [unitPrice, setUnitPrice] = React.useState("");
  const [purchaseDate, setPurchaseDate] = React.useState(todayIsoDate());
  const [vendorName, setVendorName] = React.useState("");
  const [paymentMethod, setPaymentMethod] = React.useState("cash");
  const [accountId, setAccountId] = React.useState(accounts[0]?.id || "");
  const [categoryId, setCategoryId] = React.useState(categories[0]?.id || "");
  const [assetLocation, setAssetLocation] = React.useState("Main Office");
  const [assetSerial, setAssetSerial] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [invoiceFile, setInvoiceFile] = React.useState<File | null>(null);

  const previewTotal = React.useMemo(() => {
    try {
      if (!quantity || !unitPrice) return "0.00";
      return multiplyMoney(unitPrice, quantity);
    } catch {
      return "0.00";
    }
  }, [quantity, unitPrice]);

  const fetchPurchases = React.useCallback(async () => {
    const params = new URLSearchParams();
    if (typeFilter !== "all") params.set("purchaseType", typeFilter);
    if (search.trim()) params.set("search", search.trim());
    if (startDate) params.set("startDate", startDate);
    if (endDate) params.set("endDate", endDate);

    const res = await fetch(`/api/purchases?${params.toString()}`);
    if (res.ok) {
      const json = await res.json();
      setItems(json.purchases || []);
    }
  }, [typeFilter, search, startDate, endDate]);

  function openNewPurchase() {
    setEditing(null);
    setItemName("");
    setPurchaseType("regular");
    setQuantity("1");
    setUnitPrice("");
    setPurchaseDate(todayIsoDate());
    setVendorName("");
    setPaymentMethod("cash");
    setAccountId(accounts[0]?.id || "");
    setCategoryId(categories[0]?.id || "");
    setAssetLocation("Main Office");
    setAssetSerial("");
    setDescription("");
    setInvoiceFile(null);
    setModalOpen(true);
  }

  function openEditPurchase(p: PurchaseRow) {
    setEditing(p);
    setItemName(p.itemName);
    setPurchaseType(p.purchaseType);
    setQuantity(p.quantity);
    setUnitPrice(p.unitPrice);
    setPurchaseDate(p.purchaseDate);
    setVendorName(p.vendorName);
    setPaymentMethod(p.paymentMethod);
    setAccountId(p.accountId || p.account?.id || accounts[0]?.id || "");
    setCategoryId(p.categoryId || p.category?.id || "");
    setAssetLocation("Main Office");
    setAssetSerial("");
    setDescription(p.description || "");
    setInvoiceFile(null);
    setModalOpen(true);
  }

  async function handleSavePurchase(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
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
        assetLocation: purchaseType === "asset" ? assetLocation : null,
        assetSerialNumber: purchaseType === "asset" ? assetSerial : null,
      };
      const formData = new FormData();
      formData.append("payload", JSON.stringify(payload));
      if (invoiceFile) formData.append("file", invoiceFile);

      const url = editing ? `/api/purchases/${editing.id}` : "/api/purchases";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, { method, body: formData });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to save purchase");
        return;
      }

      toast.success(
        editing
          ? "Purchase updated and account balance reconciled"
          : purchaseType === "asset"
            ? "Asset purchase recorded and added to Assets register"
            : "Purchase recorded and deducted from account"
      );
      setModalOpen(false);
      setEditing(null);
      setItemName("");
      setUnitPrice("");
      setQuantity("1");
      setVendorName("");
      setDescription("");
      setInvoiceFile(null);
      await fetchPurchases();
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeletePurchase() {
    if (!deleting) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/purchases/${deleting.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to delete purchase");
        return;
      }
      toast.success("Purchase reversed and account balance restored");
      setDeleting(null);
      await fetchPurchases();
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  const totalSpent = sumMoney(items.map((i) => i.totalAmount));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Purchases
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Track regular office purchases (sugar, jaggery, stationery) and fixed asset purchases (computers, furniture).
          </p>
        </div>

        <Button type="button" onClick={openNewPurchase}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Record Purchase
        </Button>
      </div>

      {/* Filters & Totals */}
      <Card>
        <CardContent className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <span className="text-sm text-slate-600">
              Showing <strong>{items.length}</strong> purchases
            </span>
            <div className="text-sm">
              <span className="text-slate-500 mr-2">Total Purchases:</span>
              <span className="text-lg font-bold text-rose-700 tabular-nums">
                {formatCurrency(totalSpent, currencySymbol)}
              </span>
            </div>
          </div>

          <search>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void fetchPurchases();
              }}
              className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 items-end"
            >
              <div className="min-w-0">
                <Label htmlFor="pur-q" className="text-xs">Search</Label>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <Input
                    id="pur-q"
                    type="search"
                    placeholder="Item, vendor, ref..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </div>
              <div className="min-w-0">
                <Label htmlFor="pur-type" className="text-xs">Purchase Type</Label>
                <Select
                  id="pur-type"
                  value={typeFilter}
                  onChange={(e) =>
                    setTypeFilter(e.target.value as "all" | "regular" | "asset")
                  }
                >
                  <option value="all">All Purchases</option>
                  <option value="regular">Regular Supplies</option>
                  <option value="asset">Asset Purchases</option>
                </Select>
              </div>
              <div className="min-w-0">
                <Label htmlFor="pur-from" className="text-xs">From Date</Label>
                <Input
                  id="pur-from"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div className="min-w-0">
                <Label htmlFor="pur-to" className="text-xs">To Date</Label>
                <Input
                  id="pur-to"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
              <div className="col-span-full flex flex-wrap justify-end gap-2 pt-1">
                <Button type="submit" className="w-full sm:w-auto">
                  Apply Filters
                </Button>
              </div>
            </form>
          </search>
        </CardContent>
      </Card>

      {/* Purchases Table */}
      <Card>
        <CardContent className="p-0">
          {items.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="No purchases recorded"
                description="Record regular supplies or equipment/furniture purchases here."
                action={
                  <Button type="button" size="sm" onClick={() => setModalOpen(true)}>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Record First Purchase
                  </Button>
                }
              />
            </div>
          ) : (
            <div
              className="table-wrapper"
              tabIndex={0}
              role="region"
              aria-label="Purchase history"
            >
              <table className="w-full text-sm text-left border-collapse">
                <caption className="visually-hidden">Purchase history</caption>
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-medium">Date</th>
                    <th scope="col" className="px-4 py-3 font-medium">Ref No</th>
                    <th scope="col" className="px-4 py-3 font-medium">Item &amp; Vendor</th>
                    <th scope="col" className="px-4 py-3 font-medium">Type</th>
                    <th scope="col" className="px-4 py-3 font-medium text-right">Qty &times; Price</th>
                    <th scope="col" className="px-4 py-3 font-medium text-right">Total</th>
                    <th scope="col" className="px-4 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5 whitespace-nowrap text-slate-600">
                        {formatDateDisplay(p.purchaseDate)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap font-mono text-xs text-slate-500">
                        {p.referenceNumber}
                      </td>
                      <td className="px-4 py-3.5">
                        <Link
                          href={`/purchases/${p.id}`}
                          className="font-medium text-brand-800 hover:underline"
                        >
                          {p.itemName}
                        </Link>
                        <p className="text-xs text-slate-500">
                          Vendor: {p.vendorName} &bull; {p.account?.name || "-"} (
                          {PAYMENT_METHOD_LABELS[p.paymentMethod] || p.paymentMethod})
                        </p>
                        {p.attachments && p.attachments.length > 0 ? (
                          <div className="mt-1 flex gap-1.5">
                            {p.attachments.map((att) => (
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
                        <Badge variant={p.purchaseType === "asset" ? "transfer" : "default"}>
                          {p.purchaseType === "asset" ? "Asset" : "Regular"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-right tabular-nums text-slate-600">
                        {p.quantity} &times; {formatCurrency(p.unitPrice, currencySymbol)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-right font-semibold tabular-nums text-rose-700">
                        {formatCurrency(p.totalAmount, currencySymbol)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <Link
                            href={`/purchases/${p.id}`}
                            aria-label={`View purchase ${p.itemName}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
                          >
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          </Link>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Print preview voucher ${p.referenceNumber}`}
                            onClick={() =>
                              setPreviewDoc({
                                docKind: "purchase",
                                referenceNumber: p.referenceNumber,
                                itemName: p.itemName,
                                purchaseType: p.purchaseType,
                                quantity: p.quantity,
                                unitPrice: p.unitPrice,
                                totalAmount: p.totalAmount,
                                purchaseDate: p.purchaseDate,
                                vendorName: p.vendorName,
                                paymentMethod: p.paymentMethod,
                                accountName: p.account?.name || "-",
                                categoryName: p.category?.name,
                                description: p.description,
                              })
                            }
                          >
                            <FileText className="h-4 w-4 text-slate-600" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Download voucher ${p.referenceNumber}`}
                            onClick={() =>
                              downloadPurchaseVoucherPdf({
                                referenceNumber: p.referenceNumber,
                                itemName: p.itemName,
                                purchaseType: p.purchaseType,
                                quantity: p.quantity,
                                unitPrice: p.unitPrice,
                                totalAmount: p.totalAmount,
                                purchaseDate: p.purchaseDate,
                                vendorName: p.vendorName,
                                paymentMethod: p.paymentMethod,
                                accountName: p.account?.name || "-",
                                categoryName: p.category?.name,
                                description: p.description,
                              })
                            }
                          >
                            <Download className="h-4 w-4 text-brand-700" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Edit purchase ${p.itemName}`}
                            onClick={() => openEditPurchase(p)}
                          >
                            <Edit3 className="h-4 w-4 text-slate-600" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Delete purchase ${p.itemName}`}
                            onClick={() => setDeleting(p)}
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

      {/* Record / Edit Purchase Modal */}
      <ModalDialog
        open={modalOpen}
        title={editing ? "Edit Purchase" : "Record Purchase"}
        description={
          editing
            ? "Editing reconciles account balance, expense ledger, and linked asset."
            : "Asset purchases are automatically added to your Asset Register."
        }
        onClose={() => setModalOpen(false)}
        maxWidthClass="w-[min(95vw,660px)]"
      >
        <form onSubmit={handleSavePurchase} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <Label htmlFor="p-item" step={1} required>Product / Item Name</Label>
              <Input
                id="p-item"
                required
                placeholder="e.g., Sugar, Jaggery, MacBook Pro, Office Desk"
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="p-type" step={2} required>Purchase Type</Label>
              <Select
                id="p-type"
                value={purchaseType}
                onChange={(e) =>
                  setPurchaseType(e.target.value as "regular" | "asset")
                }
              >
                <option value="regular">Regular Purchase (Consumables / Supplies)</option>
                <option value="asset">Asset Purchase (Equipment / Furniture)</option>
              </Select>
            </div>

            <div>
              <Label htmlFor="p-cat" step={3}>Purchase Category</Label>
              <Select
                id="p-cat"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
              >
                <option value="">Uncategorized</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <Label htmlFor="p-qty" step={4} required>Quantity</Label>
              <Input
                id="p-qty"
                required
                inputMode="decimal"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="p-price" step={5} required>Unit Price</Label>
              <Input
                id="p-price"
                required
                inputMode="decimal"
                placeholder="0.00"
                value={unitPrice}
                onChange={(e) => setUnitPrice(e.target.value)}
              />
            </div>

            <div className="sm:col-span-2 rounded-lg bg-slate-50 border border-slate-200 px-4 py-2.5 flex items-center justify-between text-sm">
              <span className="text-slate-600">Calculated Total Amount:</span>
              <strong className="text-base text-slate-900 tabular-nums">
                {formatCurrency(previewTotal, currencySymbol)}
              </strong>
            </div>

            <div>
              <Label htmlFor="p-date" step={6} required>Purchase Date</Label>
              <Input
                id="p-date"
                required
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="p-vendor" step={7} required>Vendor / Shop Name</Label>
              <Input
                id="p-vendor"
                required
                placeholder="e.g., Star Tech / Local Store"
                value={vendorName}
                onChange={(e) => setVendorName(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="p-method" step={8} required>Payment Method</Label>
              <Select
                id="p-method"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
              >
                {PAYMENT_METHOD_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <Label htmlFor="p-acc" step={9} required>Paid From (Bank / Cash)</Label>
              <Select
                id="p-acc"
                required
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({formatCurrency(a.currentBalance, currencySymbol)})
                  </option>
                ))}
              </Select>
            </div>

            {purchaseType === "asset" ? (
              <>
                <div>
                  <Label htmlFor="p-loc" step={10}>Asset Location</Label>
                  <Input
                    id="p-loc"
                    value={assetLocation}
                    onChange={(e) => setAssetLocation(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="p-serial" step={11}>Serial Number (Optional)</Label>
                  <Input
                    id="p-serial"
                    value={assetSerial}
                    onChange={(e) => setAssetSerial(e.target.value)}
                  />
                </div>
              </>
            ) : null}

            <div className="sm:col-span-2">
              <Label htmlFor="p-file" step={purchaseType === "asset" ? 12 : 10}>Invoice Attachment (Optional)</Label>
              <label
                htmlFor="p-file"
                className="flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 text-xs text-slate-600 hover:bg-slate-100"
              >
                <FileUp className="h-4 w-4 text-slate-400" aria-hidden="true" />
                <span className="truncate">
                  {invoiceFile ? invoiceFile.name : "Upload invoice PDF or image..."}
                </span>
              </label>
              <input
                id="p-file"
                type="file"
                accept=".pdf,image/png,image/jpeg,image/webp"
                className="visually-hidden"
                onChange={(e) => setInvoiceFile(e.target.files?.[0] || null)}
              />
            </div>

            <div className="sm:col-span-2">
              <Label htmlFor="p-desc" step={purchaseType === "asset" ? 13 : 11}>Description</Label>
              <Textarea
                id="p-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Saving..." : "Save Purchase"}
            </Button>
          </div>
        </form>
      </ModalDialog>

      <VoucherPreviewModal
        voucher={previewDoc}
        currencySymbol={currencySymbol}
        onClose={() => setPreviewDoc(null)}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete & Reverse Purchase?"
        description={
          deleting
            ? `Are you sure you want to delete "${deleting.itemName}" (${deleting.referenceNumber}) for ${formatCurrency(deleting.totalAmount, currencySymbol)}? Account balance and any auto-created asset will be reversed.`
            : ""
        }
        confirmLabel="Yes, Delete Purchase"
        isLoading={submitting}
        onCancel={() => setDeleting(null)}
        onConfirm={handleDeletePurchase}
      />
    </div>
  );
}
