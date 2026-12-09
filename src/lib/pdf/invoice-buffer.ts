import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { formatCurrency } from "@/lib/money";
import {
  formatDateDisplay,
  formatMonthDisplay,
  PAYMENT_METHOD_LABELS,
} from "@/lib/utils";
import { BRAND_COLOR_RGB, BRAND_LOGO_DATA_URI, SIGNATURE_DATA_URI } from "./logo-data";

export interface EmployeeInvoicePdfInput {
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
  companyName?: string;
  companyTagline?: string;
  companyAddress?: string | null;
  companyPhone?: string | null;
  companyEmail?: string | null;
  currencyCode?: string;
}

export function generateEmployeePaymentInvoicePdfBuffer(
  input: EmployeeInvoicePdfInput
): Buffer {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const companyName = input.companyName || "Mentorship Finance";
  const tagline = input.companyTagline || "Official Payment Invoice & Voucher";
  const docTitle =
    input.roleType === "teacher"
      ? "Teacher Payment Invoice"
      : "Employee Salary Invoice";
  const currencyPrefix =
    input.currencyCode && input.currencyCode !== "BDT"
      ? `${input.currencyCode} `
      : "BDT ";

  // Brand header band matching logo theme
  doc.setFillColor(...BRAND_COLOR_RGB);
  doc.rect(14, 14, 182, 24, "F");

  doc.setFillColor(255, 255, 255);
  doc.roundedRect(17, 17, 18, 18, 2, 2, "F");
  doc.addImage(BRAND_LOGO_DATA_URI, "PNG", 18, 18, 16, 16);

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text(companyName, 39, 24);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(tagline, 39, 31);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text(docTitle.toUpperCase(), 190, 24, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(`Invoice / Voucher: ${input.voucherNumber}`, 190, 31, {
    align: "right",
  });

  // Contact / meta bar
  doc.setTextColor(51, 65, 85);
  doc.setFontSize(8.5);
  const contactParts = [
    input.companyAddress,
    input.companyPhone ? `Tel: ${input.companyPhone}` : null,
    input.companyEmail,
  ].filter(Boolean);

  if (contactParts.length > 0) {
    doc.text(contactParts.join("  |  "), 14, 44);
  }

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  const metaY = contactParts.length > 0 ? 50 : 46;
  doc.text(`Payment Date: ${formatDateDisplay(input.paymentDate)}`, 14, metaY);
  doc.text(
    `Generated: ${new Date().toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    })}`,
    196,
    metaY,
    { align: "right" }
  );

  doc.setDrawColor(226, 232, 240);
  doc.line(14, metaY + 3, 196, metaY + 3);

  autoTable(doc, {
    startY: metaY + 9,
    theme: "grid",
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: "bold",
    },
    styles: { fontSize: 10, cellPadding: 4 },
    head: [["Particulars", "Invoice Details"]],
    body: [
      ["Invoice / Voucher No", input.voucherNumber],
      ["Recipient Name", `${input.employeeName} (${input.employeeCode})`],
      ["Role / Designation", input.designation],
      ["Salary / Payment Month", formatMonthDisplay(input.paymentMonth)],
      ["Payment Date", formatDateDisplay(input.paymentDate)],
      [
        "Payment Method",
        PAYMENT_METHOD_LABELS[input.paymentMethod] || input.paymentMethod,
      ],
      ["Paid From Account", input.accountName],
      ["Purpose", input.purpose],
      ["Notes / Description", input.description || "-"],
      ["Total Paid Amount", formatCurrency(input.amount, currencyPrefix)],
    ],
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY ?? 170;

  const sigY = Math.max(finalY + 24, 240);
  doc.addImage(SIGNATURE_DATA_URI, "PNG", 142, sigY - 14, 52, 13);

  doc.setDrawColor(148, 163, 184);
  doc.line(140, sigY, 196, sigY);

  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("Authorized Signature", 168, sigY + 4.5, { align: "center" });

  doc.setTextColor(71, 85, 105);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text("Zahidul Islam", 168, sigY + 8.8, { align: "center" });

  doc.setTextColor(...BRAND_COLOR_RGB);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text("Chairman of Mentorship", 168, sigY + 13.2, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `${companyName} - Official System-Generated Payment Invoice`,
    105,
    284,
    { align: "center" }
  );

  return Buffer.from(doc.output("arraybuffer"));
}

export interface DeliveryInvoicePdfBufferInput {
  invoiceNo: string;
  dispatchDate: string;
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
  companyTagline?: string;
  companyAddress?: string | null;
  companyPhone?: string | null;
  companyEmail?: string | null;
}

export function generateDeliveryInvoicePdfBuffer(
  input: DeliveryInvoicePdfBufferInput
): Buffer {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const companyName = input.companyName || "Mentorship Finance";
  const tagline = input.companyTagline || "EdTech Accounting & Financial Management";

  doc.setFillColor(...BRAND_COLOR_RGB);
  doc.rect(14, 14, 182, 24, "F");

  doc.setFillColor(255, 255, 255);
  doc.roundedRect(17, 17, 18, 18, 2, 2, "F");
  doc.addImage(BRAND_LOGO_DATA_URI, "PNG", 18, 18, 16, 16);

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text(companyName, 39, 24);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(tagline, 39, 31);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("BOOK DISPATCH INVOICE", 190, 24, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(`Doc No: ${input.invoiceNo}`, 190, 31, { align: "right" });

  doc.setTextColor(51, 65, 85);
  doc.setFontSize(8.5);
  const contactParts = [
    input.companyAddress,
    input.companyPhone ? `Tel: ${input.companyPhone}` : null,
    input.companyEmail,
  ].filter(Boolean);
  if (contactParts.length > 0) {
    doc.text(contactParts.join("  |  "), 14, 44);
  }

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  const metaY = contactParts.length > 0 ? 50 : 46;
  doc.text(`Dispatch Date: ${formatDateDisplay(input.dispatchDate)}`, 14, metaY);
  doc.text(
    `Courier: ${input.courierProvider.toUpperCase()}`,
    196,
    metaY,
    { align: "right" }
  );

  doc.setDrawColor(226, 232, 240);
  doc.line(14, metaY + 3, 196, metaY + 3);

  autoTable(doc, {
    startY: metaY + 9,
    theme: "grid",
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: "bold",
    },
    styles: { fontSize: 10, cellPadding: 3.5 },
    head: [["Dispatch / Courier Field", "Details"]],
    body: [
      ["Invoice No", input.invoiceNo],
      ["Courier Partner", input.courierProvider.toUpperCase()],
      ["Courier Status", input.courierStatus.replace(/_/g, " ").toUpperCase()],
      ["Tracking Code", input.trackingCode || "-"],
      ["Consignment ID", input.consignmentId || "-"],
      ["Recipient Name", input.recipientName],
      ["Recipient Phone", input.recipientPhone],
      ["Delivery Address", input.recipientAddress],
      ["Book Title", input.bookTitle],
      ["Book Label (SKU)", input.bookLabel],
      ["Scanned Serial Barcode", input.scannedBarcode || input.bookLabel],
      [
        "COD Amount",
        Number(input.codAmount || 0) > 0
          ? formatCurrency(input.codAmount, "BDT ")
          : "0.00 (Prepaid / Free)",
      ],
    ],
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY ?? 175;

  const sigY = Math.max(finalY + 24, 240);
  doc.addImage(SIGNATURE_DATA_URI, "PNG", 142, sigY - 14, 52, 13);

  doc.setDrawColor(148, 163, 184);
  doc.line(140, sigY, 196, sigY);

  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("Authorized Signature", 168, sigY + 4.5, { align: "center" });

  doc.setTextColor(71, 85, 105);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text("Zahidul Islam", 168, sigY + 8.8, { align: "center" });

  doc.setTextColor(...BRAND_COLOR_RGB);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text("Chairman of Mentorship", 168, sigY + 13.2, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `${companyName} - Official System-Generated Book Dispatch Invoice`,
    105,
    284,
    { align: "center" }
  );

  return Buffer.from(doc.output("arraybuffer"));
}
