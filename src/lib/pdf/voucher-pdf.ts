"use client";

import type jsPDF from "jspdf";
import { amountToWords, formatCurrency } from "@/lib/money";

async function loadPdfLibs() {
  const [{ default: JsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  return { JsPDF, autoTable };
}
import type { TransactionLineItem } from "@/entities/Transaction";
import {
  formatDateDisplay,
  formatMonthDisplay,
  PAYMENT_METHOD_LABELS,
} from "@/lib/utils";
import { BRAND_COLOR_RGB, BRAND_LOGO_DATA_URI, SIGNATURE_DATA_URI } from "./logo-data";

function addBrandingHeader(
  doc: jsPDF,
  documentTitle: string,
  documentNumber: string,
  dateText: string,
  companyName = "Mentorship Finance",
  tagline = "EdTech Accounting & Financial Management"
) {
  // Brand band matching logo theme
  doc.setFillColor(...BRAND_COLOR_RGB);
  doc.rect(14, 14, 182, 22, "F");

  // White logo badge + crisp PNG logo
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(17, 16, 18, 18, 2, 2, "F");
  doc.addImage(BRAND_LOGO_DATA_URI, "PNG", 18, 17, 16, 16);

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text(companyName, 39, 24);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(tagline, 39, 30);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text(documentTitle.toUpperCase(), 190, 24, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(`Doc No: ${documentNumber}`, 190, 30, { align: "right" });

  // Meta bar
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.text(`Date: ${dateText}`, 14, 45);
  doc.text(
    `Generated: ${new Date().toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    })}`,
    196,
    45,
    { align: "right" }
  );

  doc.setDrawColor(226, 232, 240);
  doc.line(14, 48, 196, 48);
}

function addSignatureFooter(doc: jsPDF, yStart: number) {
  const y = Math.max(yStart + 24, 240);
  doc.addImage(SIGNATURE_DATA_URI, "PNG", 142, y - 14, 52, 13);

  doc.setDrawColor(148, 163, 184);
  doc.line(140, y, 196, y);

  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("Authorized Signature", 168, y + 4.5, { align: "center" });

  doc.setTextColor(71, 85, 105);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text("Zahidul Islam", 168, y + 8.8, { align: "center" });

  doc.setTextColor(...BRAND_COLOR_RGB);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text("Chairman of Mentorship", 168, y + 13.2, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(
    "Mentorship Finance - Official System-Generated Accounting Document",
    105,
    284,
    { align: "center" }
  );
}

export interface VoucherData {
  kind: "income" | "expense";
  referenceNumber: string;
  title: string;
  description?: string | null;
  amount: string;
  transactionDate: string;
  paymentMethod: string;
  accountName: string;
  categoryName?: string | null;
  categoryCode?: string | null;
  partyName?: string | null;
  lineItems?: TransactionLineItem[] | null;
  currencySymbol?: string;
}

export async function downloadTransactionVoucherPdf(v: VoucherData) {
  const { JsPDF, autoTable } = await loadPdfLibs();
  const doc = new JsPDF({ unit: "mm", format: "a4" });
  const sym = v.currencySymbol || "BDT ";
  const pdfSym = sym === "৳" ? "BDT " : sym;

  const docTitle = v.kind === "income" ? "C.V (Invoice)" : "D.V (Invoice)";
  addBrandingHeader(
    doc,
    docTitle,
    v.referenceNumber,
    formatDateDisplay(v.transactionDate)
  );

  // Meta bar: Name & V.No / Method
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(`Name: ${v.partyName || "-"}`, 14, 54);
  doc.setFont("helvetica", "normal");
  doc.text(`V.No: ${v.referenceNumber}`, 196, 54, { align: "right" });

  const items: TransactionLineItem[] =
    v.lineItems && v.lineItems.length > 0
      ? v.lineItems
      : [
          {
            categoryId: null,
            categoryCode: v.categoryCode || "",
            particulars: v.title,
            amount: v.amount,
          },
        ];

  const accountRowLabel = `${v.accountName} (${PAYMENT_METHOD_LABELS[v.paymentMethod] || v.paymentMethod})`;
  const bodyRows: Array<Array<string>> = [];

  if (v.kind === "income") {
    bodyRows.push(["-", accountRowLabel, formatCurrency(v.amount, pdfSym), ""]);
    for (const item of items) {
      bodyRows.push([
        item.categoryCode || "-",
        item.particulars,
        "",
        formatCurrency(item.amount, pdfSym),
      ]);
    }
  } else {
    for (const item of items) {
      bodyRows.push([
        item.categoryCode || "-",
        item.particulars,
        formatCurrency(item.amount, pdfSym),
        "",
      ]);
    }
    bodyRows.push(["-", accountRowLabel, "", formatCurrency(v.amount, pdfSym)]);
  }

  autoTable(doc, {
    startY: 59,
    theme: "grid",
    headStyles: {
      fillColor: BRAND_COLOR_RGB,
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    footStyles: {
      fillColor: [253, 242, 247],
      textColor: [15, 23, 42],
      fontStyle: "bold",
    },
    styles: { fontSize: 10, cellPadding: 3.5 },
    columnStyles: {
      0: { cellWidth: 26 },
      2: { halign: "right", cellWidth: 36 },
      3: { halign: "right", cellWidth: 36 },
    },
    head: [["Code", "Particulars", "Dr", "Cr"]],
    body: bodyRows,
    foot: [
      [
        "",
        "In Total",
        formatCurrency(v.amount, pdfSym),
        formatCurrency(v.amount, pdfSym),
      ],
    ],
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY ?? 150;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text("In Word:", 14, finalY + 9);
  doc.setFont("helvetica", "italic");
  doc.text(amountToWords(v.amount), 31, finalY + 9);

  if (v.description) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(`Notes: ${v.description}`, 14, finalY + 15, { maxWidth: 182 });
  }

  addSignatureFooter(doc, finalY + 12);
  doc.save(`${v.referenceNumber}.pdf`);
}

export interface EmployeePaymentVoucherData {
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

export async function downloadEmployeePaymentVoucherPdf(p: EmployeePaymentVoucherData) {
  const { JsPDF, autoTable } = await loadPdfLibs();
  const doc = new JsPDF({ unit: "mm", format: "a4" });
  const title =
    p.roleType === "teacher"
      ? "Teacher Payment Voucher"
      : "Employee Salary Voucher";

  addBrandingHeader(
    doc,
    title,
    p.voucherNumber,
    formatDateDisplay(p.paymentDate)
  );

  autoTable(doc, {
    startY: 54,
    theme: "grid",
    headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: "bold" },
    styles: { fontSize: 10, cellPadding: 4 },
    head: [["Particulars", "Information"]],
    body: [
      ["Voucher Number", p.voucherNumber],
      ["Recipient Name", `${p.employeeName} (${p.employeeCode})`],
      ["Designation", p.designation],
      ["Payment Month", formatMonthDisplay(p.paymentMonth)],
      ["Payment Date", formatDateDisplay(p.paymentDate)],
      ["Payment Method", PAYMENT_METHOD_LABELS[p.paymentMethod] || p.paymentMethod],
      ["Source Account", p.accountName],
      ["Purpose", p.purpose],
      ["Description", p.description || "-"],
      ["Amount Paid", formatCurrency(p.amount, "BDT ")],
    ],
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } })
    .lastAutoTable?.finalY ?? 160;
  addSignatureFooter(doc, finalY);
  doc.save(`${p.voucherNumber}.pdf`);
}

export interface PurchaseVoucherData {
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
}

export async function downloadPurchaseVoucherPdf(p: PurchaseVoucherData) {
  const { JsPDF, autoTable } = await loadPdfLibs();
  const doc = new JsPDF({ unit: "mm", format: "a4" });
  addBrandingHeader(
    doc,
    "Purchase Voucher",
    p.referenceNumber,
    formatDateDisplay(p.purchaseDate)
  );

  autoTable(doc, {
    startY: 54,
    theme: "grid",
    headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: "bold" },
    styles: { fontSize: 10, cellPadding: 4 },
    head: [["Item / Field", "Value"]],
    body: [
      ["Reference Number", p.referenceNumber],
      ["Purchase Date", formatDateDisplay(p.purchaseDate)],
      ["Vendor / Shop Name", p.vendorName],
      ["Purchase Type", p.purchaseType === "asset" ? "Fixed Asset Purchase" : "Regular Purchase"],
      ["Category", p.categoryName || "-"],
      ["Product / Item", p.itemName],
      ["Quantity", p.quantity],
      ["Unit Price", formatCurrency(p.unitPrice, "BDT ")],
      ["Total Amount", formatCurrency(p.totalAmount, "BDT ")],
      ["Payment Method", PAYMENT_METHOD_LABELS[p.paymentMethod] || p.paymentMethod],
      ["Paid From Account", p.accountName],
      ["Description", p.description || "-"],
    ],
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } })
    .lastAutoTable?.finalY ?? 165;
  addSignatureFooter(doc, finalY);
  doc.save(`${p.referenceNumber}.pdf`);
}

export async function downloadTableReportPdf(params: {
  title: string;
  subtitle?: string;
  columns: string[];
  rows: Array<Array<string | number>>;
  summaryLines?: Array<[string, string]>;
  filename: string;
  companyName?: string;
  tagline?: string;
  includeSignature?: boolean;
}) {
  const { JsPDF, autoTable } = await loadPdfLibs();
  const doc = new JsPDF({ unit: "mm", format: "a4" });
  addBrandingHeader(
    doc,
    params.title,
    `RPT-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}`,
    params.subtitle || new Date().toLocaleDateString("en-GB"),
    params.companyName || "Mentorship Finance",
    params.tagline || "EdTech Accounting & Financial Management"
  );

  let nextY = 54;
  if (params.summaryLines && params.summaryLines.length > 0) {
    autoTable(doc, {
      startY: nextY,
      theme: "plain",
      styles: { fontSize: 9.5, cellPadding: 2.5 },
      body: params.summaryLines,
    });
    nextY =
      ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
        ?.finalY ?? 75) + 4;
  }

  autoTable(doc, {
    startY: nextY,
    theme: "striped",
    headStyles: { fillColor: BRAND_COLOR_RGB, textColor: [255, 255, 255], fontStyle: "bold" },
    styles: { fontSize: 8.5, cellPadding: 3 },
    head: [params.columns],
    body: params.rows,
  });

  if (params.includeSignature) {
    const finalY =
      (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
        ?.finalY ?? 175;
    addSignatureFooter(doc, finalY);
  }

  doc.save(`${params.filename}.pdf`);
}

export interface DeliveryInvoicePdfData {
  invoiceNo: string;
  createdAt: string;
  courierProvider: string;
  courierStatus: string;
  consignmentId?: string | null;
  trackingCode?: string | null;
  recipientName: string;
  recipientPhone: string;
  recipientAddress: string;
  bookTitle: string;
  bookLabel: string;
  scannedBarcode?: string | null;
  codAmount: string;
  companyName?: string;
  tagline?: string;
}

export async function downloadDeliveryInvoicePdf(d: DeliveryInvoicePdfData) {
  const { JsPDF, autoTable } = await loadPdfLibs();
  const doc = new JsPDF({ unit: "mm", format: "a4" });
  addBrandingHeader(
    doc,
    "Book Dispatch Invoice",
    d.invoiceNo,
    formatDateDisplay(d.createdAt.slice(0, 10)),
    d.companyName || "Mentorship Finance",
    d.tagline || "Book Inventory & Auto Courier Dispatch"
  );

  autoTable(doc, {
    startY: 54,
    theme: "grid",
    headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: "bold" },
    styles: { fontSize: 10, cellPadding: 3.5 },
    head: [["Dispatch / Courier Details", "Value"]],
    body: [
      ["Invoice No", d.invoiceNo],
      ["Courier Partner", d.courierProvider.toUpperCase()],
      ["Courier Status", d.courierStatus.replace(/_/g, " ").toUpperCase()],
      ["Tracking Code", d.trackingCode || "-"],
      ["Consignment ID", d.consignmentId || "-"],
      ["Recipient Name", d.recipientName],
      ["Recipient Phone", d.recipientPhone],
      ["Delivery Address", d.recipientAddress],
      ["Book Title", d.bookTitle],
      ["Book Label (SKU)", d.bookLabel],
      ["Scanned Serial Barcode", d.scannedBarcode || d.bookLabel],
      ["COD Amount", Number(d.codAmount || 0) > 0 ? formatCurrency(d.codAmount, "BDT ") : "0.00 (Prepaid / Free)"],
    ],
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY ?? 175;
  addSignatureFooter(doc, finalY);
  doc.save(`${d.invoiceNo}.pdf`);
}
