import { listPurchases } from "@/services/purchase.service";
import { listAccounts } from "@/services/account.service";
import { getCompanySettings, listCategories } from "@/services/settings.service";
import {
  PurchasesManager,
  type PurchaseRow,
} from "@/components/purchases/purchases-manager";

export const dynamic = "force-dynamic";

export default async function PurchasesPage() {
  const [purchases, accounts, categories, settings] = await Promise.all([
    listPurchases(),
    listAccounts(),
    listCategories("purchase"),
    getCompanySettings(),
  ]);

  return (
    <PurchasesManager
      initialItems={JSON.parse(JSON.stringify(purchases)) as PurchaseRow[]}
      accounts={JSON.parse(JSON.stringify(accounts))}
      categories={JSON.parse(JSON.stringify(categories))}
      currencySymbol={settings.currencySymbol || "৳"}
    />
  );
}
