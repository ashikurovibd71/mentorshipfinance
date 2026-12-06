import { randomBytes } from "node:crypto";

export type ReferencePrefix =
  | "INC"
  | "EXP"
  | "TRF"
  | "DEP"
  | "WDR"
  | "PAY"
  | "PUR"
  | "AST"
  | "EMP";

export function generateReferenceNumber(
  prefix: ReferencePrefix,
  dateStr?: string
): string {
  const datePart = (dateStr || new Date().toISOString().slice(0, 10)).replace(
    /-/g,
    ""
  );
  const randomPart = randomBytes(3).toString("hex").toUpperCase();
  return `${prefix}-${datePart}-${randomPart}`;
}
