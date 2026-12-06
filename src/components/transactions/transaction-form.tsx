"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { FileUp } from "lucide-react";
import { transactionSchema } from "@/lib/validations/schemas";
import { PAYMENT_METHOD_OPTIONS, todayIsoDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/form-controls";

type FormValues = z.input<typeof transactionSchema>;

export interface AccountOption {
  id: string;
  name: string;
  accountType: "bank" | "cash";
  currentBalance: string;
}

export interface CategoryOption {
  id: string;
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
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const isEdit = Boolean(initialData?.id);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(transactionSchema),
    mode: "onBlur",
    defaultValues: initialData
      ? {
          type: initialData.type,
          title: initialData.title,
          description: initialData.description || "",
          amount: initialData.amount,
          transactionDate: initialData.transactionDate,
          paymentMethod: initialData.paymentMethod,
          accountId: initialData.accountId,
          categoryId: initialData.categoryId || "",
          partyName: initialData.partyName || "",
          referenceNumber: initialData.referenceNumber,
          notes: initialData.notes || "",
        }
      : {
          type: kind,
          title: "",
          description: "",
          amount: "",
          transactionDate: todayIsoDate(),
          paymentMethod: "cash",
          accountId: accounts[0]?.id || "",
          categoryId: categories[0]?.id || "",
          partyName: "",
          referenceNumber: "",
          notes: "",
        },
  });

  async function onSubmit(values: FormValues) {
    try {
      const cleanPayload = {
        ...values,
        type: kind,
        categoryId: values.categoryId || null,
        referenceNumber: values.referenceNumber || null,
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
        toast.error(json.error || "Failed to save transaction");
        return;
      }

      toast.success(
        isEdit
          ? `${kind === "income" ? "Credit" : "Debit"} updated successfully`
          : `${kind === "income" ? "Credit" : "Debit"} recorded successfully`
      );

      if (onSuccess) {
        onSuccess();
      } else if (redirectPath) {
        router.push(redirectPath);
      }
      router.refresh();
    } catch {
      toast.error("Network error while saving transaction");
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Label htmlFor="tx-title" required>
            {kind === "income" ? "Credit Title" : "Debit Title"}
          </Label>
          <Input
            id="tx-title"
            placeholder={
              kind === "income"
                ? "e.g., Full Stack Mentorship Cohort 12 Fee"
                : "e.g., Office Rent for December 2026"
            }
            aria-invalid={Boolean(errors.title)}
            {...register("title")}
          />
          {errors.title ? (
            <p className="mt-1 text-xs text-rose-600">{errors.title.message}</p>
          ) : null}
        </div>

        <div>
          <Label htmlFor="tx-category">Category</Label>
          <Select id="tx-category" {...register("categoryId")}>
            <option value="">Uncategorized</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <Label htmlFor="tx-amount" required>
            Amount
          </Label>
          <Input
            id="tx-amount"
            inputMode="decimal"
            placeholder="0.00"
            aria-invalid={Boolean(errors.amount)}
            {...register("amount")}
          />
          {errors.amount ? (
            <p className="mt-1 text-xs text-rose-600">{errors.amount.message}</p>
          ) : null}
        </div>

        <div>
          <Label htmlFor="tx-date" required>
            {kind === "income" ? "Credit Date" : "Debit Date"}
          </Label>
          <Input
            id="tx-date"
            type="date"
            aria-invalid={Boolean(errors.transactionDate)}
            {...register("transactionDate")}
          />
          {errors.transactionDate ? (
            <p className="mt-1 text-xs text-rose-600">
              {errors.transactionDate.message}
            </p>
          ) : null}
        </div>

        <div>
          <Label htmlFor="tx-method" required>
            Payment Method
          </Label>
          <Select id="tx-method" {...register("paymentMethod")}>
            {PAYMENT_METHOD_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <Label htmlFor="tx-account" required>
            {kind === "income" ? "Deposit Account (Bank / Cash)" : "Source Account (Bank / Cash)"}
          </Label>
          <Select
            id="tx-account"
            aria-invalid={Boolean(errors.accountId)}
            {...register("accountId")}
          >
            <option value="">Select account</option>
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.name} ({acc.accountType.toUpperCase()})
              </option>
            ))}
          </Select>
          {errors.accountId ? (
            <p className="mt-1 text-xs text-rose-600">
              {errors.accountId.message}
            </p>
          ) : null}
        </div>

        <div>
          <Label htmlFor="tx-party">
            {kind === "income" ? "Payer / Student / Client" : "Vendor / Receiver Name"}
          </Label>
          <Input
            id="tx-party"
            placeholder={
              kind === "income" ? "e.g., Batch 12 Students" : "e.g., Landlord / Vendor"
            }
            {...register("partyName")}
          />
        </div>

        <div>
          <Label htmlFor="tx-ref">Reference / Receipt Number</Label>
          <Input
            id="tx-ref"
            placeholder="Auto-generated if left blank"
            {...register("referenceNumber")}
          />
        </div>

        <div>
          <Label htmlFor="tx-file">Supporting Document (Image → ImgBB / PDF, max 5MB)</Label>
          <label
            htmlFor="tx-file"
            className="flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 text-xs text-slate-600 hover:bg-slate-100"
          >
            <FileUp className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {selectedFile ? selectedFile.name : "Choose invoice or receipt..."}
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

        <div className="sm:col-span-2">
          <Label htmlFor="tx-desc">
            {kind === "income" ? "Description" : "Description & Purpose"}
          </Label>
          <Textarea
            id="tx-desc"
            placeholder="Optional notes, invoice details, or purpose..."
            {...register("description")}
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
          variant={kind === "income" ? "success" : "destructive"}
          disabled={isSubmitting}
        >
          {isSubmitting
            ? "Saving..."
            : isEdit
              ? "Save Changes"
              : kind === "income"
                ? "Save Credit"
                : "Save Debit"}
        </Button>
      </div>
    </form>
  );
}
