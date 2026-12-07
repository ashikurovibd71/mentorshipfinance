"use client";

import type { SheetData } from "write-excel-file/browser";

export function exportToCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number>>
) {
  const escape = (cell: string | number) => {
    const str = String(cell ?? "");
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const csvLines = [
    headers.map(escape).join(","),
    ...rows.map((row) => row.map(escape).join(",")),
  ];

  const blob = new Blob([csvLines.join("\r\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function exportToExcel(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number>>
) {
  const { default: writeXlsxFile } = await import("write-excel-file/browser");
  const sheetData: SheetData = [
    headers.map((h) => ({
      value: h,
      fontWeight: "bold" as const,
      type: String,
    })),
    ...rows.map((row) =>
      row.map((cell) =>
        typeof cell === "number"
          ? { type: Number, value: cell }
          : { type: String, value: String(cell ?? "") }
      )
    ),
  ];

  await writeXlsxFile(sheetData).toFile(`${filename}.xlsx`);
}
