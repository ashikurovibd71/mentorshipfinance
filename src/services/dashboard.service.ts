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

  // Build 12-month window slots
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

  const txRepo = ds.getRepository<Transaction>(TABLES.Transaction);
  const accRepo = ds.getRepository<FinancialAccount>(TABLES.FinancialAccount);

  // 1. Totals by type (using date filters if supplied)
  const totalsQb = txRepo
    .createQueryBuilder("tx")
    .select("tx.type", "type")
    .addSelect("COALESCE(SUM(tx.amount), 0)", "total")
    .where("tx.deletedAt IS NULL")
    .andWhere("tx.type IN (:...types)", { types: ["income", "expense"] });
  if (filters.startDate) {
    totalsQb.andWhere("tx.transactionDate >= :startDate", { startDate: filters.startDate });
  }
  if (filters.endDate) {
    totalsQb.andWhere("tx.transactionDate <= :endDate", { endDate: filters.endDate });
  }
  totalsQb.groupBy("tx.type");

  // 2. Active month totals
  const monthlyTotalsQb = txRepo
    .createQueryBuilder("tx")
    .select("tx.type", "type")
    .addSelect("COALESCE(SUM(tx.amount), 0)", "total")
    .where("tx.deletedAt IS NULL")
    .andWhere("tx.transactionDate >= :mStart", { mStart })
    .andWhere("tx.transactionDate <= :mEnd", { mEnd })
    .andWhere("tx.type IN (:...types)", { types: ["income", "expense"] })
    .groupBy("tx.type");

  // 3. 12-month chart SQL aggregation
  const chartSqlQb = txRepo
    .createQueryBuilder("tx")
    .select("SUBSTRING(CAST(tx.transactionDate AS text), 1, 7)", "ym")
    .addSelect("tx.type", "type")
    .addSelect("COALESCE(SUM(tx.amount), 0)", "total")
    .where("tx.deletedAt IS NULL")
    .andWhere("tx.type IN (:...types)", { types: ["income", "expense"] })
    .andWhere("tx.transactionDate >= :cStart AND tx.transactionDate <= :cEnd", {
      cStart: chartRangeStart,
      cEnd: chartRangeEnd,
    })
    .groupBy("SUBSTRING(CAST(tx.transactionDate AS text), 1, 7)")
    .addGroupBy("tx.type");

  // 4. Category expense breakdown (only required fields)
  const catExpenseQb = txRepo
    .createQueryBuilder("tx")
    .leftJoin("tx.category", "category")
    .select([
      "tx.amount",
      "tx.lineItems",
      "category.id",
      "category.name",
      "category.color",
    ])
    .where("tx.deletedAt IS NULL")
    .andWhere("tx.type = :expType", { expType: "expense" });
  if (filters.startDate) {
    catExpenseQb.andWhere("tx.transactionDate >= :startDate", { startDate: filters.startDate });
  }
  if (filters.endDate) {
    catExpenseQb.andWhere("tx.transactionDate <= :endDate", { endDate: filters.endDate });
  }

  // 5. Recent 8 transactions only
  const recentQb = txRepo
    .createQueryBuilder("tx")
    .leftJoinAndSelect("tx.category", "category")
    .leftJoinAndSelect("tx.account", "account")
    .leftJoinAndSelect("tx.targetAccount", "targetAccount")
    .where("tx.deletedAt IS NULL")
    .orderBy("tx.transactionDate", "DESC")
    .addOrderBy("tx.createdAt", "DESC")
    .take(8);
  if (filters.startDate) {
    recentQb.andWhere("tx.transactionDate >= :startDate", { startDate: filters.startDate });
  }
  if (filters.endDate) {
    recentQb.andWhere("tx.transactionDate <= :endDate", { endDate: filters.endDate });
  }

  // Execute all 6 queries in a single parallel batch
  const [
    accounts,
    totalsRaw,
    monthlyRaw,
    chartRaw,
    expenseRows,
    recentTransactions,
  ] = await Promise.all([
    accRepo.find({
      where: { isActive: true },
      order: { accountType: "ASC", isDefault: "DESC", name: "ASC" },
    }),
    totalsQb.getRawMany<{ type: string; total: string }>(),
    monthlyTotalsQb.getRawMany<{ type: string; total: string }>(),
    chartSqlQb.getRawMany<{ ym: string; type: string; total: string }>(),
    catExpenseQb.getMany(),
    recentQb.getMany(),
  ]);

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

  let totalIncome = "0.00";
  let totalExpenses = "0.00";
  for (const row of totalsRaw) {
    if (row.type === "income") totalIncome = fromCents(toCents(row.total || "0"));
    if (row.type === "expense") totalExpenses = fromCents(toCents(row.total || "0"));
  }

  let monthlyIncome = "0.00";
  let monthlyExpenses = "0.00";
  for (const row of monthlyRaw) {
    if (row.type === "income") monthlyIncome = fromCents(toCents(row.total || "0"));
    if (row.type === "expense") monthlyExpenses = fromCents(toCents(row.total || "0"));
  }

  const chartTotals = new Map<string, { income: string; expense: string }>();
  for (const slot of monthSlots) {
    chartTotals.set(slot.key, { income: "0.00", expense: "0.00" });
  }
  for (const row of chartRaw) {
    const bucket = chartTotals.get(row.ym);
    if (!bucket) continue;
    if (row.type === "income") {
      bucket.income = addMoney(bucket.income, row.total || "0");
    } else if (row.type === "expense") {
      bucket.expense = addMoney(bucket.expense, row.total || "0");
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

  const categoryExpenseMap = new Map<
    string,
    { name: string; color: string; amount: string }
  >();
  for (const tx of expenseRows) {
    if (Array.isArray(tx.lineItems) && tx.lineItems.length > 0) {
      for (const item of tx.lineItems) {
        const key = item.categoryId || item.particulars || "uncategorized";
        const name = item.particulars || tx.category?.name || "Uncategorized";
        const color = tx.category?.color ?? "#950d4d";
        const prev = categoryExpenseMap.get(key);
        categoryExpenseMap.set(key, {
          name,
          color,
          amount: prev ? addMoney(prev.amount, item.amount) : fromCents(toCents(item.amount)),
        });
      }
      continue;
    }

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
    recentTransactions,
    monthlyChart,
    expenseCategoryBreakdown,
  };
}
