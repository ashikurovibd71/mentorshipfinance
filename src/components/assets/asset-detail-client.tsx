"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ClipboardCheck,
  Edit3,
  History,
  Package,
  RotateCcw,
  Trash2,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/money";
import { formatDateDisplay, todayIsoDate } from "@/lib/utils";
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
import {
  AUDIT_EVENT_META,
  type AssetAuditRow,
  type AssetEmployeeOption,
  type AssetRow,
  getAssetHolderDisplay,
} from "./asset-audit-types";
import { AssetAuditModal, type AuditActionMode } from "./asset-audit-modal";
import {
  AssetAssigneeFields,
  AssetCustodyChange,
} from "./asset-audit-shared";

export interface AssetDetailData extends AssetRow {
  purchaseId?: string | null;
  purchase?: { id: string; referenceNumber: string; vendorName: string } | null;
  audits?: AssetAuditRow[];
}

export function AssetDetailClient({
  initialAsset,
  employees,
  currencySymbol = "৳",
}: {
  initialAsset: AssetDetailData;
  employees: AssetEmployeeOption[];
  currencySymbol?: string;
}) {
  const router = useRouter();
  const [asset, setAsset] = React.useState(initialAsset);
  const [editOpen, setEditOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [auditOpen, setAuditOpen] = React.useState(false);
  const [auditAction, setAuditAction] = React.useState<
    AuditActionMode | undefined
  >(undefined);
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
  const [assigneeMode, setAssigneeMode] = React.useState(
    asset.assignedToEmployeeId || (asset.assignedToName ? "__custom__" : "")
  );
  const [customHolderName, setCustomHolderName] = React.useState(
    asset.assignedToEmployeeId ? "" : asset.assignedToName || ""
  );
  const [assignedAt, setAssignedAt] = React.useState(
    asset.assignedAt || todayIsoDate()
  );

  const syncEditFields = React.useCallback((next: AssetDetailData) => {
    setName(next.name);
    setCategory(next.category);
    setPurchaseDate(next.purchaseDate);
    setPurchaseValue(next.purchaseValue);
    setCurrentValue(next.currentValue);
    setQuantity(String(next.quantity));
    setLocation(next.location || "");
    setCondition(next.condition);
    setStatus(next.status);
    setSerialNumber(next.serialNumber || "");
    setDescription(next.description || "");
    if (next.assignedToEmployeeId) {
      setAssigneeMode(next.assignedToEmployeeId);
      setCustomHolderName("");
    } else if (next.assignedToName) {
      setAssigneeMode("__custom__");
      setCustomHolderName(next.assignedToName);
    } else {
      setAssigneeMode("");
      setCustomHolderName("");
    }
    setAssignedAt(next.assignedAt || todayIsoDate());
  }, []);

  async function reloadAsset() {
    const res = await fetch(`/api/assets/${asset.id}`);
    if (res.ok) {
      const json = await res.json();
      if (json.asset) {
        setAsset(json.asset);
        syncEditFields(json.asset);
      }
    }
  }

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (assigneeMode === "__custom__" && !customHolderName.trim()) {
      toast.error("Enter the name of the person using this asset");
      return;
    }

    setSubmitting(true);
    try {
      const assignedToEmployeeId =
        assigneeMode && assigneeMode !== "__custom__" ? assigneeMode : null;
      const assignedToName =
        assigneeMode === "__custom__" ? customHolderName.trim() : null;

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
          assignedToEmployeeId,
          assignedToName,
          assignedAt: assigneeMode ? assignedAt || todayIsoDate() : null,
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

  const currentHolder = getAssetHolderDisplay(asset);
  const audits = asset.audits || [];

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

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            onClick={() => {
              setAuditAction(currentHolder ? "verify" : "assign");
              setAuditOpen(true);
            }}
          >
            <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
            {currentHolder ? "Log Audit Check" : "Assign User"}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              syncEditFields(asset);
              setEditOpen(true);
            }}
          >
            <Edit3 className="h-4 w-4" aria-hidden="true" />
            Edit Asset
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
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
              <Package className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs text-slate-500">
                  {asset.assetCode}
                </span>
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
          {/* Current Custodian Card */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Current Custodian (Used By)
              </p>
              {currentHolder ? (
                <div className="mt-1">
                  <p className="text-base font-bold text-slate-900">
                    {asset.assignedToEmployeeId ? (
                      <Link
                        href={`/ledger/${asset.assignedToEmployeeId}`}
                        className="text-brand-800 hover:underline"
                      >
                        {currentHolder}
                      </Link>
                    ) : (
                      currentHolder
                    )}
                    {asset.assignedToEmployee?.designation ? (
                      <span className="ml-2 text-xs font-normal text-slate-500">
                        ({asset.assignedToEmployee.designation})
                      </span>
                    ) : null}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Assigned since {formatDateDisplay(asset.assignedAt)}
                    {asset.lastAuditedAt
                      ? ` · Last audited ${formatDateDisplay(asset.lastAuditedAt)}`
                      : ""}
                  </p>
                </div>
              ) : (
                <div className="mt-1">
                  <p className="text-base font-semibold text-slate-700">
                    Office Stock (Unassigned)
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {asset.lastAuditedAt
                      ? `Last audited ${formatDateDisplay(asset.lastAuditedAt)}`
                      : "Not yet assigned to any staff member"}
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setAuditAction("assign");
                  setAuditOpen(true);
                }}
              >
                <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {currentHolder ? "Transfer User" : "Assign User"}
              </Button>
              {currentHolder ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setAuditAction("return");
                    setAuditOpen(true);
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Return to Stock
                </Button>
              ) : null}
            </div>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm border-b border-slate-100 pb-6">
            <div>
              <dt className="text-xs font-medium uppercase text-slate-400">
                Acquired Date
              </dt>
              <dd className="mt-1 font-medium">
                {formatDateDisplay(asset.purchaseDate)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase text-slate-400">
                Quantity
              </dt>
              <dd className="mt-1 font-medium">{asset.quantity}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase text-slate-400">
                Condition
              </dt>
              <dd className="mt-1 font-medium capitalize">{asset.condition}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase text-slate-400">
                Location
              </dt>
              <dd className="mt-1 font-medium">{asset.location || "-"}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase text-slate-400">
                Serial Number / IMEI
              </dt>
              <dd className="mt-1 font-mono text-xs">
                {asset.serialNumber || "-"}
              </dd>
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
            <h2 className="text-sm font-semibold text-slate-900">
              Notes &amp; Description
            </h2>
            <p className="mt-1 text-sm text-slate-600 whitespace-pre-wrap">
              {asset.description || "No description provided."}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Asset Audit History */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <History className="h-4 w-4 text-brand-700" aria-hidden="true" />
              Custody &amp; Audit History ({audits.length})
            </CardTitle>
            <CardDescription>
              Complete log of who used this asset, handovers, returns, and physical audit checks.
            </CardDescription>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setAuditAction("verify");
              setAuditOpen(true);
            }}
          >
            <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Record Audit
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {audits.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={History}
                title="No custody or audit entries yet"
                description="Assign this asset to a user or record a physical audit check to start building its audit trail."
              />
            </div>
          ) : (
            <div
              className="table-wrapper"
              tabIndex={0}
              role="region"
              aria-label="Asset custody history"
            >
              <table className="w-full text-sm text-left border-collapse">
                <caption className="visually-hidden">
                  Custody and audit history for {asset.name}
                </caption>
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Date
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Event
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Custodian
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Condition &amp; Location
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Notes &amp; Auditor
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {audits.map((log) => {
                    const meta = AUDIT_EVENT_META[log.eventType];
                    return (
                      <tr key={log.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                          {formatDateDisplay(log.auditDate)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <Badge variant={meta.variant}>{meta.label}</Badge>
                        </td>
                        <td className="px-4 py-3">
                          <AssetCustodyChange log={log} />
                        </td>
                        <td className="px-4 py-3 text-slate-600 capitalize">
                          <p>{log.condition}</p>
                          <p className="text-xs text-slate-400">
                            {log.location || "-"}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          <p>{log.notes || "-"}</p>
                          {log.recordedByName ? (
                            <p className="mt-0.5 text-[11px] text-slate-400">
                              By {log.recordedByName}
                            </p>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <ModalDialog
        open={editOpen}
        title="Edit Asset"
        onClose={() => setEditOpen(false)}
      >
        <form onSubmit={handleUpdate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <Label htmlFor="ad-name" required>
                Asset Name
              </Label>
              <Input
                id="ad-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="ad-cat" required>
                Category
              </Label>
              <Input
                id="ad-cat"
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="ad-date" required>
                Purchase Date
              </Label>
              <Input
                id="ad-date"
                required
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="ad-pval" required>
                Purchase Value
              </Label>
              <Input
                id="ad-pval"
                required
                inputMode="decimal"
                value={purchaseValue}
                onChange={(e) => setPurchaseValue(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="ad-cval" required>
                Current Value
              </Label>
              <Input
                id="ad-cval"
                required
                inputMode="decimal"
                value={currentValue}
                onChange={(e) => setCurrentValue(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="ad-qty" required>
                Quantity
              </Label>
              <Input
                id="ad-qty"
                required
                type="number"
                min={1}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="ad-loc">Location</Label>
              <Input
                id="ad-loc"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="ad-cond">Condition</Label>
              <Select
                id="ad-cond"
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
              <Label htmlFor="ad-stat">Status</Label>
              <Select
                id="ad-stat"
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
              <Label htmlFor="ad-sn">Serial Number / IMEI</Label>
              <Input
                id="ad-sn"
                value={serialNumber}
                onChange={(e) => setSerialNumber(e.target.value)}
              />
            </div>
            <AssetAssigneeFields
              idPrefix="ad"
              employees={employees}
              assigneeMode={assigneeMode}
              customHolderName={customHolderName}
              assignedAt={assignedAt}
              onAssigneeModeChange={setAssigneeMode}
              onCustomHolderNameChange={setCustomHolderName}
              onAssignedAtChange={setAssignedAt}
            />
            <div className="sm:col-span-2">
              <Label htmlFor="ad-desc">Description</Label>
              <Textarea
                id="ad-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </form>
      </ModalDialog>

      <AssetAuditModal
        open={auditOpen}
        asset={asset}
        employees={employees}
        defaultAction={auditAction}
        onClose={() => setAuditOpen(false)}
        onSuccess={() => {
          void reloadAsset();
          router.refresh();
        }}
      />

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
