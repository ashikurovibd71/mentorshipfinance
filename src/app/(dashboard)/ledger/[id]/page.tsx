import { notFound } from "next/navigation";
import { getEmployeeLedger } from "@/services/employee.service";
import { listAccounts } from "@/services/account.service";
import { getCompanySettings } from "@/services/settings.service";
import { EmployeeLedgerDetailClient } from "@/components/ledger/employee-ledger-detail";

export const dynamic = "force-dynamic";

export default async function EmployeeLedgerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  try {
    const [ledger, accounts, settings] = await Promise.all([
      getEmployeeLedger(id),
      listAccounts(),
      getCompanySettings(),
    ]);
    return (
      <EmployeeLedgerDetailClient
        initialEmployee={JSON.parse(JSON.stringify(ledger.employee))}
        initialPayments={JSON.parse(JSON.stringify(ledger.payments))}
        initialTotalPaid={ledger.totalPaid}
        accounts={JSON.parse(JSON.stringify(accounts))}
        currencySymbol={settings.currencySymbol || "৳"}
      />
    );
  } catch {
    notFound();
  }
}
