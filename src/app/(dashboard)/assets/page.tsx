import { listAssets } from "@/services/asset.service";
import { getCompanySettings } from "@/services/settings.service";
import { AssetsManager, type AssetRow } from "@/components/assets/assets-manager";

export const dynamic = "force-dynamic";

export default async function AssetsPage() {
  const [data, settings] = await Promise.all([
    listAssets(),
    getCompanySettings(),
  ]);

  return (
    <AssetsManager
      initialAssets={JSON.parse(JSON.stringify(data.items)) as AssetRow[]}
      initialPurchaseValue={data.totalPurchaseValue}
      initialCurrentValue={data.totalCurrentValue}
      currencySymbol={settings.currencySymbol || "৳"}
    />
  );
}
