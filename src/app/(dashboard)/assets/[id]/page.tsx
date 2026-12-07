import { notFound } from "next/navigation";
import { getAssetById } from "@/services/asset.service";
import { listEmployees } from "@/services/employee.service";
import { getCompanySettings } from "@/services/settings.service";
import {
  AssetDetailClient,
  type AssetDetailData,
} from "@/components/assets/asset-detail-client";
import type { AssetEmployeeOption } from "@/components/assets/asset-audit-types";

export const dynamic = "force-dynamic";

export default async function AssetDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  try {
    const [asset, employees, settings] = await Promise.all([
      getAssetById(id),
      listEmployees({ status: "all" }),
      getCompanySettings(),
    ]);
    return (
      <AssetDetailClient
        initialAsset={JSON.parse(JSON.stringify(asset)) as AssetDetailData}
        employees={JSON.parse(JSON.stringify(employees)) as AssetEmployeeOption[]}
        currencySymbol={settings.currencySymbol || "৳"}
      />
    );
  } catch {
    notFound();
  }
}
