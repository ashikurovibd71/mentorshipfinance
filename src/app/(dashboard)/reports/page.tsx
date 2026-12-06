import { generateFinancialReport } from "@/services/report.service";
import { listAccounts } from "@/services/account.service";
import { getCompanySettings } from "@/services/settings.service";
import { ReportsManager } from "@/components/reports/reports-manager";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const year = String(new Date().getFullYear());
  const [initialReport, accounts, settings] = await Promise.all([
    generateFinancialReport({ reportType: "monthly_pnl", year }),
    listAccounts(),
    getCompanySettings(),
  ]);

  return (
    <ReportsManager
      initialReport={JSON.parse(JSON.stringify(initialReport))}
      accounts={JSON.parse(JSON.stringify(accounts))}
      currencySymbol={settings.currencySymbol || "৳"}
    />
  );
}
