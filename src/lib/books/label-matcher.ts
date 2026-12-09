export interface BarcodeMatchResult<T extends { labelCode: string }> {
  book: T;
  matchedLabel: string;
  scannedBarcode: string;
  serialCode: string | null;
}

const DELIMITERS = ["-", "_", "/", ":", ".", " "] as const;

export function normalizeCode(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").toUpperCase();
}

/**
 * Normalizes Bangladeshi mobile numbers to 11-digit `01XXXXXXXXX` format.
 * Returns null if the number does not look like a valid 11-digit BD mobile.
 */
export function normalizeBdPhone(raw: string): string | null {
  const digits = raw.replace(/[^\d]/g, "");
  let local = digits;
  if (local.startsWith("880") && local.length === 13) {
    local = local.slice(2);
  } else if (local.startsWith("00880") && local.length === 15) {
    local = local.slice(4);
  }
  if (/^01[3-9]\d{8}$/.test(local)) {
    return local;
  }
  return null;
}

/**
 * Matches a scanned POS barcode against registered books.
 * Supports:
 * 1. Exact label match (e.g. `PHY-01` -> `PHY-01`, serialCode: null)
 * 2. Delimiter prefix + serial (e.g. `PHY-01-0042` or `PHY-01/0042` -> label `PHY-01`, serialCode: `0042`)
 * 3. Direct prefix + serial without delimiter (e.g. `PHY010042` -> label `PHY01`, serialCode: `0042`)
 * When multiple prefixes match, the longest `labelCode` wins.
 */
export function matchBookBarcode<T extends { labelCode: string }>(
  rawBarcode: string,
  books: ReadonlyArray<T>
): BarcodeMatchResult<T> | null {
  const scanned = normalizeCode(rawBarcode);
  if (!scanned) return null;

  const sorted = [...books]
    .filter((b) => Boolean(b.labelCode?.trim()))
    .sort((a, b) => b.labelCode.trim().length - a.labelCode.trim().length);

  // 1. Exact match
  for (const book of sorted) {
    const label = normalizeCode(book.labelCode);
    if (scanned === label) {
      return {
        book,
        matchedLabel: label,
        scannedBarcode: scanned,
        serialCode: null,
      };
    }
  }

  // 2. Delimiter-separated prefix + serial
  for (const book of sorted) {
    const label = normalizeCode(book.labelCode);
    for (const sep of DELIMITERS) {
      const prefix = `${label}${sep}`;
      if (scanned.startsWith(prefix)) {
        const serial = scanned.slice(prefix.length).trim();
        if (serial.length > 0) {
          return {
            book,
            matchedLabel: label,
            scannedBarcode: scanned,
            serialCode: serial,
          };
        }
      }
    }
  }

  // 3. Direct prefix + serial (no delimiter)
  for (const book of sorted) {
    const label = normalizeCode(book.labelCode);
    if (scanned.startsWith(label) && scanned.length > label.length) {
      const serial = scanned.slice(label.length).trim();
      if (serial.length > 0) {
        return {
          book,
          matchedLabel: label,
          scannedBarcode: scanned,
          serialCode: serial,
        };
      }
    }
  }

  return null;
}
