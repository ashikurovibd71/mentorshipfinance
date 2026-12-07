import { getDataSource } from "@/lib/database/data-source";
import { TABLES } from "@/lib/database/tables";
import type {
  EmployeePayment,
  FinancialAccount,
  Purchase,
  Transaction,
} from "@/entities";
import { addMoney, fromCents, subtractMoney, toCents } from "@/lib/money";
import { getAccountStatement } from "./account.service";

export type ReportType =
  | "daily_income"
  | "daily_expense"
  | "monthly_income"
  | "monthly_expense"
  | "yearly_financial"
  | "monthly_pnl"
  | "account_balances"
  | "bank_statement"
  | "cash_statement"
  | "teacher_payments"
  | "employee_payments"
  | "purchases"
  | "category_expenses";

export interface ReportQuery {
  reportType: ReportType;
  startDate?: string;
  endDate?: string;
  month?: string; // YYYY-MM
  year?: string; // YYYY
  accountId?: string;
  search?: string;
}

export async function generateFinancialReport(query: ReportQuery) {
  const ds = await getDataSource();
  const accounts = await ds.getRepository<FinancialAccount>(TABLES.FinancialAccount).find({
    where: { isActive: true },
    order: { accountType: "ASC", name: "ASC" },
  });

  let openingBalance = "0.00";
  for (const acc of accounts) {
    openingBalance = addMoney(openingBalance, acc.openingBalance);
  }

  // Resolve effective date window
  let startDate = query.startDate;
  let endDate = query.endDate;

  if (!startDate && !endDate && query.month && /^\d{4}-\d{2}$/.test(query.month)) {
    const [y, m] = query.month.split("-").map(Number);
    startDate = `${query.month}-01`;
    endDate = `${query.month}-${String(new Date(y, m, 0).getDate()).padStart(2, "0")}`;
  } else if (!startDate && !endDate && query.year && /^\d{4}$/.test(query.year)) {
    startDate = `${query.year}-01-01`;
    endDate = `${query.year}-12-31`;
  }

  // Overall income & expenses in window (excluding transfers/deposits/withdrawals)
  const summaryQb = ds
    .getRepository<Transaction>(TABLES.Transaction)
    .createQueryBuilder("tx")
    .where("tx.deletedAt IS NULL")
    .andWhere("tx.type IN (:...types)", { types: ["income", "expense"] });
  if (startDate) {
    summaryQb.andWhere("tx.transactionDate >= :startDate", { startDate });
  }
  if (endDate) {
    summaryQb.andWhere("tx.transactionDate <= :endDate", { endDate });
  }
  const summaryTxs = await summaryQb.getMany();

  let totalIncome = "0.00";
  let totalExpenses = "0.00";
  for (const t of summaryTxs) {
    if (t.type === "income") totalIncome = addMoney(totalIncome, t.amount);
    else if (t.type === "expense") totalExpenses = addMoney(totalExpenses, t.amount);
  }

  const netBalance = subtractMoney(
    addMoney(openingBalance, totalIncome),
    totalExpenses
  );
  const netProfitLoss = subtractMoney(totalIncome, totalExpenses);

  const summary = {
    openingBalance,
    totalIncome,
    totalExpenses,
    netProfitLoss,
    netBalance,
    startDate: startDate || null,
    endDate: endDate || null,
  };

  const searchLower = query.search?.trim().toLowerCase() || "";

  // Report-specific datasets
  switch (query.reportType) {
    case "daily_income":
    case "monthly_income":
    case "daily_expense":
    case "monthly_expense": {
      const isIncome =
        query.reportType === "daily_income" ||
        query.reportType === "monthly_income";
      const txQb = ds
        .getRepository<Transaction>(TABLES.Transaction)
        .createQueryBuilder("tx")
        .leftJoinAndSelect("tx.account", "account")
        .leftJoinAndSelect("tx.category", "category")
        .where("tx.deletedAt IS NULL")
        .andWhere("tx.type = :txType", { txType: isIncome ? "income" : "expense" });
      if (startDate) txQb.andWhere("tx.transactionDate >= :startDate", { startDate });
      if (endDate) txQb.andWhere("tx.transactionDate <= :endDate", { endDate });
      if (searchLower) {
        txQb.andWhere(
          "(tx.title ILIKE :q OR tx.referenceNumber ILIKE :q OR tx.partyName ILIKE :q)",
          { q: `%${searchLower}%` }
        );
      }
      const txs = await txQb
        .orderBy("tx.transactionDate", "DESC")
        .addOrderBy("tx.createdAt", "DESC")
        .getMany();

      return {
        reportType: query.reportType,
        summary,
        columns: [
          "Date",
          "Reference",
          "Title",
          "Category",
          "Account",
          "Method",
          "Party",
          "Amount",
        ],
        rows: txs.map((t) => ({
          id: t.id,
          date: t.transactionDate,
          reference: t.referenceNumber,
          title: t.title,
          category: t.category?.name || "Uncategorized",
          account: t.account?.name || "-",
          method: t.paymentMethod,
          party: t.partyName || "-",
          amount: t.amount,
        })),
      };
    }

    case "yearly_financial":
    case "monthly_pnl": {
      const targetYear =
        query.year && /^\d{4}$/.test(query.year)
          ? query.year
          : String(new Date().getFullYear());
      const yStart =
        query.reportType === "yearly_financial"
          ? `${targetYear}-01-01`
          : startDate || `${targetYear}-01-01`;
      const yEnd =
        query.reportType === "yearly_financial"
          ? `${targetYear}-12-31`
          : endDate || `${targetYear}-12-31`;

      const txs = await ds
        .getRepository<Transaction>(TABLES.Transaction)
        .createQueryBuilder("tx")
        .where("tx.deletedAt IS NULL")
        .andWhere("tx.type IN (:...types)", { types: ["income", "expense"] })
        .andWhere("tx.transactionDate >= :yStart AND tx.transactionDate <= :yEnd", {
          yStart,
          yEnd,
        })
        .getMany();

      const byMonth = new Map<
        string,
        { income: string; expense: string; txCount: number }
      >();

      for (const tx of txs) {
        const mKey = tx.transactionDate.slice(0, 7);
        const cur = byMonth.get(mKey) ?? {
          income: "0.00",
          expense: "0.00",
          txCount: 0,
        };
        if (tx.type === "income") cur.income = addMoney(cur.income, tx.amount);
        else cur.expense = addMoney(cur.expense, tx.amount);
        cur.txCount += 1;
        byMonth.set(mKey, cur);
      }

      const sortedMonths = Array.from(byMonth.entries()).sort(([a], [b]) =>
        a.localeCompare(b)
      );

      return {
        reportType: query.reportType,
        summary,
        columns: ["Month", "Transactions", "Credit", "Debit", "Net Profit/Loss"],
        rows: sortedMonths.map(([month, data]) => ({
          id: month,
          month,
          txCount: data.txCount,
          income: data.income,
          expense: data.expense,
          net: subtractMoney(data.income, data.expense),
        })),
      };
    }

    case "account_balances": {
      const filtered = accounts.filter(
        (a) =>
          !searchLower ||
          a.name.toLowerCase().includes(searchLower) ||
          (a.bankName || "").toLowerCase().includes(searchLower)
      );
      return {
        reportType: query.reportType,
        summary,
        columns: ["Account Name", "Type", "Bank / Branch", "Opening Balance", "Current Balance"],
        rows: filtered.map((a) => ({
          id: a.id,
          name: a.name,
          accountType: a.accountType,
          bankDetails: a.bankName ? `${a.bankName}${a.branch ? ` (${a.branch})` : ""}` : "Cash in Hand",
          openingBalance: a.openingBalance,
          currentBalance: a.currentBalance,
        })),
      };
    }

    case "bank_statement":
    case "cash_statement": {
      const wantedType = query.reportType === "bank_statement" ? "bank" : "cash";
      const targetAccount =
        accounts.find((a) => a.id === query.accountId) ||
        accounts.find((a) => a.accountType === wantedType);

      if (!targetAccount) {
        return {
          reportType: query.reportType,
          summary,
          columns: ["Date", "Reference", "Title", "Inflow", "Outflow", "Running Balance"],
          rows: [],
        };
      }

      const stmt = await getAccountStatement(targetAccount.id, {
        startDate,
        endDate,
      });

      const entries = stmt.entries.filter(
        (e) =>
          !searchLower ||
          e.title.toLowerCase().includes(searchLower) ||
          e.referenceNumber.toLowerCase().includes(searchLower)
      );

      return {
        reportType: query.reportType,
        account: stmt.account,
        periodStartBalance: stmt.periodStartBalance,
        closingBalance: stmt.closingBalance,
        summary,
        columns: [
          "Date",
          "Reference",
          "Type",
          "Description",
          "Inflow",
          "Outflow",
          "Balance",
        ],
        rows: entries,
      };
    }

    case "teacher_payments":
    case "employee_payments": {
      const roleType =
        query.reportType === "teacher_payments" ? "teacher" : "staff";
      const epQb = ds
        .getRepository<EmployeePayment>(TABLES.EmployeePayment)
        .createQueryBuilder("ep")
        .leftJoinAndSelect("ep.employee", "employee")
        .leftJoinAndSelect("ep.account", "account")
        .where("ep.deletedAt IS NULL")
        .andWhere("employee.roleType = :roleType", { roleType });

      if (startDate) epQb.andWhere("ep.paymentDate >= :startDate", { startDate });
      if (endDate) epQb.andWhere("ep.paymentDate <= :endDate", { endDate });
      if (query.month && /^\d{4}-\d{2}$/.test(query.month)) {
        epQb.andWhere("ep.paymentMonth = :pm", { pm: query.month });
      }
      if (searchLower) {
        epQb.andWhere(
          "(employee.name ILIKE :q OR ep.voucherNumber ILIKE :q OR ep.purpose ILIKE :q)",
          { q: `%${searchLower}%` }
        );
      }

      const list = await epQb
        .orderBy("ep.paymentDate", "DESC")
        .addOrderBy("ep.createdAt", "DESC")
        .getMany();

      return {
        reportType: query.reportType,
        summary,
        columns: [
          "Payment Date",
          "Voucher No",
          "Name",
          "Designation",
          "Month",
          "Method",
          "Account",
          "Amount",
        ],
        rows: list.map((p) => ({
          id: p.id,
          paymentDate: p.paymentDate,
          voucherNumber: p.voucherNumber,
          employeeName: p.employee?.name || "-",
          designation: p.employee?.designation || "-",
          paymentMonth: p.paymentMonth,
          paymentMethod: p.paymentMethod,
          account: p.account?.name || "-",
          amount: p.amount,
        })),
      };
    }

    case "purchases": {
      const pQb = ds
        .getRepository<Purchase>(TABLES.Purchase)
        .createQueryBuilder("p")
        .leftJoinAndSelect("p.account", "account")
        .leftJoinAndSelect("p.category", "category")
        .where("p.deletedAt IS NULL");

      if (startDate) pQb.andWhere("p.purchaseDate >= :startDate", { startDate });
      if (endDate) pQb.andWhere("p.purchaseDate <= :endDate", { endDate });
      if (searchLower) {
        pQb.andWhere(
          "(p.itemName ILIKE :q OR p.vendorName ILIKE :q OR p.referenceNumber ILIKE :q)",
          { q: `%${searchLower}%` }
        );
      }
      const list = await pQb.orderBy("p.purchaseDate", "DESC").getMany();

      return {
        reportType: query.reportType,
        summary,
        columns: [
          "Date",
          "Ref No",
          "Item Name",
          "Type",
          "Vendor",
          "Qty",
          "Unit Price",
          "Total Amount",
        ],
        rows: list.map((p) => ({
          id: p.id,
          purchaseDate: p.purchaseDate,
          referenceNumber: p.referenceNumber,
          itemName: p.itemName,
          purchaseType: p.purchaseType,
          vendorName: p.vendorName,
          quantity: p.quantity,
          unitPrice: p.unitPrice,
          totalAmount: p.totalAmount,
        })),
      };
    }

    case "category_expenses": {
      const expQb = ds
        .getRepository<Transaction>(TABLES.Transaction)
        .createQueryBuilder("tx")
        .leftJoinAndSelect("tx.category", "category")
        .where("tx.deletedAt IS NULL")
        .andWhere("tx.type = :type", { type: "expense" });

      if (startDate) expQb.andWhere("tx.transactionDate >= :startDate", { startDate });
      if (endDate) expQb.andWhere("tx.transactionDate <= :endDate", { endDate });

      const list = await expQb.getMany();
      const map = new Map<
        string,
        { category: string; count: number; total: string }
      >();

      for (const tx of list) {
        if (Array.isArray(tx.lineItems) && tx.lineItems.length > 0) {
          for (const line of tx.lineItems) {
            const lineLabel = line.particulars || tx.category?.name || "Uncategorized";
            if (searchLower && !lineLabel.toLowerCase().includes(searchLower)) continue;
            const cur = map.get(lineLabel) ?? {
              category: lineLabel,
              count: 0,
              total: "0.00",
            };
            cur.count += 1;
            cur.total = addMoney(cur.total, line.amount);
            map.set(lineLabel, cur);
          }
          continue;
        }
        const catName = tx.category?.name || "Uncategorized";
        if (searchLower && !catName.toLowerCase().includes(searchLower)) continue;
        const cur = map.get(catName) ?? {
          category: catName,
          count: 0,
          total: "0.00",
        };
        cur.count += 1;
        cur.total = addMoney(cur.total, tx.amount);
        map.set(catName, cur);
      }

      const sorted = Array.from(map.values()).sort((a, b) =>
        Number(toCents(b.total) - toCents(a.total))
      );

      return {
        reportType: query.reportType,
        summary,
        columns: ["Category", "Transactions", "Total Amount", "Share (%)"],
        rows: sorted.map((r) => {
          const totalCents = toCents(totalExpenses);
          const pct =
            totalCents > 0n
              ? ((Number(toCents(r.total)) / Number(totalCents)) * 100).toFixed(1)
              : "0.0";
          return {
            id: r.category,
            category: r.category,
            count: r.count,
            total: fromCents(toCents(r.total)),
            share: `${pct}%`,
          };
        }),
      };
    }
  }
}
