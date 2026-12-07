import { listAssetAudits, listAssets } from "@/services/asset.service";
import { listEmployees } from "@/services/employee.service";
import { getCompanySettings } from "@/services/settings.service";
import { AssetsManager } from "@/components/assets/assets-manager";
import type {
  AssetAuditRow,
  AssetEmployeeOption,
  AssetRow,
} from "@/components/assets/asset-audit-types";

export const dynamic = "force-dynamic";

export default async function AssetsPage() {
  const [data, auditData, employees, settings] = await Promise.all([
    listAssets(),
    listAssetAudits({ limit: 200 }),
    listEmployees({ status: "all" }),
    getCompanySettings(),
  ]);

  return (
    <AssetsManager
      initialAssets={JSON.parse(JSON.stringify(data.items)) as AssetRow[]}
      initialPurchaseValue={data.totalPurchaseValue}
      initialCurrentValue={data.totalCurrentValue}
      initialAssignedCount={data.assignedCount}
      initialUnassignedCount={data.unassignedCount}
      initialAudits={JSON.parse(JSON.stringify(auditData.audits)) as AssetAuditRow[]}
      employees={JSON.parse(JSON.stringify(employees)) as AssetEmployeeOption[]}
      currencySymbol={settings.currencySymbol || "৳"}
    />
  );
}
