export interface AssetEmployeeOption {
  id: string;
  employeeCode: string;
  name: string;
  roleType: "teacher" | "staff";
  designation: string;
  status: "active" | "inactive";
}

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
  assignedToEmployeeId: string | null;
  assignedToName: string | null;
  assignedAt: string | null;
  lastAuditedAt: string | null;
  assignedToEmployee?: {
    id: string;
    name: string;
    employeeCode: string;
    roleType: string;
    designation: string;
  } | null;
}

export interface AssetAuditRow {
  id: string;
  assetId: string;
  eventType: "assigned" | "transferred" | "returned" | "verified";
  employeeId: string | null;
  holderName: string | null;
  previousHolderName: string | null;
  auditDate: string;
  condition: "new" | "good" | "fair" | "damaged";
  location: string | null;
  notes: string | null;
  recordedByName: string | null;
  createdAt: string;
  asset?: {
    id: string;
    assetCode: string;
    name: string;
    category: string;
    serialNumber: string | null;
  } | null;
  employee?: {
    id: string;
    name: string;
    employeeCode: string;
    designation: string;
  } | null;
}

export const AUDIT_EVENT_META: Record<
  AssetAuditRow["eventType"],
  {
    label: string;
    variant: "income" | "transfer" | "warning" | "teal";
  }
> = {
  assigned: { label: "Assigned", variant: "income" },
  transferred: { label: "Transferred", variant: "transfer" },
  verified: { label: "Audit Verified", variant: "teal" },
  returned: { label: "Returned", variant: "warning" },
};

export function getAssetHolderDisplay(asset: Pick<AssetRow, "assignedToName" | "assignedToEmployee">): string | null {
  return asset.assignedToEmployee?.name || asset.assignedToName || null;
}
