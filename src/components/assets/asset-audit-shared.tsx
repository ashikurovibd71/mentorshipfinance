"use client";

import * as React from "react";
import { ArrowRight } from "lucide-react";
import { Input, Label, Select } from "@/components/ui/form-controls";
import type {
  AssetAuditRow,
  AssetEmployeeOption,
} from "./asset-audit-types";

export function AssetCustodyChange({
  log,
}: {
  log: Pick<
    AssetAuditRow,
    "eventType" | "previousHolderName" | "holderName"
  >;
}) {
  if (log.eventType === "transferred") {
    return (
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <span className="text-slate-500">
          {log.previousHolderName || "Office Stock"}
        </span>
        <ArrowRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
        <span className="font-semibold text-slate-900">
          {log.holderName || "Office Stock"}
        </span>
      </div>
    );
  }

  if (log.eventType === "returned") {
    return (
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <span className="text-slate-500">
          {log.previousHolderName || "User"}
        </span>
        <ArrowRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
        <span className="font-medium text-slate-700">Office Stock</span>
      </div>
    );
  }

  return (
    <span className="font-medium text-slate-900">
      {log.holderName || "Office Stock"}
    </span>
  );
}

export function AssetAssigneeFields({
  idPrefix,
  step,
  employees,
  assigneeMode,
  customHolderName,
  assignedAt,
  onAssigneeModeChange,
  onCustomHolderNameChange,
  onAssignedAtChange,
}: {
  idPrefix: string;
  step?: number;
  employees: AssetEmployeeOption[];
  assigneeMode: string;
  customHolderName: string;
  assignedAt: string;
  onAssigneeModeChange: (value: string) => void;
  onCustomHolderNameChange: (value: string) => void;
  onAssignedAtChange: (value: string) => void;
}) {
  return (
    <>
      <div className={assigneeMode ? "" : "sm:col-span-2"}>
        <Label htmlFor={`${idPrefix}-holder`} step={step}>
          Used By / Assigned To
        </Label>
        <Select
          id={`${idPrefix}-holder`}
          value={assigneeMode}
          onChange={(e) => onAssigneeModeChange(e.target.value)}
        >
          <option value="">Office Stock (Unassigned)</option>
          {employees.length > 0 ? (
            <optgroup label="Registered Teachers & Staff">
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name} ({emp.employeeCode} · {emp.designation})
                </option>
              ))}
            </optgroup>
          ) : null}
          <option value="__custom__">Other / Custom Person</option>
        </Select>
      </div>

      {assigneeMode ? (
        <div>
          <Label htmlFor={`${idPrefix}-assigned-at`}>Assigned Date</Label>
          <Input
            id={`${idPrefix}-assigned-at`}
            type="date"
            value={assignedAt}
            onChange={(e) => onAssignedAtChange(e.target.value)}
          />
        </div>
      ) : null}

      {assigneeMode === "__custom__" ? (
        <div className="sm:col-span-2">
          <Label htmlFor={`${idPrefix}-custom-holder`} required>
            Custom User Name
          </Label>
          <Input
            id={`${idPrefix}-custom-holder`}
            required
            placeholder="Enter person or desk name..."
            value={customHolderName}
            onChange={(e) => onCustomHolderNameChange(e.target.value)}
          />
        </div>
      ) : null}
    </>
  );
}
