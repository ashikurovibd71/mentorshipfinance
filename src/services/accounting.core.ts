import type { EntityManager } from "typeorm";
import { TABLES } from "@/lib/database/tables";
import type { CompanySetting, FinancialAccount, TransactionType } from "@/entities";
import { toCents, fromCents, addMoney, subtractMoney, compareMoney } from "@/lib/money";
import { InsufficientBalanceError, NotFoundError, BadRequestError } from "./errors";

export interface BalanceDelta {
  accountId: string;
  deltaCents: bigint;
}

export interface TransactionEffectInput {
  type: TransactionType;
  amount: string;
  accountId: string;
  targetAccountId?: string | null;
}

/**
 * Pure accounting rule:
 * - income & deposit increase source account
 * - expense & withdrawal decrease source account
 * - transfer decreases source account and increases target account by the exact same amount
 */
export function computeTransactionDeltas(
  tx: TransactionEffectInput,
  reverse = false
): BalanceDelta[] {
  const amountCents = toCents(tx.amount);
  if (amountCents <= 0n) {
    throw new BadRequestError("Transaction amount must be greater than zero");
  }
  const sign = reverse ? -1n : 1n;
  const deltas: BalanceDelta[] = [];

  switch (tx.type) {
    case "income":
    case "deposit":
      deltas.push({ accountId: tx.accountId, deltaCents: amountCents * sign });
      break;
    case "expense":
    case "withdrawal":
      deltas.push({ accountId: tx.accountId, deltaCents: -amountCents * sign });
      break;
    case "transfer":
      if (!tx.targetAccountId) {
        throw new BadRequestError("Transfer requires a target account");
      }
      if (tx.targetAccountId === tx.accountId) {
        throw new BadRequestError("Source and target accounts must differ");
      }
      deltas.push({ accountId: tx.accountId, deltaCents: -amountCents * sign });
      deltas.push({ accountId: tx.targetAccountId, deltaCents: amountCents * sign });
      break;
    default:
      throw new BadRequestError(`Unsupported transaction type: ${tx.type}`);
  }

  return deltas;
}

/**
 * Merges multiple deltas affecting the same account ID and sorts deterministically
 * so pessimistic row locks are always acquired in ascending UUID order (deadlock-free).
 */
export function consolidateDeltas(deltas: BalanceDelta[]): BalanceDelta[] {
  const map = new Map<string, bigint>();
  for (const d of deltas) {
    map.set(d.accountId, (map.get(d.accountId) ?? 0n) + d.deltaCents);
  }
  return Array.from(map.entries())
    .filter(([, delta]) => delta !== 0n)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([accountId, deltaCents]) => ({ accountId, deltaCents }));
}

export async function shouldPreventNegativeBalance(
  manager: EntityManager
): Promise<boolean> {
  const settings = await manager.getRepository<CompanySetting>(TABLES.CompanySetting).findOne({ where: {} });
  return settings ? settings.preventNegativeBalance : true;
}

/**
 * Atomically locks affected FinancialAccount rows, applies consolidated deltas,
 * enforces negative-balance protection when enabled, and persists updated balances.
 */
export async function applyBalanceDeltas(
  manager: EntityManager,
  rawDeltas: BalanceDelta[],
  options?: { enforceNonNegative?: boolean }
): Promise<void> {
  const deltas = consolidateDeltas(rawDeltas);
  if (deltas.length === 0) return;

  const preventNegative =
    options?.enforceNonNegative ?? (await shouldPreventNegativeBalance(manager));

  const accountRepo = manager.getRepository<FinancialAccount>(TABLES.FinancialAccount);

  for (const { accountId, deltaCents } of deltas) {
    const account = await accountRepo
      .createQueryBuilder("acc")
      .setLock("pessimistic_write")
      .where("acc.id = :id", { id: accountId })
      .getOne();

    if (!account) {
      throw new NotFoundError("Selected financial account was not found");
    }
    if (!account.isActive) {
      throw new BadRequestError(`Account "${account.name}" is inactive`);
    }

    const currentCents = toCents(account.currentBalance);
    const nextCents = currentCents + deltaCents;
    const nextBalance = fromCents(nextCents);

    if (preventNegative && deltaCents < 0n && nextCents < 0n) {
      const requiredAmount = fromCents(-deltaCents);
      throw new InsufficientBalanceError(
        account.name,
        account.currentBalance,
        requiredAmount
      );
    }

    account.currentBalance = nextBalance;
    await accountRepo.save(account);
  }
}

/**
 * Pure summary calculator used for reports and verification tests.
 * IMPORTANT ACCOUNTING RULE: Internal transfers, deposits, and withdrawals
 * are NEVER counted as operational income or expenses.
 */
export function computeFinancialSummary(params: {
  accounts: Array<{ openingBalance: string; accountType: "bank" | "cash"; currentBalance: string }>;
  transactions: Array<{ type: TransactionType; amount: string; deletedAt?: Date | null }>;
}) {
  let totalOpening = "0.00";
  let bankBalance = "0.00";
  let cashBalance = "0.00";

  for (const acc of params.accounts) {
    totalOpening = addMoney(totalOpening, acc.openingBalance);
    if (acc.accountType === "bank") {
      bankBalance = addMoney(bankBalance, acc.currentBalance);
    } else {
      cashBalance = addMoney(cashBalance, acc.currentBalance);
    }
  }

  let totalIncome = "0.00";
  let totalExpenses = "0.00";
  let totalDeposits = "0.00";
  let totalWithdrawals = "0.00";

  for (const tx of params.transactions) {
    if (tx.deletedAt) continue;
    if (tx.type === "income") {
      totalIncome = addMoney(totalIncome, tx.amount);
    } else if (tx.type === "expense") {
      totalExpenses = addMoney(totalExpenses, tx.amount);
    } else if (tx.type === "deposit") {
      totalDeposits = addMoney(totalDeposits, tx.amount);
    } else if (tx.type === "withdrawal") {
      totalWithdrawals = addMoney(totalWithdrawals, tx.amount);
    }
    // transfer intentionally excluded from income & expenses
  }

  const netOperatingProfit = subtractMoney(totalIncome, totalExpenses);
  const netBalanceFromLedger = subtractMoney(
    addMoney(addMoney(totalOpening, totalIncome), totalDeposits),
    addMoney(totalExpenses, totalWithdrawals)
  );
  const totalAccountBalance = addMoney(bankBalance, cashBalance);

  return {
    totalOpening,
    totalIncome,
    totalExpenses,
    netOperatingProfit,
    netBalance: subtractMoney(addMoney(totalOpening, totalIncome), totalExpenses),
    netBalanceFromLedger,
    bankBalance,
    cashBalance,
    totalAccountBalance,
    balancesReconcile: compareMoney(netBalanceFromLedger, totalAccountBalance) === 0,
  };
}
