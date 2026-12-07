"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Edit3, Eye, Package, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/money";
import { formatDateDisplay, todayIsoDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/form-controls";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ModalDialog } from "@/components/ui/modal-dialog";

export interface AssetRow {
  id: string;
  assetCode: string;
  name: string;
  category: string;
  purchaseDate: string;
  purchaseValue: string;
  currentValue: string;
  quantity: number;
  location: string | null;
  condition: "new" | "good" | "fair" | "damaged";
  status: "active" | "maintenance" | "disposed";
  serialNumber: string | null;
  description: string | null;
}

export function AssetsManager({
  initialAssets,
  initialPurchaseValue,
  initialCurrentValue,
  currencySymbol = "৳",
}: {
  initialAssets: AssetRow[];
  initialPurchaseValue: string;
  initialCurrentValue: string;
  currencySymbol?: string;
}) {
  const router = useRouter();
  const [items, setItems] = React.useState<AssetRow[]>(initialAssets);
  const [totalPurchaseValue, setTotalPurchaseValue] = React.useState(initialPurchaseValue);
  const [totalCurrentValue, setTotalCurrentValue] = React.useState(initialCurrentValue);

  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("all");

  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<AssetRow | null>(null);
  const [deleting, setDeleting] = React.useState<AssetRow | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  // Form state
  const [name, setName] = React.useState("");
  const [category, setCategory] = React.useState("Computer Equipment");
  const [purchaseDate, setPurchaseDate] = React.useState(todayIsoDate());
  const [purchaseValue, setPurchaseValue] = React.useState("");
  const [currentValue, setCurrentValue] = React.useState("");
  const [quantity, setQuantity] = React.useState("1");
  const [location, setLocation] = React.useState("Main Office");
  const [condition, setCondition] = React.useState<AssetRow["condition"]>("new");
  const [status, setStatus] = React.useState<AssetRow["status"]>("active");
  const [serialNumber, setSerialNumber] = React.useState("");
  const [description, setDescription] = React.useState("");

  const fetchAssets = React.useCallback(async () => {
    const params = new URLSearchParams();
    if (statusFilter !== "all") params.set("status", statusFilter);
    if (search.trim()) params.set("search", search.trim());

    const res = await fetch(`/api/assets?${params.toString()}`);
    if (res.ok) {
      const json = await res.json();
      setItems(json.items || []);
      setTotalPurchaseValue(json.totalPurchaseValue || "0.00");
      setTotalCurrentValue(json.totalCurrentValue || "0.00");
    }
  }, [statusFilter, search]);

  function openNew() {
    setEditing(null);
    setName("");
    setCategory("Computer Equipment");
    setPurchaseDate(todayIsoDate());
    setPurchaseValue("");
    setCurrentValue("");
    setQuantity("1");
    setLocation("Main Office");
    setCondition("new");
    setStatus("active");
    setSerialNumber("");
    setDescription("");
    setModalOpen(true);
  }

  function openEdit(a: AssetRow) {
    setEditing(a);
    setName(a.name);
    setCategory(a.category);
    setPurchaseDate(a.purchaseDate);
    setPurchaseValue(a.purchaseValue);
    setCurrentValue(a.currentValue);
    setQuantity(String(a.quantity));
    setLocation(a.location || "");
    setCondition(a.condition);
    setStatus(a.status);
    setSerialNumber(a.serialNumber || "");
    setDescription(a.description || "");
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const url = editing ? `/api/assets/${editing.id}` : "/api/assets";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          category,
          purchaseDate,
          purchaseValue,
          currentValue: currentValue || purchaseValue,
          quantity: Number(quantity) || 1,
          location: location || null,
          condition,
          status,
          serialNumber: serialNumber || null,
          description: description || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to save asset");
        return;
      }
      toast.success(editing ? "Asset updated" : "Asset registered");
      setModalOpen(false);
      await fetchAssets();
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/assets/${deleting.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        toast.error("Failed to remove asset");
        return;
      }
      toast.success("Asset removed from register");
      setDeleting(null);
      await fetchAssets();
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Asset Register
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Track laptops, studio gear, furniture, and fixed assets across your EdTech office.
          </p>
        </div>

        <Button type="button" onClick={openNew}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add Asset
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">Registered Assets</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{items.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">Original Purchase Value</p>
            <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
              {formatCurrency(totalPurchaseValue, currencySymbol)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">Current Active Valuation</p>
            <p className="mt-1 text-2xl font-bold text-brand-700 tabular-nums">
              {formatCurrency(totalCurrentValue, currencySymbol)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filter Bar */}
      <Card>
        <CardContent className="p-4">
          <search>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void fetchAssets();
              }}
              className="grid grid-cols-1 gap-3 sm:grid-cols-3 items-end"
            >
              <div className="min-w-0">
                <Label htmlFor="ast-q" className="text-xs">Search</Label>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <Input
                    id="ast-q"
                    type="search"
                    placeholder="Name, code, serial, location..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </div>
              <div className="min-w-0">
                <Label htmlFor="ast-status" className="text-xs">Status</Label>
                <Select
                  id="ast-status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="all">All Statuses</option>
                  <option value="active">Active</option>
                  <option value="maintenance">In Maintenance</option>
                  <option value="disposed">Disposed</option>
                </Select>
              </div>
              <div className="flex justify-end sm:justify-start min-w-0">
                <Button type="submit" className="w-full sm:w-auto">
                  Apply Filters
                </Button>
              </div>
            </form>
          </search>
        </CardContent>
      </Card>

      {/* Assets Table */}
      <Card>
        <CardContent className="p-0">
          {items.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={Package}
                title="No assets registered"
                description="Assets purchased in the Purchases module appear here automatically, or add an existing asset manually."
                action={
                  <Button type="button" size="sm" onClick={openNew}>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Add Asset
                  </Button>
                }
              />
            </div>
          ) : (
            <div
              className="table-wrapper"
              tabIndex={0}
              role="region"
              aria-label="Company assets table"
            >
              <table className="w-full text-sm text-left border-collapse">
                <caption className="visually-hidden">Company fixed assets</caption>
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-medium">Asset Code</th>
                    <th scope="col" className="px-4 py-3 font-medium">Name &amp; Category</th>
                    <th scope="col" className="px-4 py-3 font-medium">Acquired</th>
                    <th scope="col" className="px-4 py-3 font-medium">Location &amp; Condition</th>
                    <th scope="col" className="px-4 py-3 font-medium">Status</th>
                    <th scope="col" className="px-4 py-3 font-medium text-right">Current Value</th>
                    <th scope="col" className="px-4 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5 whitespace-nowrap font-mono text-xs text-slate-500">
                        {a.assetCode}
                      </td>
                      <td className="px-4 py-3.5">
                        <Link
                          href={`/assets/${a.id}`}
                          className="font-medium text-brand-800 hover:underline"
                        >
                          {a.name} {a.quantity > 1 ? `(x${a.quantity})` : ""}
                        </Link>
                        <p className="text-xs text-slate-500">
                          {a.category}
                          {a.serialNumber ? ` • SN: ${a.serialNumber}` : ""}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-slate-600">
                        <p>{formatDateDisplay(a.purchaseDate)}</p>
                        <p className="text-xs text-slate-400">
                          Cost: {formatCurrency(a.purchaseValue, currencySymbol)}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-slate-600 capitalize">
                        <p>{a.location || "-"}</p>
                        <p className="text-xs text-slate-400">Condition: {a.condition}</p>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <Badge
                          variant={
                            a.status === "active"
                              ? "income"
                              : a.status === "maintenance"
                                ? "warning"
                                : "expense"
                          }
                          className="capitalize"
                        >
                          {a.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-right font-semibold tabular-nums text-slate-900">
                        {formatCurrency(a.currentValue, currencySymbol)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <Link
                            href={`/assets/${a.id}`}
                            aria-label={`View ${a.name}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
                          >
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          </Link>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Edit ${a.name}`}
                            onClick={() => openEdit(a)}
                          >
                            <Edit3 className="h-4 w-4 text-slate-600" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Delete ${a.name}`}
                            onClick={() => setDeleting(a)}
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

      {/* Add / Edit Asset Modal */}
      <ModalDialog
        open={modalOpen}
        title={editing ? "Edit Asset" : "Register Asset"}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <Label htmlFor="a-name" step={1} required>Asset Name</Label>
              <Input
                id="a-name"
                required
                placeholder="e.g., Studio Camera Sony A7"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="a-cat" step={2} required>Category</Label>
              <Input
                id="a-cat"
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="a-date" step={3} required>Purchase Date</Label>
              <Input
                id="a-date"
                required
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="a-pval" step={4} required>Purchase Value</Label>
              <Input
                id="a-pval"
                required
                inputMode="decimal"
                value={purchaseValue}
                onChange={(e) => setPurchaseValue(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="a-cval" step={5} required>Current Value</Label>
              <Input
                id="a-cval"
                required
                inputMode="decimal"
                value={currentValue}
                onChange={(e) => setCurrentValue(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="a-qty" step={6} required>Quantity</Label>
              <Input
                id="a-qty"
                required
                type="number"
                min={1}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="a-loc" step={7}>Location</Label>
              <Input
                id="a-loc"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="a-cond" step={8}>Condition</Label>
              <Select
                id="a-cond"
                value={condition}
                onChange={(e) =>
                  setCondition(e.target.value as AssetRow["condition"])
                }
              >
                <option value="new">New</option>
                <option value="good">Good</option>
                <option value="fair">Fair</option>
                <option value="damaged">Damaged</option>
              </Select>
            </div>

            <div>
              <Label htmlFor="a-stat" step={9}>Status</Label>
              <Select
                id="a-stat"
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as AssetRow["status"])
                }
              >
                <option value="active">Active</option>
                <option value="maintenance">Maintenance</option>
                <option value="disposed">Disposed</option>
              </Select>
            </div>

            <div className="sm:col-span-2">
              <Label htmlFor="a-sn" step={10}>Serial Number</Label>
              <Input
                id="a-sn"
                value={serialNumber}
                onChange={(e) => setSerialNumber(e.target.value)}
              />
            </div>

            <div className="sm:col-span-2">
              <Label htmlFor="a-desc" step={11}>Description</Label>
              <Textarea
                id="a-desc"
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
              {submitting ? "Saving..." : "Save Asset"}
            </Button>
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Remove Asset?"
        description={
          deleting
            ? `Are you sure you want to remove "${deleting.name}" (${deleting.assetCode}) from the asset register?`
            : ""
        }
        confirmLabel="Remove Asset"
        isLoading={submitting}
        onCancel={() => setDeleting(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
