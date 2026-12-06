"use client";

import * as React from "react";
import Image from "next/image";
import { createPortal } from "react-dom";
import { Download, Printer } from "lucide-react";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/money";
import {
  formatDateDisplay,
  formatMonthDisplay,
  PAYMENT_METHOD_LABELS,
} from "@/lib/utils";
import {
  downloadEmployeePaymentVoucherPdf,
  downloadPurchaseVoucherPdf,
  downloadTransactionVoucherPdf,
} from "@/lib/pdf/voucher-pdf";

export type PrintableDocument =
  | {
      docKind: "income" | "expense";
      referenceNumber: string;
      title: string;
      description?: string | null;
      amount: string;
      transactionDate: string;
      paymentMethod: string;
      accountName: string;
      categoryName?: string | null;
      partyName?: string | null;
    }
  | {
      docKind: "employee_payment";
      voucherNumber: string;
      employeeName: string;
      employeeCode: string;
      roleType: string;
      designation: string;
      paymentMonth: string;
      paymentDate: string;
      amount: string;
      paymentMethod: string;
      accountName: string;
      purpose: string;
      description?: string | null;
    }
  | {
      docKind: "purchase";
      referenceNumber: string;
      itemName: string;
      purchaseType: string;
      quantity: string;
      unitPrice: string;
      totalAmount: string;
      purchaseDate: string;
      vendorName: string;
      paymentMethod: string;
      accountName: string;
      categoryName?: string | null;
      description?: string | null;
    };

function PrintableSheet({
  doc,
  currencySymbol,
}: {
  doc: PrintableDocument;
  currencySymbol: string;
}) {
  const docNumber =
    doc.docKind === "employee_payment"
      ? doc.voucherNumber
      : doc.referenceNumber;

  const docHeading =
    doc.docKind === "income"
      ? "Credit Receipt"
      : doc.docKind === "expense"
        ? "Debit Payment Voucher"
        : doc.docKind === "employee_payment"
          ? doc.roleType === "teacher"
            ? "Teacher Payment Voucher"
            : "Employee Salary Voucher"
          : "Purchase Voucher";

  const dateText =
    doc.docKind === "employee_payment"
      ? formatDateDisplay(doc.paymentDate)
      : doc.docKind === "purchase"
        ? formatDateDisplay(doc.purchaseDate)
        : formatDateDisplay(doc.transactionDate);

  const partyLabel =
    doc.docKind === "income"
      ? "Received From"
      : doc.docKind === "purchase"
        ? "Vendor / Shop"
        : doc.docKind === "employee_payment"
          ? "Paid To (Recipient)"
          : "Paid To / Receiver";

  const partyValue =
    doc.docKind === "employee_payment"
      ? `${doc.employeeName} (${doc.employeeCode} • ${doc.designation})`
      : doc.docKind === "purchase"
        ? doc.vendorName
        : doc.partyName || "-";

  const totalAmount =
    doc.docKind === "purchase" ? doc.totalAmount : doc.amount;

  return (
    <div className="print-container rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6 text-slate-900">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-brand-700 pb-4">
        <div className="flex items-center gap-3">
          <Image
            src="/logo.png"
            alt="Company Logo"
            width={48}
            height={48}
            unoptimized
            className="h-12 w-12 shrink-0 rounded-lg border border-brand-200 bg-white p-1 object-contain"
          />
          <div>
            <h2 className="text-xl font-bold text-brand-800">Mentorship Finance</h2>
            <p className="text-xs text-slate-500">
              EdTech Accounting &amp; Financial Management
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-base font-bold uppercase tracking-wide text-slate-900">
            {docHeading}
          </p>
          <p className="font-mono text-xs text-slate-600 mt-0.5">{docNumber}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-wider text-slate-400">
            {partyLabel}
          </p>
          <p className="font-semibold text-slate-900">{partyValue}</p>
        </div>
        <div className="space-y-1 sm:text-right">
          <p className="text-xs uppercase tracking-wider text-slate-400">
            Transaction Date
          </p>
          <p className="font-semibold text-slate-900">{dateText}</p>
        </div>
      </div>

      <table className="w-full text-sm border border-slate-200 border-collapse">
        <thead className="bg-slate-50">
          <tr>
            <th scope="col" className="border border-slate-200 px-4 py-2.5 text-left font-semibold">
              Particulars
            </th>
            <th scope="col" className="border border-slate-200 px-4 py-2.5 text-left font-semibold">
              {doc.docKind === "employee_payment"
                ? "Payment Month"
                : doc.docKind === "purchase"
                  ? "Qty × Unit Price"
                  : "Category"}
            </th>
            <th scope="col" className="border border-slate-200 px-4 py-2.5 text-left font-semibold">
              Method &amp; Account
            </th>
            <th scope="col" className="border border-slate-200 px-4 py-2.5 text-right font-semibold">
              Amount
            </th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="border border-slate-200 px-4 py-3">
              <p className="font-medium text-slate-900">
                {doc.docKind === "employee_payment"
                  ? doc.purpose
                  : doc.docKind === "purchase"
                    ? `${doc.itemName} (${doc.purchaseType === "asset" ? "Asset" : "Regular"})`
                    : doc.title}
              </p>
              {doc.description ? (
                <p className="text-xs text-slate-500 mt-1">{doc.description}</p>
              ) : null}
            </td>
            <td className="border border-slate-200 px-4 py-3 text-slate-700">
              {doc.docKind === "employee_payment"
                ? formatMonthDisplay(doc.paymentMonth)
                : doc.docKind === "purchase"
                  ? `${doc.quantity} × ${formatCurrency(doc.unitPrice, currencySymbol)}`
                  : doc.categoryName || "Uncategorized"}
            </td>
            <td className="border border-slate-200 px-4 py-3 text-slate-700">
              <p>{PAYMENT_METHOD_LABELS[doc.paymentMethod] || doc.paymentMethod}</p>
              <p className="text-xs text-slate-500">{doc.accountName}</p>
            </td>
            <td className="border border-slate-200 px-4 py-3 text-right font-bold tabular-nums text-slate-900">
              {formatCurrency(totalAmount, currencySymbol)}
            </td>
          </tr>
        </tbody>
      </table>

      <div className="flex justify-end pt-8 text-center text-xs text-slate-600">
        <div className="w-60">
          <Image
            src="/signature.png"
            alt="Zahidul Islam signature"
            width={180}
            height={45}
            unoptimized
            className="mx-auto h-11 w-auto object-contain"
          />
          <div className="border-t border-slate-400 pt-1.5 space-y-0.5">
            <p className="font-semibold text-slate-800">Authorized Signature</p>
            <p className="text-[11px] font-medium text-slate-600">Zahidul Islam</p>
            <p className="text-[11px] font-semibold text-brand-700">
              Chairman of Mentorship
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function VoucherPreviewModal({
  voucher,
  currencySymbol = "৳",
  onClose,
}: {
  voucher: PrintableDocument | null;
  currencySymbol?: string;
  onClose: () => void;
}) {
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  React.useEffect(() => {
    if (!voucher) {
      delete document.body.dataset.voucherPrinting;
      return;
    }
    document.body.dataset.voucherPrinting = "true";
    return () => {
      delete document.body.dataset.voucherPrinting;
    };
  }, [voucher]);

  if (!voucher) return null;

  const docNumber =
    voucher.docKind === "employee_payment"
      ? voucher.voucherNumber
      : voucher.referenceNumber;

  const modalTitle =
    voucher.docKind === "income"
      ? "Credit Receipt Preview"
      : voucher.docKind === "expense"
        ? "Debit Voucher Preview"
        : voucher.docKind === "employee_payment"
          ? "Staff / Teacher Payment Voucher"
          : "Purchase Voucher Preview";

  function handleDownloadPdf() {
    const current = voucher;
    if (!current) return;
    if (current.docKind === "income" || current.docKind === "expense") {
      downloadTransactionVoucherPdf({
        kind: current.docKind,
        referenceNumber: current.referenceNumber,
        title: current.title,
        description: current.description,
        amount: current.amount,
        transactionDate: current.transactionDate,
        paymentMethod: current.paymentMethod,
        accountName: current.accountName,
        categoryName: current.categoryName,
        partyName: current.partyName,
        currencySymbol,
      });
    } else if (current.docKind === "employee_payment") {
      downloadEmployeePaymentVoucherPdf(current);
    } else if (current.docKind === "purchase") {
      downloadPurchaseVoucherPdf(current);
    }
  }

  return (
    <>
      <ModalDialog
        open={Boolean(voucher)}
        title={modalTitle}
        description={`Document #${docNumber}`}
        onClose={onClose}
        maxWidthClass="w-[min(95vw,760px)]"
      >
        <div className="space-y-5">
          <div className="no-print flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => window.print()}
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              Print A4
            </Button>
            <Button type="button" size="sm" onClick={handleDownloadPdf}>
              <Download className="h-4 w-4" aria-hidden="true" />
              Download PDF
            </Button>
          </div>

          <PrintableSheet doc={voucher} currencySymbol={currencySymbol} />
        </div>
      </ModalDialog>

      {mounted
        ? createPortal(
            <div className="print-voucher-portal hidden print:block">
              <PrintableSheet doc={voucher} currencySymbol={currencySymbol} />
            </div>,
            document.body
          )
        : null}
    </>
  );
}
