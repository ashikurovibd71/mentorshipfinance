import { notFound } from "next/navigation";
import { getTransactionById } from "@/services/transaction.service";
import { listAccounts } from "@/services/account.service";
import { getCompanySettings, listCategories } from "@/services/settings.service";
import {
  TransactionDetailClient,
  type TransactionDetailData,
} from "@/components/transactions/transaction-detail-client";

export const dynamic = "force-dynamic";

export default async function ExpenseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  try {
    const [tx, accounts, categories, settings] = await Promise.all([
      getTransactionById(id),
      listAccounts(),
      listCategories("expense"),
      getCompanySettings(),
    ]);
    if (tx.deletedAt || tx.type !== "expense") {
      notFound();
    }
    return (
      <TransactionDetailClient
        kind="expense"
        initialTx={JSON.parse(JSON.stringify(tx)) as TransactionDetailData}
        accounts={JSON.parse(JSON.stringify(accounts))}
        categories={JSON.parse(JSON.stringify(categories))}
        currencySymbol={settings.currencySymbol || "৳"}
      />
    );
  } catch {
    notFound();
  }
}
