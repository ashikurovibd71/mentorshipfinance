"use client";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { formatCurrency } from "@/lib/money";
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
  partyName?: string | null;
  currencySymbol?: string;
}

export function downloadTransactionVoucherPdf(v: VoucherData) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const sym = v.currencySymbol || "BDT ";
  const pdfSym = sym === "৳" ? "BDT " : sym;

  const docTitle = v.kind === "income" ? "Credit Receipt" : "Debit Payment Voucher";
  addBrandingHeader(
    doc,
    docTitle,
    v.referenceNumber,
    formatDateDisplay(v.transactionDate)
  );

  autoTable(doc, {
    startY: 54,
    theme: "grid",
    headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: "bold" },
    styles: { fontSize: 10, cellPadding: 4 },
    head: [["Field", "Details"]],
    body: [
      ["Document Number", v.referenceNumber],
      ["Transaction Date", formatDateDisplay(v.transactionDate)],
      [v.kind === "income" ? "Received From" : "Paid To / Vendor", v.partyName || "-"],
      ["Title", v.title],
      ["Category", v.categoryName || "Uncategorized"],
      ["Payment Method", PAYMENT_METHOD_LABELS[v.paymentMethod] || v.paymentMethod],
      [v.kind === "income" ? "Deposited Account" : "Paid From Account", v.accountName],
      ["Description / Purpose", v.description || "-"],
      ["Total Amount", formatCurrency(v.amount, pdfSym)],
    ],
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } })
    .lastAutoTable?.finalY ?? 150;
  addSignatureFooter(doc, finalY);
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

export function downloadEmployeePaymentVoucherPdf(p: EmployeePaymentVoucherData) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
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

export function downloadPurchaseVoucherPdf(p: PurchaseVoucherData) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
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

export function downloadTableReportPdf(params: {
  title: string;
  subtitle?: string;
  columns: string[];
  rows: Array<Array<string | number>>;
  summaryLines?: Array<[string, string]>;
  filename: string;
}) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  addBrandingHeader(
    doc,
    params.title,
    `RPT-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}`,
    params.subtitle || new Date().toLocaleDateString("en-GB")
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

  doc.save(`${params.filename}.pdf`);
}
