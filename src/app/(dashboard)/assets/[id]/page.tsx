import { notFound } from "next/navigation";
import { getAssetById } from "@/services/asset.service";
import { getCompanySettings } from "@/services/settings.service";
import {
  AssetDetailClient,
  type AssetDetailData,
} from "@/components/assets/asset-detail-client";

export const dynamic = "force-dynamic";

export default async function AssetDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  try {
    const [asset, settings] = await Promise.all([
      getAssetById(id),
      getCompanySettings(),
    ]);
    return (
      <AssetDetailClient
        initialAsset={JSON.parse(JSON.stringify(asset)) as AssetDetailData}
        currencySymbol={settings.currencySymbol || "৳"}
      />
    );
  } catch {
    notFound();
  }
}
