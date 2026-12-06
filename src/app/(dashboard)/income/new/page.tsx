import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { listAccounts } from "@/services/account.service";
import { listCategories } from "@/services/settings.service";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { TransactionForm } from "@/components/transactions/transaction-form";

export const dynamic = "force-dynamic";

export default async function NewIncomePage() {
  const [accounts, categories] = await Promise.all([
    listAccounts(),
    listCategories("income"),
  ]);

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div>
        <Link
          href="/income"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Credit History
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
          Record New Credit
        </h1>
        <p className="text-sm text-slate-500">
          Add course revenue, mentorship fees, or other incoming credits.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Credit Details</CardTitle>
          <CardDescription>
            The selected Bank or Cash account balance will increase automatically.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <TransactionForm
            kind="income"
            accounts={JSON.parse(JSON.stringify(accounts))}
            categories={JSON.parse(JSON.stringify(categories))}
            redirectPath="/income"
          />
        </CardContent>
      </Card>
    </div>
  );
}
