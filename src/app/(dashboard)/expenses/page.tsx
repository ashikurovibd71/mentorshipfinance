import { listTransactions } from "@/services/transaction.service";
import { listAccounts } from "@/services/account.service";
import { getCompanySettings, listCategories } from "@/services/settings.service";
import {
  TransactionsManager,
  type TransactionRow,
} from "@/components/transactions/transactions-manager";

export const dynamic = "force-dynamic";

export default async function ExpensesPage() {
  const [txResult, accounts, categories, settings] = await Promise.all([
    listTransactions({ type: "expense" }),
    listAccounts(),
    listCategories("expense"),
    getCompanySettings(),
  ]);

  return (
    <TransactionsManager
      kind="expense"
      initialItems={JSON.parse(JSON.stringify(txResult.items)) as TransactionRow[]}
      accounts={JSON.parse(JSON.stringify(accounts))}
      categories={JSON.parse(JSON.stringify(categories))}
      currencySymbol={settings.currencySymbol || "৳"}
    />
  );
}
