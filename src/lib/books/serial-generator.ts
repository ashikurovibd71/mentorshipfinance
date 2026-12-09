/**
 * Computes the next sequential 4-digit serial string (e.g. "0001", "0002")
 * based on existing scanned serials and the book's received count.
 */
export function computeNextSerialCode(
  existingSerials: ReadonlyArray<string | null | undefined>,
  totalReceived: number
): string {
  let maxNumeric = Math.max(0, totalReceived);
  for (const s of existingSerials) {
    if (!s) continue;
    const trimmed = s.trim();
    if (/^\d+$/.test(trimmed)) {
      const n = Number.parseInt(trimmed, 10);
      if (Number.isFinite(n) && n > maxNumeric) {
        maxNumeric = n;
      }
    }
  }
  const existingSet = new Set(
    existingSerials
      .filter((s): s is string => Boolean(s))
      .map((s) => s.trim().toUpperCase())
  );

  let next = maxNumeric + 1;
  while (existingSet.has(String(next).padStart(4, "0"))) {
    next += 1;
  }
  return String(next).padStart(4, "0");
}

/**
 * Generates sequential serial label strings like ["PHY-01-0001", "PHY-01-0002", ...].
 */
export function generateSerialBatch(params: {
  labelCode: string;
  startNumber: number;
  count: number;
}): Array<{ serial: string; fullBarcode: string }> {
  const cleanLabel = params.labelCode.trim().toUpperCase();
  const start = Math.max(1, Math.floor(params.startNumber));
  const count = Math.min(200, Math.max(1, Math.floor(params.count)));
  const items: Array<{ serial: string; fullBarcode: string }> = [];
  for (let i = 0; i < count; i++) {
    const serial = String(start + i).padStart(4, "0");
    items.push({
      serial,
      fullBarcode: `${cleanLabel}-${serial}`,
    });
  }
  return items;
}

// Standard Code 128B module widths (indices 0..106)
const CODE128_PATTERNS: ReadonlyArray<string> = [
  "212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312",
  "132212", "221213", "221312", "231212", "112232", "122132", "122231", "113222",
  "123122", "123221", "223211", "221132", "221231", "213212", "223112", "312131",
  "311222", "321122", "321221", "312212", "322112", "322211", "212123", "212321",
  "232121", "111323", "131123", "131321", "112313", "132113", "132311", "211313",
  "231113", "231311", "112133", "112331", "132131", "113123", "113321", "133121",
  "313121", "211331", "231131", "213113", "213311", "213131", "311123", "311321",
  "331121", "312113", "312311", "332111", "314111", "221411", "431111", "111224",
  "111422", "121124", "121421", "141122", "141221", "112214", "112412", "122114",
  "122411", "142112", "142211", "241211", "221114", "413111", "241112", "134111",
  "111242", "121142", "121241", "114212", "124112", "124211", "411212", "421112",
  "421211", "212141", "214121", "412121", "111143", "111341", "131141", "114113",
  "114311", "411113", "411311", "113141", "114131", "311141", "411131", "211412",
  "211214", "211232", "2331112",
];

/**
 * Encodes an ASCII string (codes 32..126) into Code 128B SVG bar rectangles
 * so POS barcode scanners can scan generated labels directly.
 */
export function encodeCode128B(text: string): {
  totalWidth: number;
  bars: Array<{ x: number; width: number }>;
} {
  const clean = text.replace(/[^\x20-\x7E]/g, "");
  const codes: number[] = [104]; // Start Code B
  let checksum = 104;

  for (let i = 0; i < clean.length; i++) {
    const val = clean.charCodeAt(i) - 32;
    codes.push(val);
    checksum += val * (i + 1);
  }
  codes.push(checksum % 103);
  codes.push(106); // Stop

  const bars: Array<{ x: number; width: number }> = [];
  let cursor = 0;
  for (const code of codes) {
    const pattern = CODE128_PATTERNS[code];
    if (!pattern) continue;
    for (let j = 0; j < pattern.length; j++) {
      const w = Number(pattern[j]);
      if (j % 2 === 0) {
        bars.push({ x: cursor, width: w });
      }
      cursor += w;
    }
  }
  return { totalWidth: cursor, bars };
}
