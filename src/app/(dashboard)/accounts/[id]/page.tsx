import { notFound } from "next/navigation";
import { getAccountStatement } from "@/services/account.service";
import { getCompanySettings } from "@/services/settings.service";
import { AccountDetailClient } from "@/components/accounts/account-detail-client";

export const dynamic = "force-dynamic";

export default async function AccountDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  try {
    const [stmt, settings] = await Promise.all([
      getAccountStatement(id),
      getCompanySettings(),
    ]);
    return (
      <AccountDetailClient
        initialAccount={JSON.parse(JSON.stringify(stmt.account))}
        initialPeriodStartBalance={stmt.periodStartBalance}
        initialClosingBalance={stmt.closingBalance}
        initialEntries={JSON.parse(JSON.stringify(stmt.entries))}
        currencySymbol={settings.currencySymbol || "৳"}
      />
    );
  } catch {
    notFound();
  }
}
