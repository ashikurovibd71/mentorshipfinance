import { listEmployees } from "@/services/employee.service";
import { listAccounts } from "@/services/account.service";
import { getCompanySettings } from "@/services/settings.service";
import {
  LedgerManager,
  type EmployeeRow,
} from "@/components/ledger/ledger-manager";

export const dynamic = "force-dynamic";

export default async function LedgerPage() {
  const [employees, accounts, settings] = await Promise.all([
    listEmployees(),
    listAccounts(),
    getCompanySettings(),
  ]);

  return (
    <LedgerManager
      initialEmployees={JSON.parse(JSON.stringify(employees)) as EmployeeRow[]}
      accounts={JSON.parse(JSON.stringify(accounts))}
      currencySymbol={settings.currencySymbol || "৳"}
    />
  );
}
