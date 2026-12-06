import { listEmployees } from "@/services/employee.service";
import { listTransactions } from "@/services/transaction.service";
import { listAccounts } from "@/services/account.service";
import { getCompanySettings } from "@/services/settings.service";
import { PaymentsHistoryManager } from "@/components/ledger/payments-history-manager";
import type { EmployeeRow } from "@/components/ledger/ledger-manager";

export const dynamic = "force-dynamic";

export default async function PaymentsPage() {
  const [employees, txResult, accounts, settings] = await Promise.all([
    listEmployees(),
    listTransactions({ type: "all", limit: 250 }),
    listAccounts(),
    getCompanySettings(),
  ]);

  return (
    <PaymentsHistoryManager
      employees={JSON.parse(JSON.stringify(employees)) as EmployeeRow[]}
      initialTransactions={JSON.parse(JSON.stringify(txResult.items))}
      initialTotal={txResult.total}
      accounts={JSON.parse(JSON.stringify(accounts))}
      currencySymbol={settings.currencySymbol || "৳"}
    />
  );
}
