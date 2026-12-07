"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { FileUp, Plus, Trash2 } from "lucide-react";
import {
  amountToWords,
  formatCurrency,
  fromCents,
  toCents,
} from "@/lib/money";
import { PAYMENT_METHOD_OPTIONS, todayIsoDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/form-controls";
import type { TransactionLineItem } from "@/entities/Transaction";

export interface AccountOption {
  id: string;
  name: string;
  accountType: "bank" | "cash";
  currentBalance: string;
}

export interface CategoryOption {
  id: string;
  code?: string | null;
  name: string;
  type: string;
}

export interface EditableTransaction {
  id: string;
  type: "income" | "expense";
  title: string;
  description: string | null;
  amount: string;
  transactionDate: string;
  paymentMethod: "cash" | "bank_transfer" | "cheque" | "mobile_banking" | "card" | "other";
  accountId: string;
  categoryId: string | null;
  partyName: string | null;
  referenceNumber: string;
  notes: string | null;
  lineItems?: TransactionLineItem[] | null;
}

interface DraftLine {
  id: string;
  categoryId: string;
  categoryCode: string;
  particulars: string;
  amount: string;
}

function buildInitialLines(
  initialData: EditableTransaction | null | undefined,
  categories: CategoryOption[]
): DraftLine[] {
  if (initialData?.lineItems && initialData.lineItems.length > 0) {
    return initialData.lineItems.map((item, idx) => ({
      id: `line-${idx}-${item.categoryId || "custom"}`,
      categoryId: item.categoryId || "",
      categoryCode: item.categoryCode || "",
      particulars: item.particulars || "",
      amount: item.amount || "",
    }));
  }

  if (initialData) {
    const matched = categories.find((c) => c.id === initialData.categoryId);
    return [
      {
        id: "line-0",
        categoryId: initialData.categoryId || "",
        categoryCode: matched?.code || "",
        particulars: initialData.title || matched?.name || "",
        amount: initialData.amount || "",
      },
    ];
  }

  const firstCat = categories[0];
  return [
    {
      id: "line-0",
      categoryId: firstCat?.id || "",
      categoryCode: firstCat?.code || "",
      particulars: firstCat?.name || "",
      amount: "",
    },
  ];
}

export function TransactionForm({
  kind,
  accounts,
  categories,
  initialData,
  onSuccess,
  redirectPath,
}: {
  kind: "income" | "expense";
  accounts: AccountOption[];
  categories: CategoryOption[];
  initialData?: EditableTransaction | null;
  onSuccess?: () => void;
  redirectPath?: string;
}) {
  const router = useRouter();
  const isEdit = Boolean(initialData?.id);
  const isIncome = kind === "income";

  const [partyName, setPartyName] = React.useState(initialData?.partyName || "");
  const [referenceNumber, setReferenceNumber] = React.useState(
    initialData?.referenceNumber || ""
  );
  const [transactionDate, setTransactionDate] = React.useState(
    initialData?.transactionDate || todayIsoDate()
  );
  const [paymentMethod, setPaymentMethod] = React.useState<
    EditableTransaction["paymentMethod"]
  >(initialData?.paymentMethod || "cash");
  const [accountId, setAccountId] = React.useState(
    initialData?.accountId || accounts[0]?.id || ""
  );
  const [title, setTitle] = React.useState(initialData?.title || "");
  const [description, setDescription] = React.useState(
    initialData?.description || ""
  );
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [lines, setLines] = React.useState<DraftLine[]>(() =>
    buildInitialLines(initialData, categories)
  );
  const [submitting, setSubmitting] = React.useState(false);

  const liveTotal = React.useMemo(() => {
    let totalCents = 0n;
    for (const line of lines) {
      const cleaned = line.amount.replace(/,/g, "").trim();
      if (!cleaned) continue;
      try {
        const c = toCents(cleaned);
        if (c > 0n) totalCents += c;
      } catch {
        // Ignore partial typing
      }
    }
    return fromCents(totalCents);
  }, [lines]);

  const liveWords = React.useMemo(() => amountToWords(liveTotal), [liveTotal]);

  function handleAddLine() {
    const usedIds = new Set(lines.map((l) => l.categoryId));
    const nextCat =
      categories.find((c) => !usedIds.has(c.id)) || categories[0];

    setLines((prev) => [
      ...prev,
      {
        id: `line-${Date.now()}-${prev.length}`,
        categoryId: nextCat?.id || "",
        categoryCode: nextCat?.code || "",
        particulars: nextCat?.name || "",
        amount: "",
      },
    ]);
  }

  function handleRemoveLine(lineId: string) {
    if (lines.length <= 1) return;
    setLines((prev) => prev.filter((l) => l.id !== lineId));
  }

  function handleCategorySelect(lineId: string, categoryId: string) {
    const cat = categories.find((c) => c.id === categoryId);
    setLines((prev) =>
      prev.map((line) => {
        if (line.id !== lineId) return line;
        const wasPreviousCategoryName =
          !line.particulars.trim() ||
          categories.some((c) => c.name === line.particulars.trim());
        return {
          ...line,
          categoryId,
          categoryCode: cat?.code || "",
          particulars: wasPreviousCategoryName
            ? cat?.name || ""
            : line.particulars,
        };
      })
    );
  }

  function updateLineField(
    lineId: string,
    field: "categoryCode" | "particulars" | "amount",
    value: string
  ) {
    setLines((prev) =>
      prev.map((line) => (line.id === lineId ? { ...line, [field]: value } : line))
    );
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!accountId) {
      toast.error("Please select an account");
      return;
    }

    const validLineItems: TransactionLineItem[] = [];
    for (let i = 0; i < lines.length; i += 1) {
      const row = lines[i];
      if (!row.particulars.trim()) {
        toast.error(`Row ${i + 1}: Particulars / Category description is required`);
        return;
      }
      try {
        const cents = toCents(row.amount);
        if (cents <= 0n) {
          toast.error(`Row ${i + 1}: Amount must be greater than zero`);
          return;
        }
        validLineItems.push({
          categoryId: row.categoryId || null,
          categoryCode: row.categoryCode.trim(),
          particulars: row.particulars.trim(),
          amount: fromCents(cents),
        });
      } catch {
        toast.error(`Row ${i + 1}: Enter a valid numeric amount`);
        return;
      }
    }

    setSubmitting(true);
    try {
      const cleanPayload = {
        type: kind,
        title: title.trim(),
        description: description.trim() || null,
        amount: liveTotal,
        transactionDate,
        paymentMethod,
        accountId,
        categoryId: validLineItems[0]?.categoryId || null,
        partyName: partyName.trim() || null,
        referenceNumber: referenceNumber.trim() || null,
        notes: null,
        lineItems: validLineItems,
      };

      const formData = new FormData();
      formData.append("payload", JSON.stringify(cleanPayload));
      if (selectedFile) {
        formData.append("file", selectedFile);
      }

      const url = isEdit
        ? `/api/transactions/${initialData!.id}`
        : "/api/transactions";
      const method = isEdit ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        body: formData,
      });

      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to save voucher");
        return;
      }

      toast.success(
        isEdit
          ? `${isIncome ? "Credit" : "Debit"} voucher updated`
          : `${isIncome ? "Credit" : "Debit"} voucher recorded`
      );

      if (onSuccess) {
        onSuccess();
      } else if (redirectPath) {
        router.push(redirectPath);
      }
      router.refresh();
    } catch {
      toast.error("Network error while saving voucher");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      {/* Voucher Header Fields */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <Label htmlFor="tx-party" step={1}>
            {isIncome ? "Name (From / Payer)" : "Name (To / Receiver)"}
          </Label>
          <Input
            id="tx-party"
            placeholder={isIncome ? "e.g., Batch 12 / Ovi" : "e.g., Ovi"}
            value={partyName}
            onChange={(e) => setPartyName(e.target.value)}
          />
        </div>

        <div>
          <Label htmlFor="tx-ref" step={2}>Voucher No (V.No)</Label>
          <Input
            id="tx-ref"
            placeholder="e.g., 001 (or auto-generated)"
            value={referenceNumber}
            onChange={(e) => setReferenceNumber(e.target.value)}
          />
        </div>

        <div>
          <Label htmlFor="tx-date" step={3} required>
            Date
          </Label>
          <Input
            id="tx-date"
            type="date"
            required
            value={transactionDate}
            onChange={(e) => setTransactionDate(e.target.value)}
          />
        </div>

        <div>
          <Label htmlFor="tx-account" step={4} required>
            {isIncome ? "Deposit Account (Dr)" : "Paid From Account (Cr)"}
          </Label>
          <Select
            id="tx-account"
            required
            value={accountId}
            onChange={(e) => setAccountId(e.target.value)}
          >
            <option value="">Select account</option>
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.name} ({acc.accountType.toUpperCase()})
              </option>
            ))}
          </Select>
        </div>

        <div>
          <Label htmlFor="tx-method" step={5} required>
            Payment Method
          </Label>
          <Select
            id="tx-method"
            value={paymentMethod}
            onChange={(e) =>
              setPaymentMethod(
                e.target.value as EditableTransaction["paymentMethod"]
              )
            }
          >
            {PAYMENT_METHOD_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <Label htmlFor="tx-title" step={6}>Voucher Title (Optional)</Label>
          <Input
            id="tx-title"
            placeholder="Auto-filled from particulars if blank"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>
      </div>

      {/* Multi-Category Voucher Line Items */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/50 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3">
          <div>
            <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              <span className="inline-flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-brand-700 px-1 font-mono text-[10px] font-bold text-white">
                7
              </span>
              {isIncome ? "C.V (Credit) Particulars & Codes" : "D.V (Debit) Particulars & Codes"}
            </p>
            <p className="text-xs text-slate-500">
              Add one or multiple categories using the + button to calculate total automatically
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleAddLine}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Category
          </Button>
        </div>

        <div className="table-wrapper">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-100/80 text-xs font-semibold uppercase tracking-wider text-slate-600">
              <tr>
                <th scope="col" className="px-3 py-2.5 w-28">
                  Code
                </th>
                <th scope="col" className="px-3 py-2.5 min-w-[180px]">
                  Category
                </th>
                <th scope="col" className="px-3 py-2.5 min-w-[200px]">
                  Particulars
                </th>
                <th scope="col" className="px-3 py-2.5 w-36 text-right">
                  {isIncome ? "Cr Amount" : "Dr Amount"}
                </th>
                <th scope="col" className="px-3 py-2.5 w-14 text-center">
                  <span className="visually-hidden">Remove</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {lines.map((line, index) => (
                <tr key={line.id}>
                  <td className="px-3 py-2">
                    <Input
                      aria-label={`Row ${index + 1} code`}
                      placeholder="3001"
                      value={line.categoryCode}
                      onChange={(e) =>
                        updateLineField(line.id, "categoryCode", e.target.value)
                      }
                      className="h-9 font-mono text-xs"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <Select
                      aria-label={`Row ${index + 1} category`}
                      value={line.categoryId}
                      onChange={(e) =>
                        handleCategorySelect(line.id, e.target.value)
                      }
                      className="h-9 text-xs"
                    >
                      <option value="">Custom / Uncategorized</option>
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.code ? `${cat.code} - ` : ""}
                          {cat.name}
                        </option>
                      ))}
                    </Select>
                  </td>
                  <td className="px-3 py-2">
                    <Input
                      aria-label={`Row ${index + 1} particulars`}
                      placeholder="e.g., Teacher Payment"
                      value={line.particulars}
                      onChange={(e) =>
                        updateLineField(line.id, "particulars", e.target.value)
                      }
                      className="h-9 text-xs"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <Input
                      aria-label={`Row ${index + 1} amount`}
                      inputMode="decimal"
                      placeholder="0.00"
                      value={line.amount}
                      onChange={(e) =>
                        updateLineField(line.id, "amount", e.target.value)
                      }
                      className="h-9 text-right font-semibold tabular-nums"
                    />
                  </td>
                  <td className="px-3 py-2 text-center">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={lines.length <= 1}
                      aria-label={`Remove row ${index + 1}`}
                      onClick={() => handleRemoveLine(line.id)}
                    >
                      <Trash2
                        className="h-4 w-4 text-rose-600"
                        aria-hidden="true"
                      />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t-2 border-slate-200 bg-brand-50/50">
              <tr>
                <td colSpan={3} className="px-3 py-2.5 text-right text-xs font-bold uppercase tracking-wider text-slate-700">
                  In Total ({lines.length} {lines.length === 1 ? "Item" : "Items"})
                </td>
                <td
                  className={`px-3 py-2.5 text-right text-base font-bold tabular-nums ${
                    isIncome ? "text-emerald-700" : "text-rose-700"
                  }`}
                >
                  {formatCurrency(liveTotal)}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>

        <div className="border-t border-slate-200 bg-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-slate-600">
            <strong className="text-slate-800">In Word:</strong>{" "}
            <span className="italic">{liveWords}</span>
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleAddLine}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Another Category
          </Button>
        </div>
      </div>

      {/* Attachment & Description */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="tx-file" step={8}>
            Supporting Document (Image → ImgBB / PDF, max 5MB)
          </Label>
          <label
            htmlFor="tx-file"
            className="flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 text-xs text-slate-600 hover:bg-slate-100"
          >
            <FileUp
              className="h-4 w-4 text-slate-400 shrink-0"
              aria-hidden="true"
            />
            <span className="truncate">
              {selectedFile
                ? selectedFile.name
                : "Choose invoice or receipt..."}
            </span>
          </label>
          <input
            id="tx-file"
            type="file"
            accept=".pdf,image/png,image/jpeg,image/webp"
            className="visually-hidden"
            onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
          />
        </div>

        <div>
          <Label htmlFor="tx-desc" step={9}>Description / Notes</Label>
          <Textarea
            id="tx-desc"
            rows={2}
            placeholder="Optional notes, batch info, or remarks..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
      </div>

      <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
        {redirectPath ? (
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push(redirectPath)}
          >
            Cancel
          </Button>
        ) : null}
        <Button
          type="submit"
          variant={isIncome ? "success" : "destructive"}
          disabled={submitting}
        >
          {submitting
            ? "Saving..."
            : isEdit
              ? "Save Changes"
              : isIncome
                ? "Save Credit Voucher"
                : "Save Debit Voucher"}
        </Button>
      </div>
    </form>
  );
}
