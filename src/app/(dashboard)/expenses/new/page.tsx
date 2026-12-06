import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { listAccounts } from "@/services/account.service";
import { listCategories } from "@/services/settings.service";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { TransactionForm } from "@/components/transactions/transaction-form";

export const dynamic = "force-dynamic";

export default async function NewExpensePage() {
  const [accounts, categories] = await Promise.all([
    listAccounts(),
    listCategories("expense"),
  ]);

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div>
        <Link
          href="/expenses"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Debit History
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
          Record New Debit
        </h1>
        <p className="text-sm text-slate-500">
          Log operational debits, vendor bills, and generate a payment voucher.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Debit Details</CardTitle>
          <CardDescription>
            The selected Bank or Cash account balance will be deducted automatically.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <TransactionForm
            kind="expense"
            accounts={JSON.parse(JSON.stringify(accounts))}
            categories={JSON.parse(JSON.stringify(categories))}
            redirectPath="/expenses"
          />
        </CardContent>
      </Card>
    </div>
  );
}
