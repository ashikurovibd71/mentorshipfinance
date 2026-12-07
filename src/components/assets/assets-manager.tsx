"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ClipboardCheck,
  Download,
  Edit3,
  Eye,
  History,
  Package,
  Plus,
  Search,
  Trash2,
  User,
} from "lucide-react";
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

export type { AssetRow };

function escapeCsvCell(value: string | null | undefined): string {
  const str = String(value ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function AssetsManager({
  initialAssets,
  initialPurchaseValue,
  initialCurrentValue,
  initialAssignedCount,
  initialUnassignedCount,
  initialAudits,
  employees,
  currencySymbol = "৳",
}: {
  initialAssets: AssetRow[];
  initialPurchaseValue: string;
  initialCurrentValue: string;
  initialAssignedCount: number;
  initialUnassignedCount: number;
  initialAudits: AssetAuditRow[];
  employees: AssetEmployeeOption[];
  currencySymbol?: string;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = React.useState<"register" | "audits">(
    "register"
  );

  // Asset Register state
  const [items, setItems] = React.useState<AssetRow[]>(initialAssets);
  const [totalPurchaseValue, setTotalPurchaseValue] =
    React.useState(initialPurchaseValue);
  const [totalCurrentValue, setTotalCurrentValue] =
    React.useState(initialCurrentValue);
  const [assignedCount, setAssignedCount] = React.useState(initialAssignedCount);
  const [unassignedCount, setUnassignedCount] = React.useState(
    initialUnassignedCount
  );

  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [assignmentFilter, setAssignmentFilter] = React.useState("all");
  const [employeeFilter, setEmployeeFilter] = React.useState("all");

  // Audit Log state
  const [audits, setAudits] = React.useState<AssetAuditRow[]>(initialAudits);
  const [auditSearch, setAuditSearch] = React.useState("");
  const [auditEventFilter, setAuditEventFilter] = React.useState("all");
  const [auditEmployeeFilter, setAuditEmployeeFilter] = React.useState("all");
  const [auditFromDate, setAuditFromDate] = React.useState("");
  const [auditToDate, setAuditToDate] = React.useState("");
  const [auditLoading, setAuditLoading] = React.useState(false);

  // Modals
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<AssetRow | null>(null);
  const [deleting, setDeleting] = React.useState<AssetRow | null>(null);
  const [auditingAsset, setAuditingAsset] = React.useState<AssetRow | null>(
    null
  );
  const [auditingDefaultAction, setAuditingDefaultAction] = React.useState<
    AuditActionMode | undefined
  >(undefined);
  const [submitting, setSubmitting] = React.useState(false);

  // Asset Form state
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
  const [assigneeMode, setAssigneeMode] = React.useState("");
  const [customHolderName, setCustomHolderName] = React.useState("");
  const [assignedAt, setAssignedAt] = React.useState(todayIsoDate());

  const fetchAssets = React.useCallback(async () => {
    const params = new URLSearchParams();
    if (statusFilter !== "all") params.set("status", statusFilter);
    if (assignmentFilter !== "all") params.set("assignment", assignmentFilter);
    if (employeeFilter !== "all") params.set("employeeId", employeeFilter);
    if (search.trim()) params.set("search", search.trim());

    const res = await fetch(`/api/assets?${params.toString()}`);
    if (res.ok) {
      const json = await res.json();
      setItems(json.items || []);
      setTotalPurchaseValue(json.totalPurchaseValue || "0.00");
      setTotalCurrentValue(json.totalCurrentValue || "0.00");
      setAssignedCount(json.assignedCount ?? 0);
      setUnassignedCount(json.unassignedCount ?? 0);
    }
  }, [statusFilter, assignmentFilter, employeeFilter, search]);

  const fetchAudits = React.useCallback(async () => {
    setAuditLoading(true);
    try {
      const params = new URLSearchParams();
      if (auditEventFilter !== "all") params.set("eventType", auditEventFilter);
      if (auditEmployeeFilter !== "all")
        params.set("employeeId", auditEmployeeFilter);
      if (auditSearch.trim()) params.set("search", auditSearch.trim());
      if (auditFromDate) params.set("startDate", auditFromDate);
      if (auditToDate) params.set("endDate", auditToDate);

      const res = await fetch(`/api/assets/audits?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setAudits(json.audits || []);
      }
    } finally {
      setAuditLoading(false);
    }
  }, [
    auditEventFilter,
    auditEmployeeFilter,
    auditSearch,
    auditFromDate,
    auditToDate,
  ]);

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
    setAssigneeMode("");
    setCustomHolderName("");
    setAssignedAt(todayIsoDate());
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
    if (a.assignedToEmployeeId) {
      setAssigneeMode(a.assignedToEmployeeId);
      setCustomHolderName("");
    } else if (a.assignedToName) {
      setAssigneeMode("__custom__");
      setCustomHolderName(a.assignedToName);
    } else {
      setAssigneeMode("");
      setCustomHolderName("");
    }
    setAssignedAt(a.assignedAt || todayIsoDate());
    setModalOpen(true);
  }

  function openAuditModal(a: AssetRow, defaultAction?: AuditActionMode) {
    setAuditingDefaultAction(defaultAction);
    setAuditingAsset(a);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (assigneeMode === "__custom__" && !customHolderName.trim()) {
      toast.error("Enter the name of the person using this asset");
      return;
    }

    setSubmitting(true);
    try {
      const url = editing ? `/api/assets/${editing.id}` : "/api/assets";
      const method = editing ? "PATCH" : "POST";

      const assignedToEmployeeId =
        assigneeMode && assigneeMode !== "__custom__" ? assigneeMode : null;
      const assignedToName =
        assigneeMode === "__custom__" ? customHolderName.trim() : null;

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
          assignedToEmployeeId,
          assignedToName,
          assignedAt: assigneeMode ? assignedAt || todayIsoDate() : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to save asset");
        return;
      }
      toast.success(editing ? "Asset updated" : "Asset registered");
      setModalOpen(false);
      await Promise.all([fetchAssets(), fetchAudits()]);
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
      await Promise.all([fetchAssets(), fetchAudits()]);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  function handleExportAuditsCsv() {
    if (audits.length === 0) {
      toast.error("No audit records to export");
      return;
    }
    const headers = [
      "Audit Date",
      "Asset Code",
      "Asset Name",
      "Serial Number",
      "Event",
      "Previous Holder",
      "Current Holder",
      "Condition",
      "Location",
      "Notes",
      "Audited By",
    ];
    const rows = audits.map((a) => [
      a.auditDate,
      a.asset?.assetCode || "",
      a.asset?.name || "",
      a.asset?.serialNumber || "",
      AUDIT_EVENT_META[a.eventType]?.label || a.eventType,
      a.previousHolderName || "Office Stock",
      a.holderName || "Office Stock",
      a.condition,
      a.location || "",
      a.notes || "",
      a.recordedByName || "",
    ]);
    const csvContent = [
      headers.map(escapeCsvCell).join(","),
      ...rows.map((r) => r.map(escapeCsvCell).join(",")),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `asset-audit-log-${todayIsoDate()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Asset Register &amp; Custody Audit
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Track laptops, mobiles, studio gear, who is using each item, and complete audit history.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setActiveTab("register")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === "register"
                  ? "bg-brand-700 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Package className="h-3.5 w-3.5" aria-hidden="true" />
              Asset Register ({items.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("audits")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === "audits"
                  ? "bg-brand-700 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              Asset Audit Log ({audits.length})
            </button>
          </div>

          <Button type="button" onClick={openNew}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Asset
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">Registered Assets</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{items.length}</p>
            <p className="mt-1 text-xs text-slate-500">
              {assignedCount} in use &middot; {unassignedCount} in stock
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">Assigned / In Use</p>
            <p className="mt-1 text-2xl font-bold text-emerald-700">
              {assignedCount}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Assets currently held by staff
            </p>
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

      {activeTab === "register" ? (
        <>
          {/* Filter Bar */}
          <Card>
            <CardContent className="p-4">
              <search>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void fetchAssets();
                  }}
                  className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5 items-end"
                >
                  <div className="min-w-0 lg:col-span-2">
                    <Label htmlFor="ast-q" className="text-xs">
                      Search
                    </Label>
                    <div className="relative">
                      <Search
                        className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400"
                        aria-hidden="true"
                      />
                      <Input
                        id="ast-q"
                        type="search"
                        placeholder="Asset, code, serial, or user name..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="pl-9"
                      />
                    </div>
                  </div>

                  <div className="min-w-0">
                    <Label htmlFor="ast-custody" className="text-xs">
                      Custody
                    </Label>
                    <Select
                      id="ast-custody"
                      value={assignmentFilter}
                      onChange={(e) => setAssignmentFilter(e.target.value)}
                    >
                      <option value="all">All Custody</option>
                      <option value="assigned">In Use (Assigned)</option>
                      <option value="unassigned">Office Stock (Unassigned)</option>
                    </Select>
                  </div>

                  <div className="min-w-0">
                    <Label htmlFor="ast-emp" className="text-xs">
                      Assigned User
                    </Label>
                    <Select
                      id="ast-emp"
                      value={employeeFilter}
                      onChange={(e) => setEmployeeFilter(e.target.value)}
                    >
                      <option value="all">All Users</option>
                      {employees.map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.name}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="flex gap-2 items-end min-w-0">
                    <div className="flex-1 min-w-0">
                      <Label htmlFor="ast-status" className="text-xs">
                        Status
                      </Label>
                      <Select
                        id="ast-status"
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                      >
                        <option value="all">All</option>
                        <option value="active">Active</option>
                        <option value="maintenance">Maintenance</option>
                        <option value="disposed">Disposed</option>
                      </Select>
                    </div>
                    <Button type="submit">Apply</Button>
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
                    <caption className="visually-hidden">
                      Company fixed assets and current custodians
                    </caption>
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                      <tr>
                        <th scope="col" className="px-4 py-3 font-medium">
                          Asset Code
                        </th>
                        <th scope="col" className="px-4 py-3 font-medium">
                          Name &amp; Category
                        </th>
                        <th scope="col" className="px-4 py-3 font-medium">
                          Used By (Custodian)
                        </th>
                        <th scope="col" className="px-4 py-3 font-medium">
                          Location &amp; Condition
                        </th>
                        <th scope="col" className="px-4 py-3 font-medium">
                          Status
                        </th>
                        <th scope="col" className="px-4 py-3 font-medium text-right">
                          Current Value
                        </th>
                        <th scope="col" className="px-4 py-3 font-medium text-right">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {items.map((a) => {
                        const holder = getAssetHolderDisplay(a);
                        return (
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
                              <p className="text-[11px] text-slate-400">
                                Acquired {formatDateDisplay(a.purchaseDate)}
                              </p>
                            </td>
                            <td className="px-4 py-3.5">
                              {holder ? (
                                <div>
                                  <div className="flex items-center gap-1.5 font-medium text-slate-900">
                                    <User
                                      className="h-3.5 w-3.5 shrink-0 text-brand-700"
                                      aria-hidden="true"
                                    />
                                    {a.assignedToEmployeeId ? (
                                      <Link
                                        href={`/ledger/${a.assignedToEmployeeId}`}
                                        className="hover:text-brand-700 hover:underline"
                                      >
                                        {holder}
                                      </Link>
                                    ) : (
                                      <span>{holder}</span>
                                    )}
                                  </div>
                                  <p className="mt-0.5 text-xs text-slate-500">
                                    {a.assignedToEmployee?.designation
                                      ? `${a.assignedToEmployee.designation} · `
                                      : ""}
                                    {a.assignedAt
                                      ? `Since ${formatDateDisplay(a.assignedAt)}`
                                      : "Assigned"}
                                  </p>
                                  {a.lastAuditedAt ? (
                                    <p className="text-[11px] text-emerald-700">
                                      Audited {formatDateDisplay(a.lastAuditedAt)}
                                    </p>
                                  ) : null}
                                </div>
                              ) : (
                                <div>
                                  <Badge variant="default">Office Stock</Badge>
                                  {a.lastAuditedAt ? (
                                    <p className="mt-1 text-[11px] text-slate-400">
                                      Audited {formatDateDisplay(a.lastAuditedAt)}
                                    </p>
                                  ) : null}
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-3.5 text-slate-600 capitalize">
                              <p>{a.location || "-"}</p>
                              <p className="text-xs text-slate-400">
                                Condition: {a.condition}
                              </p>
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
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`Audit or assign ${a.name}`}
                                  title="Assign / Log Asset Audit"
                                  onClick={() => openAuditModal(a)}
                                >
                                  <ClipboardCheck
                                    className="h-4 w-4 text-brand-700"
                                    aria-hidden="true"
                                  />
                                </Button>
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
                                  <Edit3
                                    className="h-4 w-4 text-slate-600"
                                    aria-hidden="true"
                                  />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`Delete ${a.name}`}
                                  onClick={() => setDeleting(a)}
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
            </CardContent>
          </Card>
        </>
      ) : (
        <>
          {/* Audit Log Filters */}
          <Card>
            <CardContent className="p-4">
              <search>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void fetchAudits();
                  }}
                  className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6 items-end"
                >
                  <div className="min-w-0 lg:col-span-2">
                    <Label htmlFor="aa-q" className="text-xs">
                      Search Audits
                    </Label>
                    <div className="relative">
                      <Search
                        className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400"
                        aria-hidden="true"
                      />
                      <Input
                        id="aa-q"
                        type="search"
                        placeholder="Asset, serial, holder, or notes..."
                        value={auditSearch}
                        onChange={(e) => setAuditSearch(e.target.value)}
                        className="pl-9"
                      />
                    </div>
                  </div>

                  <div className="min-w-0">
                    <Label htmlFor="aa-ev" className="text-xs">
                      Event Type
                    </Label>
                    <Select
                      id="aa-ev"
                      value={auditEventFilter}
                      onChange={(e) => setAuditEventFilter(e.target.value)}
                    >
                      <option value="all">All Events</option>
                      <option value="assigned">Assigned</option>
                      <option value="transferred">Transferred</option>
                      <option value="verified">Audit Verified</option>
                      <option value="returned">Returned</option>
                    </Select>
                  </div>

                  <div className="min-w-0">
                    <Label htmlFor="aa-filter-emp" className="text-xs">
                      Employee / Teacher
                    </Label>
                    <Select
                      id="aa-filter-emp"
                      value={auditEmployeeFilter}
                      onChange={(e) => setAuditEmployeeFilter(e.target.value)}
                    >
                      <option value="all">All Staff</option>
                      {employees.map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.name}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="min-w-0">
                    <Label htmlFor="aa-from" className="text-xs">
                      From Date
                    </Label>
                    <Input
                      id="aa-from"
                      type="date"
                      value={auditFromDate}
                      onChange={(e) => setAuditFromDate(e.target.value)}
                    />
                  </div>

                  <div className="min-w-0">
                    <Label htmlFor="aa-to" className="text-xs">
                      To Date
                    </Label>
                    <Input
                      id="aa-to"
                      type="date"
                      value={auditToDate}
                      onChange={(e) => setAuditToDate(e.target.value)}
                    />
                  </div>

                  <div className="col-span-full flex flex-wrap items-center justify-end gap-2 pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleExportAuditsCsv}
                    >
                      <Download className="h-4 w-4" aria-hidden="true" />
                      Export Audit CSV
                    </Button>
                    <Button type="submit" disabled={auditLoading}>
                      {auditLoading ? "Filtering..." : "Apply Filters"}
                    </Button>
                  </div>
                </form>
              </search>
            </CardContent>
          </Card>

          {/* Asset Audit History Table */}
          <Card>
            <CardContent className="p-0">
              {audits.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    icon={History}
                    title="No asset audit records yet"
                    description="Assign a laptop or mobile to a staff member, or click the audit icon on any asset to record a handover or verification."
                    action={
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setActiveTab("register")}
                      >
                        Go to Asset Register
                      </Button>
                    }
                  />
                </div>
              ) : (
                <div
                  className="table-wrapper"
                  tabIndex={0}
                  role="region"
                  aria-label="Asset audit history"
                >
                  <table className="w-full text-sm text-left border-collapse">
                    <caption className="visually-hidden">
                      Chronological asset custody and verification audit log
                    </caption>
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                      <tr>
                        <th scope="col" className="px-4 py-3 font-medium">
                          Date
                        </th>
                        <th scope="col" className="px-4 py-3 font-medium">
                          Asset
                        </th>
                        <th scope="col" className="px-4 py-3 font-medium">
                          Event
                        </th>
                        <th scope="col" className="px-4 py-3 font-medium">
                          Custody (Who Uses It)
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
                            <td className="px-4 py-3.5 whitespace-nowrap text-slate-600">
                              {formatDateDisplay(log.auditDate)}
                            </td>
                            <td className="px-4 py-3.5">
                              {log.asset ? (
                                <>
                                  <Link
                                    href={`/assets/${log.asset.id}`}
                                    className="font-medium text-brand-800 hover:underline"
                                  >
                                    {log.asset.name}
                                  </Link>
                                  <p className="text-xs font-mono text-slate-500">
                                    {log.asset.assetCode}
                                    {log.asset.serialNumber
                                      ? ` · SN: ${log.asset.serialNumber}`
                                      : ""}
                                  </p>
                                </>
                              ) : (
                                "-"
                              )}
                            </td>
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              <Badge variant={meta.variant}>{meta.label}</Badge>
                            </td>
                            <td className="px-4 py-3.5">
                              <AssetCustodyChange log={log} />
                            </td>
                            <td className="px-4 py-3.5 text-slate-600 capitalize">
                              <p>{log.condition}</p>
                              <p className="text-xs text-slate-400">
                                {log.location || "-"}
                              </p>
                            </td>
                            <td className="px-4 py-3.5 text-xs text-slate-600">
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
        </>
      )}

      {/* Add / Edit Asset Modal */}
      <ModalDialog
        open={modalOpen}
        title={editing ? "Edit Asset" : "Register Asset"}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <Label htmlFor="a-name" step={1} required>
                Asset Name
              </Label>
              <Input
                id="a-name"
                required
                placeholder="e.g., MacBook Pro 14 / iPhone 15 / Studio Camera"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="a-cat" step={2} required>
                Category
              </Label>
              <Input
                id="a-cat"
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="a-date" step={3} required>
                Purchase Date
              </Label>
              <Input
                id="a-date"
                required
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="a-pval" step={4} required>
                Purchase Value
              </Label>
              <Input
                id="a-pval"
                required
                inputMode="decimal"
                value={purchaseValue}
                onChange={(e) => setPurchaseValue(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="a-cval" step={5} required>
                Current Value
              </Label>
              <Input
                id="a-cval"
                required
                inputMode="decimal"
                value={currentValue}
                onChange={(e) => setCurrentValue(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="a-qty" step={6} required>
                Quantity
              </Label>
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
              <Label htmlFor="a-loc" step={7}>
                Location
              </Label>
              <Input
                id="a-loc"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="a-cond" step={8}>
                Condition
              </Label>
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
              <Label htmlFor="a-stat" step={9}>
                Status
              </Label>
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
              <Label htmlFor="a-sn" step={10}>
                Serial Number / IMEI
              </Label>
              <Input
                id="a-sn"
                placeholder="Laptop serial or mobile IMEI"
                value={serialNumber}
                onChange={(e) => setSerialNumber(e.target.value)}
              />
            </div>

            <AssetAssigneeFields
              idPrefix="a"
              step={11}
              employees={employees}
              assigneeMode={assigneeMode}
              customHolderName={customHolderName}
              assignedAt={assignedAt}
              onAssigneeModeChange={setAssigneeMode}
              onCustomHolderNameChange={setCustomHolderName}
              onAssignedAtChange={setAssignedAt}
            />

            <div className="sm:col-span-2">
              <Label htmlFor="a-desc" step={12}>
                Description
              </Label>
              <Textarea
                id="a-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Saving..." : "Save Asset"}
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Asset Audit / Assignment Modal */}
      <AssetAuditModal
        open={Boolean(auditingAsset)}
        asset={auditingAsset}
        employees={employees}
        defaultAction={auditingDefaultAction}
        onClose={() => setAuditingAsset(null)}
        onSuccess={() => {
          void Promise.all([fetchAssets(), fetchAudits()]);
          router.refresh();
        }}
      />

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
