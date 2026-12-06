"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Edit3, Package, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/money";
import { formatDateDisplay } from "@/lib/utils";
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
import type { AssetRow } from "./assets-manager";

export interface AssetDetailData extends AssetRow {
  purchaseId?: string | null;
  purchase?: { id: string; referenceNumber: string; vendorName: string } | null;
}

export function AssetDetailClient({
  initialAsset,
  currencySymbol = "৳",
}: {
  initialAsset: AssetDetailData;
  currencySymbol?: string;
}) {
  const router = useRouter();
  const [asset, setAsset] = React.useState(initialAsset);
  const [editOpen, setEditOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);

  const [name, setName] = React.useState(asset.name);
  const [category, setCategory] = React.useState(asset.category);
  const [purchaseDate, setPurchaseDate] = React.useState(asset.purchaseDate);
  const [purchaseValue, setPurchaseValue] = React.useState(asset.purchaseValue);
  const [currentValue, setCurrentValue] = React.useState(asset.currentValue);
  const [quantity, setQuantity] = React.useState(String(asset.quantity));
  const [location, setLocation] = React.useState(asset.location || "");
  const [condition, setCondition] = React.useState(asset.condition);
  const [status, setStatus] = React.useState(asset.status);
  const [serialNumber, setSerialNumber] = React.useState(asset.serialNumber || "");
  const [description, setDescription] = React.useState(asset.description || "");

  async function reloadAsset() {
    const res = await fetch(`/api/assets/${asset.id}`);
    if (res.ok) {
      const json = await res.json();
      if (json.asset) setAsset(json.asset);
    }
  }

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch(`/api/assets/${asset.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          category,
          purchaseDate,
          purchaseValue,
          currentValue,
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
        toast.error(json.error || "Failed to update asset");
        return;
      }
      toast.success("Asset updated");
      setEditOpen(false);
      await reloadAsset();
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/assets/${asset.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        toast.error("Failed to remove asset");
        return;
      }
      toast.success("Asset removed from register");
      router.push("/assets");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/assets"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Asset Register
        </Link>

        <div className="flex gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={() => setEditOpen(true)}>
            <Edit3 className="h-4 w-4" aria-hidden="true" />
            Edit Asset
          </Button>
          <Button type="button" variant="destructive" size="sm" onClick={() => setDeleteOpen(true)}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Delete
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
              <Package className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs text-slate-500">{asset.assetCode}</span>
                <Badge
                  variant={
                    asset.status === "active"
                      ? "income"
                      : asset.status === "maintenance"
                        ? "warning"
                        : "expense"
                  }
                  className="capitalize"
                >
                  {asset.status}
                </Badge>
              </div>
              <CardTitle className="mt-1.5 text-xl">{asset.name}</CardTitle>
              <CardDescription>{asset.category}</CardDescription>
            </div>
          </div>

          <div className="sm:text-right">
            <p className="text-xs text-slate-500">Current Valuation</p>
            <p className="text-3xl font-bold text-slate-900 tabular-nums">
              {formatCurrency(asset.currentValue, currencySymbol)}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              Original Cost: {formatCurrency(asset.purchaseValue, currencySymbol)}
            </p>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm border-b border-slate-100 pb-6">
            <div>
              <dt className="text-xs font-medium uppercase text-slate-400">Acquired Date</dt>
              <dd className="mt-1 font-medium">{formatDateDisplay(asset.purchaseDate)}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase text-slate-400">Quantity</dt>
              <dd className="mt-1 font-medium">{asset.quantity}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase text-slate-400">Condition</dt>
              <dd className="mt-1 font-medium capitalize">{asset.condition}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase text-slate-400">Location</dt>
              <dd className="mt-1 font-medium">{asset.location || "-"}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase text-slate-400">Serial Number</dt>
              <dd className="mt-1 font-mono text-xs">{asset.serialNumber || "-"}</dd>
            </div>
          </dl>

          {asset.purchase ? (
            <div className="rounded-lg bg-blue-50/70 border border-blue-200 px-4 py-3 text-sm">
              Linked Purchase Order:{" "}
              <Link
                href={`/purchases/${asset.purchase.id}`}
                className="font-semibold text-blue-800 hover:underline"
              >
                {asset.purchase.referenceNumber} ({asset.purchase.vendorName})
              </Link>
            </div>
          ) : null}

          <div>
            <h2 className="text-sm font-semibold text-slate-900">Notes &amp; Description</h2>
            <p className="mt-1 text-sm text-slate-600 whitespace-pre-wrap">
              {asset.description || "No description provided."}
            </p>
          </div>
        </CardContent>
      </Card>

      <ModalDialog open={editOpen} title="Edit Asset" onClose={() => setEditOpen(false)}>
        <form onSubmit={handleUpdate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <Label htmlFor="ad-name" required>Asset Name</Label>
              <Input id="ad-name" required value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="ad-cat" required>Category</Label>
              <Input id="ad-cat" required value={category} onChange={(e) => setCategory(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="ad-date" required>Purchase Date</Label>
              <Input id="ad-date" required type="date" value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="ad-pval" required>Purchase Value</Label>
              <Input id="ad-pval" required inputMode="decimal" value={purchaseValue} onChange={(e) => setPurchaseValue(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="ad-cval" required>Current Value</Label>
              <Input id="ad-cval" required inputMode="decimal" value={currentValue} onChange={(e) => setCurrentValue(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="ad-qty" required>Quantity</Label>
              <Input id="ad-qty" required type="number" min={1} value={quantity} onChange={(e) => setQuantity(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="ad-loc">Location</Label>
              <Input id="ad-loc" value={location} onChange={(e) => setLocation(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="ad-cond">Condition</Label>
              <Select id="ad-cond" value={condition} onChange={(e) => setCondition(e.target.value as AssetRow["condition"])}>
                <option value="new">New</option>
                <option value="good">Good</option>
                <option value="fair">Fair</option>
                <option value="damaged">Damaged</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="ad-stat">Status</Label>
              <Select id="ad-stat" value={status} onChange={(e) => setStatus(e.target.value as AssetRow["status"])}>
                <option value="active">Active</option>
                <option value="maintenance">Maintenance</option>
                <option value="disposed">Disposed</option>
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="ad-sn">Serial Number</Label>
              <Input id="ad-sn" value={serialNumber} onChange={(e) => setSerialNumber(e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="ad-desc">Description</Label>
              <Textarea id="ad-desc" value={description} onChange={(e) => setDescription(e.target.value)} />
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
        title="Remove Asset?"
        description={`Are you sure you want to remove "${asset.name}" (${asset.assetCode}) from the asset register?`}
        confirmLabel="Remove Asset"
        isLoading={submitting}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
