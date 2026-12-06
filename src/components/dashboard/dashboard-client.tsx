"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Banknote,
  Calendar,
  Landmark,
  Plus,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/money";
import { currentYearMonth, formatDateDisplay, formatMonthDisplay } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/form-controls";
import { Badge } from "@/components/ui/badge";
import { EmptyState, PageSkeleton } from "@/components/ui/empty-state";

interface DashboardResponse {
  activeMonth: string;
  metrics: {
    totalIncome: string;
    totalExpenses: string;
    netOperating: string;
    currentBalance: string;
    bankBalance: string;
    cashBalance: string;
    openingBalance: string;
    monthlyIncome: string;
    monthlyExpenses: string;
    monthlyNet: string;
  };
  accounts: Array<{
    id: string;
    name: string;
    accountType: "bank" | "cash";
    currentBalance: string;
  }>;
  recentTransactions: Array<{
    id: string;
    referenceNumber: string;
    type: string;
    title: string;
    amount: string;
    transactionDate: string;
    paymentMethod: string;
    account?: { name: string } | null;
    targetAccount?: { name: string } | null;
    category?: { name: string } | null;
  }>;
  monthlyChart: Array<{
    month: string;
    label: string;
    income: number;
    expense: number;
    incomeRaw: string;
    expenseRaw: string;
  }>;
  expenseCategoryBreakdown: Array<{
    name: string;
    color: string;
    value: number;
    amountRaw: string;
  }>;
}

export function DashboardClient({
  initialData,
  currencySymbol = "৳",
  dbError,
}: {
  initialData: DashboardResponse | null;
  currencySymbol?: string;
  dbError?: string | null;
}) {
  const [data, setData] = React.useState<DashboardResponse | null>(initialData);
  const [loading, setLoading] = React.useState(false);
  const [month, setMonth] = React.useState(
    initialData?.activeMonth || currentYearMonth()
  );
  const [startDate, setStartDate] = React.useState("");
  const [endDate, setEndDate] = React.useState("");

  async function applyFilters(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (month) params.set("month", month);
      if (startDate) params.set("startDate", startDate);
      if (endDate) params.set("endDate", endDate);
      const res = await fetch(`/api/dashboard?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to load dashboard");
        return;
      }
      setData(json);
    } catch {
      toast.error("Failed to refresh dashboard metrics");
    } finally {
      setLoading(false);
    }
  }

  function resetFilters() {
    const cur = currentYearMonth();
    setMonth(cur);
    setStartDate("");
    setEndDate("");
    setTimeout(() => {
      void (async () => {
        setLoading(true);
        try {
          const res = await fetch(`/api/dashboard?month=${cur}`);
          if (res.ok) setData(await res.json());
        } finally {
          setLoading(false);
        }
      })();
    }, 0);
  }

  if (dbError) {
    return (
      <Card className="border-amber-300 bg-amber-50/70">
        <CardContent className="p-6 space-y-3">
          <h1 className="text-lg font-semibold text-amber-950">
            Database Connection Required
          </h1>
          <p className="text-sm text-amber-900">{dbError}</p>
          <div className="rounded-lg bg-white border border-amber-200 p-4 text-xs font-mono text-slate-700 space-y-1">
            <p>1. Copy .env.example to .env and set your Neon DATABASE_URL</p>
            <p>2. Run: npm run db:setup</p>
            <p>3. Refresh this page</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!data && loading) {
    return <PageSkeleton />;
  }

  if (!data) {
    return (
      <EmptyState
        title="No dashboard data available"
        description="Connect your Neon database and record your first transaction to view metrics."
      />
    );
  }

  const m = data.metrics;

  return (
    <div className="space-y-6">
      {/* Header & Filter Bar */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Financial Overview
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Real-time company cashflow, bank &amp; cash balances, and monthly performance
          </p>
        </div>

        <form
          onSubmit={applyFilters}
          className="flex flex-wrap items-end gap-2.5 rounded-xl border border-slate-200 bg-white p-3 shadow-xs"
        >
          <div>
            <Label htmlFor="dash-month" className="text-xs mb-1">
              Focus Month
            </Label>
            <Input
              id="dash-month"
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="h-9 w-40 text-xs"
            />
          </div>
          <div>
            <Label htmlFor="dash-start" className="text-xs mb-1">
              From Date
            </Label>
            <Input
              id="dash-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="h-9 w-36 text-xs"
            />
          </div>
          <div>
            <Label htmlFor="dash-end" className="text-xs mb-1">
              To Date
            </Label>
            <Input
              id="dash-end"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="h-9 w-36 text-xs"
            />
          </div>
          <Button type="submit" size="sm" disabled={loading}>
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            {loading ? "Loading..." : "Apply"}
          </Button>
          {(startDate || endDate || month !== currentYearMonth()) && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={resetFilters}
            >
              Reset
            </Button>
          )}
        </form>
      </div>

      {/* Primary KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="border-slate-200">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Current Balance
              </p>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                <Wallet className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
              {formatCurrency(m.currentBalance, currencySymbol)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Combined Bank + Cash balances
            </p>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Total Credit
              </p>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                <TrendingUp className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-2 text-2xl font-bold text-emerald-700 tabular-nums">
              {formatCurrency(m.totalIncome, currencySymbol)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {startDate || endDate ? "Selected date range" : "All recorded credits"}
            </p>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Total Debit
              </p>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-700">
                <TrendingDown className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-2 text-2xl font-bold text-rose-700 tabular-nums">
              {formatCurrency(m.totalExpenses, currencySymbol)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {startDate || endDate ? "Selected date range" : "All operational debits"}
            </p>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Bank vs Cash
              </p>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                <Landmark className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <div className="mt-2 space-y-1">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-600 flex items-center gap-1.5">
                  <Landmark className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                  Bank
                </span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {formatCurrency(m.bankBalance, currencySymbol)}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-600 flex items-center gap-1.5">
                  <Banknote className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                  Cash
                </span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {formatCurrency(m.cashBalance, currencySymbol)}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Monthly Summary Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card className="border-emerald-200/70 bg-emerald-50/30">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-emerald-800">
                Monthly Credit ({formatMonthDisplay(data.activeMonth)})
              </p>
              <p className="mt-1 text-xl font-bold text-emerald-700 tabular-nums">
                {formatCurrency(m.monthlyIncome, currencySymbol)}
              </p>
            </div>
            <ArrowDownLeft className="h-7 w-7 text-emerald-500" aria-hidden="true" />
          </CardContent>
        </Card>

        <Card className="border-rose-200/70 bg-rose-50/30">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-rose-800">
                Monthly Debit ({formatMonthDisplay(data.activeMonth)})
              </p>
              <p className="mt-1 text-xl font-bold text-rose-700 tabular-nums">
                {formatCurrency(m.monthlyExpenses, currencySymbol)}
              </p>
            </div>
            <ArrowUpRight className="h-7 w-7 text-rose-500" aria-hidden="true" />
          </CardContent>
        </Card>

        <Card className="border-slate-200 bg-white">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-600">
                Monthly Net Surplus / Deficit
              </p>
              <p
                className={`mt-1 text-xl font-bold tabular-nums ${
                  Number(m.monthlyNet) >= 0 ? "text-brand-700" : "text-rose-700"
                }`}
              >
                {formatCurrency(m.monthlyNet, currencySymbol)}
              </p>
            </div>
            <Badge variant={Number(m.monthlyNet) >= 0 ? "income" : "expense"}>
              {Number(m.monthlyNet) >= 0 ? "Surplus" : "Deficit"}
            </Badge>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Monthly Credit vs Debit</CardTitle>
            <CardDescription>
              12-month operating cashflow (internal transfers excluded)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.monthlyChart} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#64748b" }} />
                  <YAxis tick={{ fontSize: 12, fill: "#64748b" }} />
                  <Tooltip
                    formatter={(value) => formatCurrency(Number(value ?? 0), currencySymbol)}
                    contentStyle={{
                      borderRadius: "8px",
                      border: "1px solid #e2e8f0",
                      fontSize: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Bar
                    dataKey="income"
                    name="Credit"
                    fill="#059669"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="expense"
                    name="Debit"
                    fill="#e11d48"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Debit Category Breakdown</CardTitle>
            <CardDescription>
              Share of operational debits by category
            </CardDescription>
          </CardHeader>
          <CardContent>
            {data.expenseCategoryBreakdown.length === 0 ? (
              <EmptyState
                title="No debits yet"
                description="Debits recorded in the selected period will appear here."
              />
            ) : (
              <div className="space-y-4">
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={data.expenseCategoryBreakdown}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={45}
                        outerRadius={78}
                        paddingAngle={2}
                      >
                        {data.expenseCategoryBreakdown.map((entry, idx) => (
                          <Cell key={idx} fill={entry.color || "#950d4d"} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value) =>
                          formatCurrency(Number(value ?? 0), currencySymbol)
                        }
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <ul className="space-y-2 text-xs">
                  {data.expenseCategoryBreakdown.slice(0, 6).map((cat) => (
                    <li
                      key={cat.name}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: cat.color }}
                          aria-hidden="true"
                        />
                        <span className="truncate text-slate-700">{cat.name}</span>
                      </span>
                      <span className="font-semibold text-slate-900 tabular-nums shrink-0">
                        {formatCurrency(cat.amountRaw, currencySymbol)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Transactions */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle>Recent Transactions</CardTitle>
            <CardDescription>
              Latest recorded credits, debits, and internal transfers
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/income">
              <Button variant="outline" size="sm">
                View Credit
              </Button>
            </Link>
            <Link href="/expenses">
              <Button variant="outline" size="sm">
                View Debit
              </Button>
            </Link>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {data.recentTransactions.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="No transactions recorded yet"
                description="Start by adding a credit entry or recording a debit."
                action={
                  <div className="flex gap-2">
                    <Link href="/income/new">
                      <Button size="sm" variant="success">
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        Add Credit
                      </Button>
                    </Link>
                    <Link href="/expenses/new">
                      <Button size="sm" variant="destructive">
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        Add Debit
                      </Button>
                    </Link>
                  </div>
                }
              />
            </div>
          ) : (
            <div
              className="table-wrapper"
              tabIndex={0}
              role="region"
              aria-label="Recent financial transactions"
            >
              <table className="w-full text-sm text-left border-collapse">
                <caption className="visually-hidden">
                  Recent financial transactions
                </caption>
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th scope="col" className="px-5 py-3 font-medium">Date</th>
                    <th scope="col" className="px-5 py-3 font-medium">Reference</th>
                    <th scope="col" className="px-5 py-3 font-medium">Title</th>
                    <th scope="col" className="px-5 py-3 font-medium">Type</th>
                    <th scope="col" className="px-5 py-3 font-medium">Account</th>
                    <th scope="col" className="px-5 py-3 font-medium text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.recentTransactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 whitespace-nowrap text-slate-600">
                        {formatDateDisplay(tx.transactionDate)}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap font-mono text-xs text-slate-500">
                        {tx.referenceNumber}
                      </td>
                      <td className="px-5 py-3.5 font-medium text-slate-900">
                        {tx.type === "income" || tx.type === "expense" ? (
                          <Link
                            href={`/${tx.type === "income" ? "income" : "expenses"}/${tx.id}`}
                            className="text-brand-800 hover:underline"
                          >
                            {tx.title}
                          </Link>
                        ) : (
                          <span>{tx.title}</span>
                        )}
                        {tx.category?.name ? (
                          <span className="block text-xs font-normal text-slate-500">
                            {tx.category.name}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        {tx.type === "income" ? (
                          <Badge variant="income">Credit</Badge>
                        ) : tx.type === "expense" ? (
                          <Badge variant="expense">Debit</Badge>
                        ) : tx.type === "transfer" ? (
                          <Badge variant="transfer">
                            <ArrowLeftRight className="h-3 w-3 mr-1" aria-hidden="true" />
                            Transfer
                          </Badge>
                        ) : (
                          <Badge variant="default" className="capitalize">
                            {tx.type}
                          </Badge>
                        )}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap text-slate-600">
                        {tx.type === "transfer" && tx.targetAccount
                          ? `${tx.account?.name || ""} → ${tx.targetAccount.name}`
                          : tx.account?.name || "-"}
                      </td>
                      <td
                        className={`px-5 py-3.5 whitespace-nowrap text-right font-semibold tabular-nums ${
                          tx.type === "income" || tx.type === "deposit"
                            ? "text-emerald-700"
                            : tx.type === "expense" || tx.type === "withdrawal"
                            ? "text-rose-700"
                            : "text-blue-700"
                        }`}
                      >
                        {tx.type === "income" || tx.type === "deposit"
                          ? "+"
                          : tx.type === "expense" || tx.type === "withdrawal"
                          ? "-"
                          : ""}
                        {formatCurrency(tx.amount, currencySymbol)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
