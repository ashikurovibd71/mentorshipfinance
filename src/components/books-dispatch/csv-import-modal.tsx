"use client";

import * as React from "react";
import { Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label, Textarea } from "@/components/ui/form-controls";
import { ModalDialog } from "@/components/ui/modal-dialog";

interface ParsedCsvStudent {
  studentCode: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  bookLabel: string;
  codAmount: string;
  district: string;
  thana: string;
}

function parseCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseBulkStudentsText(raw: string): ParsedCsvStudent[] {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const delimiter = lines[0].includes("\t") ? "\t" : ",";
  const firstCols = parseCsvLine(lines[0], delimiter).map((c) =>
    c.toLowerCase().replace(/[^a-z0-9]/g, "")
  );
  const hasHeader =
    firstCols.includes("name") ||
    firstCols.includes("phone") ||
    firstCols.includes("booklabel");

  const startIdx = hasHeader ? 1 : 0;
  const rows: ParsedCsvStudent[] = [];

  for (let i = startIdx; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i], delimiter);
    if (hasHeader) {
      const getCol = (names: string[]) => {
        const idx = firstCols.findIndex((h) => names.includes(h));
        return idx >= 0 ? cols[idx] || "" : "";
      };
      rows.push({
        name: getCol(["name", "studentname", "fullname"]),
        phone: getCol(["phone", "mobile", "recipientphone"]),
        email: getCol(["email", "studentemail", "mail"]),
        address: getCol(["address", "deliveryaddress", "recipientaddress"]),
        bookLabel: getCol(["booklabel", "label", "bookcode", "sku"]),
        codAmount: getCol(["codamount", "cod", "amount"]) || "0.00",
        studentCode: getCol(["studentcode", "code", "id"]),
        district: getCol(["district", "city"]),
        thana: getCol(["thana", "upazila", "area"]),
      });
    } else {
      // Positional: name, phone, address, book_label, [cod_amount], [student_code], [district], [thana], [email]
      rows.push({
        name: cols[0] || "",
        phone: cols[1] || "",
        address: cols[2] || "",
        bookLabel: cols[3] || "",
        codAmount: cols[4] || "0.00",
        studentCode: cols[5] || "",
        district: cols[6] || "",
        thana: cols[7] || "",
        email: cols[8] || "",
      });
    }
  }
  return rows;
}

export function StudentCsvImportModal({
  open,
  onClose,
  onImported,
}: {
  open: boolean;
  onClose: () => void;
  onImported: () => Promise<void>;
}) {
  const [rawText, setRawText] = React.useState("");
  const [importing, setImporting] = React.useState(false);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setRawText(text);
  }

  async function handleImport(e: React.FormEvent) {
    e.preventDefault();
    const parsed = parseBulkStudentsText(rawText);
    if (parsed.length === 0) {
      toast.error("Paste CSV/TSV rows or upload a CSV file first.");
      return;
    }
    setImporting(true);
    try {
      const res = await fetch("/api/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ students: parsed }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to import students");
        return;
      }
      toast.success(`Imported ${json.importedCount} students successfully`);
      setRawText("");
      await onImported();
      onClose();
    } finally {
      setImporting(false);
    }
  }

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Bulk Import Students (CSV / Excel Paste)"
      description="Columns: name, phone, email, address, book_label, cod_amount, student_code, district, thana"
      maxWidthClass="w-[min(95vw,680px)]"
    >
      <form onSubmit={handleImport} className="space-y-4">
        <div>
          <Label htmlFor="student-csv-file">Upload CSV File (Optional)</Label>
          <input
            id="student-csv-file"
            type="file"
            accept=".csv,.tsv,.txt"
            onChange={handleFileChange}
            className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border file:border-slate-300 file:bg-slate-50 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-slate-700 hover:file:bg-slate-100"
          />
        </div>
        <div>
          <Label htmlFor="student-csv-paste" required>
            Paste Rows (CSV or Excel Tab-separated)
          </Label>
          <Textarea
            id="student-csv-paste"
            rows={8}
            required
            placeholder={`name,phone,address,book_label,cod_amount\nRahim Uddin,01711223344,"House 12, Mirpur 10, Dhaka",HSC-PHY-01,0\nKarim Hasan,01812345678,"Station Road, Cumilla",HSC-PHY-01,250`}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            className="font-mono text-xs"
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={importing}>
            <Upload className="h-4 w-4" aria-hidden="true" />
            {importing ? "Importing..." : "Import Students"}
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}
