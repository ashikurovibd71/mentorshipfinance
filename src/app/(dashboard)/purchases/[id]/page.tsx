import { notFound } from "next/navigation";
import { getPurchaseById } from "@/services/purchase.service";
import { listAccounts } from "@/services/account.service";
import { getCompanySettings, listCategories } from "@/services/settings.service";
import {
  PurchaseDetailClient,
  type PurchaseDetailData,
} from "@/components/purchases/purchase-detail-client";

export const dynamic = "force-dynamic";

export default async function PurchaseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  try {
    const [purchase, accounts, categories, settings] = await Promise.all([
      getPurchaseById(id),
      listAccounts(),
      listCategories("purchase"),
      getCompanySettings(),
    ]);
    return (
      <PurchaseDetailClient
        initialPurchase={JSON.parse(JSON.stringify(purchase)) as PurchaseDetailData}
        accounts={JSON.parse(JSON.stringify(accounts))}
        categories={JSON.parse(JSON.stringify(categories))}
        currencySymbol={settings.currencySymbol || "৳"}
      />
    );
  } catch {
    notFound();
  }
}
