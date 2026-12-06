export type MoneyInput = string | number | bigint;

const MONEY_PATTERN = /^(-)?(\d+)(?:\.(\d+))?$/;

/**
 * Converts a decimal monetary input (string, number, or bigint cents)
 * into exact integer minor units (100 minor units = 1 major unit) without
 * floating-point precision loss.
 */
export function toCents(input: MoneyInput): bigint {
  if (typeof input === "bigint") {
    return input;
  }

  const raw =
    typeof input === "number"
      ? Number.isFinite(input)
        ? input.toFixed(2)
        : (() => {
            throw new Error("Invalid non-finite monetary value");
          })()
      : String(input).replace(/,/g, "").trim();

  if (!raw) {
    throw new Error("Monetary value cannot be empty");
  }

  const match = MONEY_PATTERN.exec(raw);
  if (!match) {
    throw new Error(`Invalid monetary format: "${input}"`);
  }

  const negative = Boolean(match[1]);
  const whole = BigInt(match[2]);
  const fracRaw = match[3] ?? "";

  // Round half-up at the 3rd decimal digit if more than 2 decimals are provided
  const padded = fracRaw.padEnd(3, "0");
  const twoDigits = BigInt(padded.slice(0, 2));
  const thirdDigit = Number(padded[2]);
  let cents = whole * 100n + twoDigits;
  if (thirdDigit >= 5) {
    cents += 1n;
  }

  return negative ? -cents : cents;
}

/**
 * Converts integer minor units (cents/paisa) into a canonical 2-decimal string
 * suitable for PostgreSQL NUMERIC(14, 2) columns.
 */
export function fromCents(cents: bigint): string {
  const negative = cents < 0n;
  const abs = negative ? -cents : cents;
  const whole = abs / 100n;
  const frac = (abs % 100n).toString().padStart(2, "0");
  return `${negative ? "-" : ""}${whole.toString()}.${frac}`;
}

export function addMoney(a: MoneyInput, b: MoneyInput): string {
  return fromCents(toCents(a) + toCents(b));
}

export function subtractMoney(a: MoneyInput, b: MoneyInput): string {
  return fromCents(toCents(a) - toCents(b));
}

export function sumMoney(values: MoneyInput[]): string {
  let total = 0n;
  for (const val of values) {
    total += toCents(val);
  }
  return fromCents(total);
}

/**
 * Multiplies unitPrice (2-decimal) by quantity (up to 2-decimal) using exact
 * BigInt arithmetic with round-half-up to 2 decimal places.
 */
export function multiplyMoney(unitPrice: MoneyInput, quantity: MoneyInput): string {
  const priceCents = toCents(unitPrice);
  const qtyScaled = toCents(quantity); // quantity * 100
  const productScaled = priceCents * qtyScaled; // scaled by 10,000

  const negative = productScaled < 0n;
  const abs = negative ? -productScaled : productScaled;
  const quotient = abs / 100n;
  const remainder = abs % 100n;
  const rounded = remainder >= 50n ? quotient + 1n : quotient;

  return fromCents(negative ? -rounded : rounded);
}

export function compareMoney(a: MoneyInput, b: MoneyInput): -1 | 0 | 1 {
  const ca = toCents(a);
  const cb = toCents(b);
  if (ca < cb) return -1;
  if (ca > cb) return 1;
  return 0;
}

export function formatCurrency(
  value: MoneyInput,
  symbol = "৳"
): string {
  const cents = toCents(value);
  const negative = cents < 0n;
  const abs = negative ? -cents : cents;
  const wholeStr = (abs / 100n).toString();
  const fracStr = (abs % 100n).toString().padStart(2, "0");

  // Standard comma grouping every 3 digits
  const grouped = wholeStr.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${negative ? "-" : ""}${symbol}${grouped}.${fracStr}`;
}

export function toChartNumber(value: MoneyInput): number {
  const normalized = fromCents(toCents(value));
  return Number(normalized);
}
