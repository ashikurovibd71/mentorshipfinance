"use client";

import * as React from "react";
import { ArrowRightLeft, ClipboardCheck, RotateCcw, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { todayIsoDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/form-controls";
import { ModalDialog } from "@/components/ui/modal-dialog";
import {
  type AssetEmployeeOption,
  type AssetRow,
  getAssetHolderDisplay,
} from "./asset-audit-types";

export type AuditActionMode = "assign" | "verify" | "return";

export function AssetAuditModal({
  open,
  asset,
  employees,
  defaultAction,
  onClose,
  onSuccess,
}: {
  open: boolean;
  asset: AssetRow | null;
  employees: AssetEmployeeOption[];
  defaultAction?: AuditActionMode;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const currentHolder = asset ? getAssetHolderDisplay(asset) : null;

  const [action, setAction] = React.useState<AuditActionMode>("assign");
  const [assigneeMode, setAssigneeMode] = React.useState<string>("");
  const [customHolderName, setCustomHolderName] = React.useState("");
  const [auditDate, setAuditDate] = React.useState(todayIsoDate());
  const [condition, setCondition] = React.useState<AssetRow["condition"]>("good");
  const [location, setLocation] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (!open || !asset) return;
    const holder = getAssetHolderDisplay(asset);
    const initialAction: AuditActionMode =
      defaultAction || (holder ? "verify" : "assign");

    setAction(initialAction);
    if (asset.assignedToEmployeeId) {
      setAssigneeMode(asset.assignedToEmployeeId);
      setCustomHolderName("");
    } else if (asset.assignedToName) {
      setAssigneeMode("__custom__");
      setCustomHolderName(asset.assignedToName);
    } else {
      setAssigneeMode(employees[0]?.id || "__custom__");
      setCustomHolderName("");
    }
    setAuditDate(todayIsoDate());
    setCondition(asset.condition);
    setLocation(asset.location || "");
    setNotes("");
  }, [open, asset, defaultAction, employees]);

  if (!asset) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!asset) return;

    if (action === "assign") {
      if (assigneeMode === "__custom__" && !customHolderName.trim()) {
        toast.error("Enter the name of the person using this asset");
        return;
      }
      if (!assigneeMode) {
        toast.error("Select a team member or enter a custom name");
        return;
      }
    }

    setSubmitting(true);
    try {
      const payload =
        action === "assign"
          ? {
              action,
              employeeId: assigneeMode === "__custom__" ? null : assigneeMode,
              holderName:
                assigneeMode === "__custom__" ? customHolderName.trim() : null,
              auditDate,
              condition,
              location: location.trim() || null,
              notes: notes.trim() || null,
            }
          : {
              action,
              employeeId: null,
              holderName: null,
              auditDate,
              condition,
              location: location.trim() || null,
              notes: notes.trim() || null,
            };

      const res = await fetch(`/api/assets/${asset.id}/audit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to record asset audit");
        return;
      }

      const successMsg =
        action === "assign"
          ? currentHolder
            ? "Asset transferred and audit logged"
            : "Asset assigned and audit logged"
          : action === "return"
            ? "Asset returned to office stock"
            : "Asset audit verification recorded";
      toast.success(successMsg);
      onClose();
      onSuccess();
    } catch {
      toast.error("Network error while saving asset audit");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ModalDialog
      open={open}
      title="Asset Custody & Audit"
      description={`${asset.assetCode} — ${asset.name}${asset.serialNumber ? ` (SN: ${asset.serialNumber})` : ""}`}
      onClose={onClose}
      maxWidthClass="w-[min(95vw,580px)]"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
          <span>
            Current Custodian:{" "}
            <strong className="text-slate-900">
              {currentHolder || "Office Stock (Unassigned)"}
            </strong>
          </span>
          {asset.lastAuditedAt ? (
            <span className="text-slate-500">
              Last audited: {asset.lastAuditedAt}
            </span>
          ) : null}
        </div>

        <div>
          <Label>Audit Action</Label>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => setAction("assign")}
              className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                action === "assign"
                  ? "border-brand-700 bg-brand-50 text-brand-800"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {currentHolder ? (
                <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {currentHolder ? "Transfer User" : "Assign User"}
            </button>

            <button
              type="button"
              onClick={() => setAction("verify")}
              className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                action === "verify"
                  ? "border-brand-700 bg-brand-50 text-brand-800"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Audit Check
            </button>

            <button
              type="button"
              disabled={!currentHolder}
              onClick={() => setAction("return")}
              className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 ${
                action === "return"
                  ? "border-amber-600 bg-amber-50 text-amber-900"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Return to Stock
            </button>
          </div>
        </div>

        {action === "assign" ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className={assigneeMode === "__custom__" ? "" : "sm:col-span-2"}>
              <Label htmlFor="aa-emp" required>
                Who will use this asset?
              </Label>
              <Select
                id="aa-emp"
                value={assigneeMode}
                onChange={(e) => setAssigneeMode(e.target.value)}
              >
                {employees.length > 0 ? (
                  <optgroup label="Registered Teachers & Staff">
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name} ({emp.employeeCode} · {emp.designation}
                        {emp.status === "inactive" ? " · Inactive" : ""})
                      </option>
                    ))}
                  </optgroup>
                ) : null}
                <option value="__custom__">Other / Custom Person or Desk</option>
              </Select>
            </div>

            {assigneeMode === "__custom__" ? (
              <div>
                <Label htmlFor="aa-custom" required>
                  Person / Desk Name
                </Label>
                <Input
                  id="aa-custom"
                  required
                  placeholder="e.g., Tanvir (Intern) / Studio Desk"
                  value={customHolderName}
                  onChange={(e) => setCustomHolderName(e.target.value)}
                />
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <Label htmlFor="aa-date" required>
              {action === "verify"
                ? "Audit Date"
                : action === "return"
                  ? "Return Date"
                  : "Handover Date"}
            </Label>
            <Input
              id="aa-date"
              type="date"
              required
              value={auditDate}
              onChange={(e) => setAuditDate(e.target.value)}
            />
          </div>

          <div>
            <Label htmlFor="aa-cond" required>
              Condition
            </Label>
            <Select
              id="aa-cond"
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
            <Label htmlFor="aa-loc">Location / Desk</Label>
            <Input
              id="aa-loc"
              placeholder="e.g., Main Office / Remote"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </div>
        </div>

        <div>
          <Label htmlFor="aa-notes">Audit / Handover Notes</Label>
          <Textarea
            id="aa-notes"
            rows={2}
            placeholder={
              action === "verify"
                ? "e.g., Checked laptop serial, battery health & charger in good condition"
                : action === "return"
                  ? "e.g., Returned with charger and box before leaving"
                  : "e.g., Handed over with charger and laptop sleeve"
            }
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting
              ? "Saving..."
              : action === "assign"
                ? currentHolder
                  ? "Save Transfer & Log Audit"
                  : "Assign Asset & Log Audit"
                : action === "return"
                  ? "Confirm Return & Log Audit"
                  : "Save Audit Check"}
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}
