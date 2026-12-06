import { getDataSource } from "@/lib/database/data-source";
import { TABLES } from "@/lib/database/tables";
import type { FinancialAccount, Transaction } from "@/entities";
import { addMoney, fromCents, subtractMoney, toChartNumber, toCents } from "@/lib/money";

export interface DashboardFilters {
  month?: string; // YYYY-MM
  startDate?: string;
  endDate?: string;
}

export async function getDashboardData(filters: DashboardFilters = {}) {
  const ds = await getDataSource();

  const accounts = await ds.getRepository<FinancialAccount>(TABLES.FinancialAccount).find({
    where: { isActive: true },
    order: { accountType: "ASC", isDefault: "DESC", name: "ASC" },
  });

  let bankBalance = "0.00";
  let cashBalance = "0.00";
  let openingBalance = "0.00";

  for (const acc of accounts) {
    openingBalance = addMoney(openingBalance, acc.openingBalance);
    if (acc.accountType === "bank") {
      bankBalance = addMoney(bankBalance, acc.currentBalance);
    } else {
      cashBalance = addMoney(cashBalance, acc.currentBalance);
    }
  }
  const currentBalance = addMoney(bankBalance, cashBalance);

  // Determine target month (defaults to current month)
  const now = new Date();
  const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const activeMonth =
    filters.month && /^\d{4}-\d{2}$/.test(filters.month)
      ? filters.month
      : defaultMonth;

  const [mYear, mNum] = activeMonth.split("-").map(Number);
  const mStart = `${activeMonth}-01`;
  const mEnd = `${activeMonth}-${String(new Date(mYear, mNum, 0).getDate()).padStart(2, "0")}`;

  // Build filtered query for total income/expenses (uses date range if provided, else all-time)
  const txRepo = ds.getRepository<Transaction>(TABLES.Transaction);
  const filteredQb = txRepo
    .createQueryBuilder("tx")
    .leftJoinAndSelect("tx.category", "category")
    .leftJoinAndSelect("tx.account", "account")
    .leftJoinAndSelect("tx.targetAccount", "targetAccount")
    .where("tx.deletedAt IS NULL");

  if (filters.startDate) {
    filteredQb.andWhere("tx.transactionDate >= :startDate", {
      startDate: filters.startDate,
    });
  }
  if (filters.endDate) {
    filteredQb.andWhere("tx.transactionDate <= :endDate", {
      endDate: filters.endDate,
    });
  }

  const allFilteredTxs = await filteredQb
    .orderBy("tx.transactionDate", "DESC")
    .addOrderBy("tx.createdAt", "DESC")
    .getMany();

  let totalIncome = "0.00";
  let totalExpenses = "0.00";
  const categoryExpenseMap = new Map<
    string,
    { name: string; color: string; amount: string }
  >();

  for (const tx of allFilteredTxs) {
    if (tx.type === "income") {
      totalIncome = addMoney(totalIncome, tx.amount);
    } else if (tx.type === "expense") {
      totalExpenses = addMoney(totalExpenses, tx.amount);

      const catKey = tx.category?.id ?? "uncategorized";
      const catName = tx.category?.name ?? "Uncategorized";
      const catColor = tx.category?.color ?? "#64748b";
      const prev = categoryExpenseMap.get(catKey);
      categoryExpenseMap.set(catKey, {
        name: catName,
        color: catColor,
        amount: prev ? addMoney(prev.amount, tx.amount) : fromCents(toCents(tx.amount)),
      });
    }
  }

  // Monthly income & expenses for activeMonth
  const monthlyTxs = await txRepo
    .createQueryBuilder("tx")
    .where("tx.deletedAt IS NULL")
    .andWhere("tx.transactionDate >= :mStart", { mStart })
    .andWhere("tx.transactionDate <= :mEnd", { mEnd })
    .andWhere("tx.type IN (:...types)", { types: ["income", "expense"] })
    .getMany();

  let monthlyIncome = "0.00";
  let monthlyExpenses = "0.00";
  for (const tx of monthlyTxs) {
    if (tx.type === "income") {
      monthlyIncome = addMoney(monthlyIncome, tx.amount);
    } else if (tx.type === "expense") {
      monthlyExpenses = addMoney(monthlyExpenses, tx.amount);
    }
  }

  // Monthly Income vs Expense chart (12 months ending at activeMonth)
  const monthSlots: Array<{ key: string; label: string; start: string; end: string }> = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(mYear, mNum - 1 - i, 1);
    const y = d.getFullYear();
    const m = d.getMonth() + 1;
    const key = `${y}-${String(m).padStart(2, "0")}`;
    const lastDay = new Date(y, m, 0).getDate();
    const label = d.toLocaleString("en-US", { month: "short", year: "2-digit" });
    monthSlots.push({
      key,
      label,
      start: `${key}-01`,
      end: `${key}-${String(lastDay).padStart(2, "0")}`,
    });
  }

  const chartRangeStart = monthSlots[0].start;
  const chartRangeEnd = monthSlots[monthSlots.length - 1].end;

  const chartTxs = await txRepo
    .createQueryBuilder("tx")
    .select(["tx.type", "tx.amount", "tx.transactionDate"])
    .where("tx.deletedAt IS NULL")
    .andWhere("tx.type IN (:...types)", { types: ["income", "expense"] })
    .andWhere("tx.transactionDate >= :cStart AND tx.transactionDate <= :cEnd", {
      cStart: chartRangeStart,
      cEnd: chartRangeEnd,
    })
    .getMany();

  const chartTotals = new Map<string, { income: string; expense: string }>();
  for (const slot of monthSlots) {
    chartTotals.set(slot.key, { income: "0.00", expense: "0.00" });
  }
  for (const tx of chartTxs) {
    const key = tx.transactionDate.slice(0, 7);
    const bucket = chartTotals.get(key);
    if (!bucket) continue;
    if (tx.type === "income") {
      bucket.income = addMoney(bucket.income, tx.amount);
    } else if (tx.type === "expense") {
      bucket.expense = addMoney(bucket.expense, tx.amount);
    }
  }

  const monthlyChart = monthSlots.map((slot) => {
    const bucket = chartTotals.get(slot.key) ?? { income: "0.00", expense: "0.00" };
    return {
      month: slot.key,
      label: slot.label,
      income: toChartNumber(bucket.income),
      expense: toChartNumber(bucket.expense),
      incomeRaw: bucket.income,
      expenseRaw: bucket.expense,
    };
  });

  const expenseCategoryBreakdown = Array.from(categoryExpenseMap.values())
    .sort((a, b) => Number(toCents(b.amount) - toCents(a.amount)))
    .map((item) => ({
      name: item.name,
      color: item.color,
      value: toChartNumber(item.amount),
      amountRaw: item.amount,
    }));

  return {
    activeMonth,
    metrics: {
      totalIncome,
      totalExpenses,
      netOperating: subtractMoney(totalIncome, totalExpenses),
      currentBalance,
      bankBalance,
      cashBalance,
      openingBalance,
      monthlyIncome,
      monthlyExpenses,
      monthlyNet: subtractMoney(monthlyIncome, monthlyExpenses),
    },
    accounts,
    recentTransactions: allFilteredTxs.slice(0, 8),
    monthlyChart,
    expenseCategoryBreakdown,
  };
}
