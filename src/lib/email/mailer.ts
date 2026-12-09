import crypto from "node:crypto";
import nodemailer from "nodemailer";
import type { CompanySetting, Employee, EmployeePayment } from "@/entities";
import { formatCurrency } from "@/lib/money";
import {
  formatDateDisplay,
  formatMonthDisplay,
  PAYMENT_METHOD_LABELS,
} from "@/lib/utils";
import {
  generateDeliveryInvoicePdfBuffer,
  generateEmployeePaymentInvoicePdfBuffer,
} from "@/lib/pdf/invoice-buffer";
import {
  buildCourierTrackingUrl,
  getCourierDisplayName,
} from "@/lib/courier/tracking-url";
import type { CourierProviderId } from "@/lib/courier/types";
import { BRAND_COLOR_HEX, BRAND_LOGO_BASE64 } from "@/lib/pdf/logo-data";

export interface ResolvedSmtpConfig {
  enabled: boolean;
  host: string;
  port: number;
  user: string;
  pass: string;
  fromName: string;
}

export function resolveSmtpConfig(
  settings?: Partial<CompanySetting> | null
): ResolvedSmtpConfig {
  const host = (
    settings?.smtpHost ||
    process.env.SMTP_HOST ||
    "smtp.gmail.com"
  ).trim();
  const port = Number(settings?.smtpPort || process.env.SMTP_PORT || 465);
  const user = (settings?.smtpUser || process.env.SMTP_USER || "").trim();
  const rawPass = settings?.smtpPass || process.env.SMTP_PASS || "";
  const pass = rawPass.replace(/\s+/g, "");
  const fromName = (
    settings?.smtpFromName ||
    process.env.SMTP_FROM_NAME ||
    settings?.companyName ||
    "Mentorship Finance"
  ).trim();
  const enabled = settings?.smtpEnabled ?? true;

  return { enabled, host, port, user, pass, fromName };
}

function getEmailDomain(email: string): string {
  const parts = email.split("@");
  return (parts[1] || "gmail.com").toLowerCase();
}

function buildAlignedReplyTo(
  settingsEmail: string | null | undefined,
  smtpUser: string
): string {
  const candidate = settingsEmail?.trim();
  if (!candidate) return smtpUser;
  // Avoid Reply-To domain mismatch spam flags when sending via Gmail
  if (getEmailDomain(candidate) === getEmailDomain(smtpUser)) {
    return candidate;
  }
  return smtpUser;
}

function buildMessageId(smtpUser: string): string {
  return `<${crypto.randomUUID()}@${getEmailDomain(smtpUser)}>`;
}

function createTransporter(config: ResolvedSmtpConfig) {
  if (!config.user || !config.pass) {
    throw new Error(
      "Gmail SMTP email or App Password is not configured in Settings."
    );
  }
  const senderDomain = getEmailDomain(config.user);
  return nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.port === 465,
    name: senderDomain,
    tls: {
      minVersion: "TLSv1.2",
    },
    auth: {
      user: config.user,
      pass: config.pass,
    },
  });
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function wrapHtmlDocument(title: string, bodyContent: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin: 0; padding: 20px 12px; background-color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, Helvetica, sans-serif; color: #0f172a;">
  ${bodyContent}
</body>
</html>`;
}

export interface EmailSendResult {
  sent: boolean;
  skipped?: boolean;
  recipient?: string | null;
  reason?: string;
  messageId?: string;
}

export async function sendEmployeePaymentInvoiceEmail({
  payment,
  employee,
  accountName,
  settings,
  force = false,
}: {
  payment: Pick<
    EmployeePayment,
    | "voucherNumber"
    | "paymentMonth"
    | "paymentDate"
    | "amount"
    | "paymentMethod"
    | "purpose"
    | "description"
  >;
  employee: Pick<
    Employee,
    "name" | "employeeCode" | "roleType" | "designation" | "email"
  >;
  accountName: string;
  settings: CompanySetting;
  force?: boolean;
}): Promise<EmailSendResult> {
  if (!employee.email || !employee.email.trim()) {
    return {
      sent: false,
      skipped: true,
      recipient: null,
      reason: "Employee does not have an email address on file",
    };
  }

  const smtp = resolveSmtpConfig(settings);
  if (!smtp.enabled && !force) {
    return {
      sent: false,
      skipped: true,
      recipient: employee.email,
      reason: "SMTP email notifications are disabled in Settings",
    };
  }

  if (!smtp.user || !smtp.pass) {
    return {
      sent: false,
      skipped: true,
      recipient: employee.email,
      reason: "Gmail SMTP credentials are not configured in Settings",
    };
  }

  const pdfBuffer = generateEmployeePaymentInvoicePdfBuffer({
    voucherNumber: payment.voucherNumber,
    employeeName: employee.name,
    employeeCode: employee.employeeCode,
    roleType: employee.roleType,
    designation: employee.designation,
    paymentMonth: payment.paymentMonth,
    paymentDate: payment.paymentDate,
    amount: payment.amount,
    paymentMethod: payment.paymentMethod,
    accountName,
    purpose: payment.purpose,
    description: payment.description,
    companyName: settings.companyName,
    companyTagline: settings.tagline,
    companyAddress: settings.address,
    companyPhone: settings.phone,
    companyEmail: settings.email,
    currencyCode: settings.currencyCode,
  });

  const amountFormatted = formatCurrency(
    payment.amount,
    settings.currencySymbol || "৳"
  );
  const monthFormatted = formatMonthDisplay(payment.paymentMonth);
  const dateFormatted = formatDateDisplay(payment.paymentDate);
  const methodLabel =
    PAYMENT_METHOD_LABELS[payment.paymentMethod] || payment.paymentMethod;
  const companyName = settings.companyName || "Mentorship Finance";
  const recipientAddress = employee.email.trim();
  const replyTo = buildAlignedReplyTo(settings.email, smtp.user);
  const subject = `Payment Receipt ${payment.voucherNumber} for ${monthFormatted} - ${companyName}`;

  const contactLine = [
    settings.address,
    settings.phone ? `Phone: ${settings.phone}` : null,
    settings.email || smtp.user,
  ]
    .filter(Boolean)
    .join(" | ");

  const bodyHtml = `
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width: 620px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden;">
    <tr>
      <td style="background-color: ${BRAND_COLOR_HEX}; color: #ffffff; padding: 18px 24px;">
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
          <tr>
            <td style="width: 52px; vertical-align: middle;">
              <img src="cid:mentorship-logo" alt="${escapeHtml(companyName)}" width="42" height="42" style="display: block; border-radius: 8px; background: #ffffff; padding: 3px;" />
            </td>
            <td style="vertical-align: middle;">
              <h1 style="margin: 0; font-size: 19px; font-weight: 700;">${escapeHtml(companyName)}</h1>
              <p style="margin: 4px 0 0; font-size: 13px; color: #fce7f1;">Payment Receipt &amp; Voucher (${escapeHtml(payment.voucherNumber)})</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding: 24px;">
        <p style="margin: 0 0 12px; font-size: 15px;">Hello <strong>${escapeHtml(employee.name)}</strong>,</p>
        <p style="margin: 0 0 18px; color: #334155; font-size: 14px; line-height: 1.6;">
          Your payment for <strong>${escapeHtml(monthFormatted)}</strong> has been processed. Below is your summary, and the official A4 PDF invoice (${escapeHtml(payment.voucherNumber)}.pdf) is attached.
        </p>

        <table role="presentation" style="width: 100%; border-collapse: collapse; margin: 0 0 18px; font-size: 14px;">
          <tbody>
            <tr>
              <td style="padding: 9px 12px; border: 1px solid #e2e8f0; background: #f8fafc; color: #475569; width: 38%;">Voucher Number</td>
              <td style="padding: 9px 12px; border: 1px solid #e2e8f0; font-weight: 600;">${escapeHtml(payment.voucherNumber)}</td>
            </tr>
            <tr>
              <td style="padding: 9px 12px; border: 1px solid #e2e8f0; background: #f8fafc; color: #475569;">Recipient</td>
              <td style="padding: 9px 12px; border: 1px solid #e2e8f0;">${escapeHtml(employee.name)} (${escapeHtml(employee.employeeCode)}) - ${escapeHtml(employee.designation)}</td>
            </tr>
            <tr>
              <td style="padding: 9px 12px; border: 1px solid #e2e8f0; background: #f8fafc; color: #475569;">Payment Month</td>
              <td style="padding: 9px 12px; border: 1px solid #e2e8f0;">${escapeHtml(monthFormatted)}</td>
            </tr>
            <tr>
              <td style="padding: 9px 12px; border: 1px solid #e2e8f0; background: #f8fafc; color: #475569;">Payment Date</td>
              <td style="padding: 9px 12px; border: 1px solid #e2e8f0;">${escapeHtml(dateFormatted)}</td>
            </tr>
            <tr>
              <td style="padding: 9px 12px; border: 1px solid #e2e8f0; background: #f8fafc; color: #475569;">Purpose</td>
              <td style="padding: 9px 12px; border: 1px solid #e2e8f0;">${escapeHtml(payment.purpose)}</td>
            </tr>
            <tr>
              <td style="padding: 9px 12px; border: 1px solid #e2e8f0; background: #f8fafc; color: #475569;">Method &amp; Account</td>
              <td style="padding: 9px 12px; border: 1px solid #e2e8f0;">${escapeHtml(methodLabel)} (${escapeHtml(accountName)})</td>
            </tr>
            <tr>
              <td style="padding: 9px 12px; border: 1px solid #e2e8f0; background: #fdf2f7; color: ${BRAND_COLOR_HEX}; font-weight: 700;">Amount Paid</td>
              <td style="padding: 9px 12px; border: 1px solid #e2e8f0; background: #fdf2f7; color: ${BRAND_COLOR_HEX}; font-weight: 700; font-size: 16px;">${escapeHtml(amountFormatted)}</td>
            </tr>
          </tbody>
        </table>

        ${
          payment.description
            ? `<p style="margin: 0 0 16px; font-size: 13px; color: #475569;"><strong>Notes:</strong> ${escapeHtml(payment.description)}</p>`
            : ""
        }

        <p style="margin: 20px 0 0; padding-top: 14px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b; line-height: 1.5;">
          Attachment: <strong>${escapeHtml(payment.voucherNumber)}.pdf</strong><br />
          ${escapeHtml(contactLine)}<br />
          You received this transactional receipt because your profile is registered with ${escapeHtml(companyName)}. If you have questions about this payment, simply reply to this email.
        </p>
      </td>
    </tr>
  </table>`;

  const text = [
    `${companyName} - Payment Receipt (${payment.voucherNumber})`,
    ``,
    `Hello ${employee.name},`,
    ``,
    `Your payment for ${monthFormatted} has been processed. Your official A4 PDF invoice (${payment.voucherNumber}.pdf) is attached to this email.`,
    ``,
    `Voucher Number: ${payment.voucherNumber}`,
    `Recipient: ${employee.name} (${employee.employeeCode}) - ${employee.designation}`,
    `Payment Month: ${monthFormatted}`,
    `Payment Date: ${dateFormatted}`,
    `Purpose: ${payment.purpose}`,
    `Method & Account: ${methodLabel} (${accountName})`,
    `Amount Paid: ${amountFormatted}`,
    payment.description ? `Notes: ${payment.description}` : "",
    ``,
    contactLine,
    `You received this transactional receipt because your profile is registered with ${companyName}. Reply to this email if you need any assistance.`,
  ]
    .filter((line) => line !== undefined)
    .join("\n");

  const transporter = createTransporter(smtp);
  const info = await transporter.sendMail({
    from: { name: smtp.fromName, address: smtp.user },
    to: { name: employee.name, address: recipientAddress },
    replyTo,
    envelope: {
      from: smtp.user,
      to: recipientAddress,
    },
    messageId: buildMessageId(smtp.user),
    subject,
    text,
    html: wrapHtmlDocument(subject, bodyHtml),
    attachments: [
      {
        filename: "logo.png",
        content: Buffer.from(BRAND_LOGO_BASE64, "base64"),
        cid: "mentorship-logo",
        contentType: "image/png",
        contentDisposition: "inline",
      },
      {
        filename: `${payment.voucherNumber}.pdf`,
        content: pdfBuffer,
        contentType: "application/pdf",
      },
    ],
  });

  return {
    sent: true,
    recipient: recipientAddress,
    messageId: info.messageId,
  };
}

export async function sendTestSmtpEmail({
  toEmail,
  settings,
}: {
  toEmail: string;
  settings: CompanySetting;
}): Promise<EmailSendResult> {
  const smtp = resolveSmtpConfig(settings);
  const transporter = createTransporter(smtp);
  await transporter.verify();

  const companyName = settings.companyName || "Mentorship Finance";
  const recipientAddress = toEmail.trim();
  const replyTo = buildAlignedReplyTo(settings.email, smtp.user);
  const subject = `SMTP Configuration Verified - ${companyName}`;

  const bodyHtml = `
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width: 580px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden;">
    <tr>
      <td style="background-color: ${BRAND_COLOR_HEX}; color: #ffffff; padding: 18px 22px;">
        <h1 style="margin: 0; font-size: 18px;">${escapeHtml(companyName)}</h1>
      </td>
    </tr>
    <tr>
      <td style="padding: 22px; font-size: 14px; line-height: 1.6; color: #334155;">
        <p style="margin-top: 0;">Hello,</p>
        <p>Your outgoing email configuration (<strong>${escapeHtml(smtp.user)}</strong> via <code>${escapeHtml(smtp.host)}:${smtp.port}</code>) is verified and working.</p>
        <p>Teacher and employee payment invoices with A4 PDF attachments will be delivered using this sender.</p>
        <p style="margin-bottom: 0; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 12px;">
          Sent by ${escapeHtml(companyName)}
        </p>
      </td>
    </tr>
  </table>`;

  const text = [
    `${companyName} - SMTP Configuration Verified`,
    ``,
    `Hello,`,
    `Your outgoing email configuration (${smtp.user} via ${smtp.host}:${smtp.port}) is verified and working.`,
    `Teacher and employee payment invoices with A4 PDF attachments will be delivered using this sender.`,
  ].join("\n");

  const info = await transporter.sendMail({
    from: { name: smtp.fromName, address: smtp.user },
    to: recipientAddress,
    replyTo,
    envelope: {
      from: smtp.user,
      to: recipientAddress,
    },
    messageId: buildMessageId(smtp.user),
    subject,
    text,
    html: wrapHtmlDocument(subject, bodyHtml),
  });

  return {
    sent: true,
    recipient: recipientAddress,
    messageId: info.messageId,
  };
}

export interface BackupEmailSummary {
  dhakaDate: string;
  generatedAtBdt: string;
  totalRecords: number;
  counts: Record<string, number>;
}

export async function sendDatabaseBackupEmail({
  toEmail,
  fileName,
  backupJson,
  summary,
  settings,
}: {
  toEmail: string;
  fileName: string;
  backupJson: string;
  summary: BackupEmailSummary;
  settings?: Partial<CompanySetting> | null;
}): Promise<EmailSendResult> {
  const smtp = resolveSmtpConfig(settings);
  if (!smtp.enabled) {
    return {
      sent: false,
      skipped: true,
      recipient: toEmail,
      reason: "SMTP email sending is disabled in settings.",
    };
  }
  if (!smtp.user || !smtp.pass) {
    return {
      sent: false,
      skipped: true,
      recipient: toEmail,
      reason: "Gmail SMTP email or App Password is not configured.",
    };
  }

  const recipientAddress = toEmail.trim();
  if (!recipientAddress) {
    return {
      sent: false,
      skipped: true,
      reason: "No backup recipient email address is configured.",
    };
  }

  const companyName = settings?.companyName || "Mentorship Finance";
  const replyTo = buildAlignedReplyTo(settings?.email, smtp.user);
  const subject = `[${companyName}] Daily Database Backup - ${summary.dhakaDate} (10:00 PM BDT)`;
  const transporter = createTransporter(smtp);

  const countRowsHtml = Object.entries(summary.counts)
    .map(
      ([table, count]) => `
        <tr>
          <td style="padding: 6px 10px; border-bottom: 1px solid #f1f5f9; color: #334155; text-transform: capitalize;">${escapeHtml(table)}</td>
          <td style="padding: 6px 10px; border-bottom: 1px solid #f1f5f9; text-align: right; font-weight: 600; color: #0f172a; font-variant-numeric: tabular-nums;">${count.toLocaleString()}</td>
        </tr>`
    )
    .join("");

  const bodyHtml = `
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden;">
    <tr>
      <td style="background-color: ${BRAND_COLOR_HEX}; color: #ffffff; padding: 18px 22px;">
        <h1 style="margin: 0; font-size: 18px;">${escapeHtml(companyName)}</h1>
        <p style="margin: 4px 0 0; font-size: 12px; opacity: 0.9;">Automated Daily Database Backup (Asia/Dhaka)</p>
      </td>
    </tr>
    <tr>
      <td style="padding: 20px 22px; font-size: 14px; line-height: 1.6; color: #334155;">
        <p style="margin-top: 0;">Your scheduled daily database backup is attached as <strong>${escapeHtml(fileName)}</strong>.</p>
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; margin-bottom: 16px;">
          <tr>
            <td style="padding: 10px 14px; font-size: 13px;">
              <strong>Backup Date:</strong> ${escapeHtml(summary.dhakaDate)}<br />
              <strong>Generated At:</strong> ${escapeHtml(summary.generatedAtBdt)}<br />
              <strong>Total Records:</strong> ${summary.totalRecords.toLocaleString()}
            </td>
          </tr>
        </table>
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border: 1px solid #e2e8f0; border-radius: 8px; border-collapse: collapse; font-size: 13px;">
          <thead>
            <tr style="background-color: #f8fafc;">
              <th align="left" style="padding: 8px 10px; border-bottom: 1px solid #e2e8f0; color: #475569;">Collection</th>
              <th align="right" style="padding: 8px 10px; border-bottom: 1px solid #e2e8f0; color: #475569;">Records</th>
            </tr>
          </thead>
          <tbody>
            ${countRowsHtml}
          </tbody>
        </table>
        <p style="margin-bottom: 0; margin-top: 16px; font-size: 12px; color: #64748b;">
          Sensitive credentials (user password hashes and SMTP passwords) are excluded from this export for security.
        </p>
      </td>
    </tr>
  </table>`;

  const countTextLines = Object.entries(summary.counts).map(
    ([table, count]) => `- ${table}: ${count}`
  );
  const text = [
    `${companyName} - Daily Database Backup (${summary.dhakaDate})`,
    ``,
    `Generated At: ${summary.generatedAtBdt}`,
    `Total Records: ${summary.totalRecords}`,
    ``,
    `Summary:`,
    ...countTextLines,
    ``,
    `Attached file: ${fileName}`,
  ].join("\n");

  const info = await transporter.sendMail({
    from: { name: smtp.fromName, address: smtp.user },
    to: recipientAddress,
    replyTo,
    envelope: {
      from: smtp.user,
      to: recipientAddress,
    },
    messageId: buildMessageId(smtp.user),
    subject,
    text,
    html: wrapHtmlDocument(subject, bodyHtml),
    attachments: [
      {
        filename: fileName,
        content: Buffer.from(backupJson, "utf8"),
        contentType: "application/json",
      },
    ],
  });

  return {
    sent: true,
    recipient: recipientAddress,
    messageId: info.messageId,
  };
}

export async function sendStudentDeliveryNotificationEmail({
  studentEmail,
  studentName,
  invoiceNo,
  courierProvider,
  courierStatus,
  trackingCode,
  consignmentId,
  bookTitle,
  bookLabel,
  scannedBarcode,
  recipientPhone,
  recipientAddress,
  codAmount,
  dispatchedAt,
  settings,
  force = false,
}: {
  studentEmail?: string | null;
  studentName: string;
  invoiceNo: string;
  courierProvider: CourierProviderId;
  courierStatus: string;
  trackingCode?: string | null;
  consignmentId?: string | null;
  bookTitle: string;
  bookLabel: string;
  scannedBarcode?: string | null;
  recipientPhone: string;
  recipientAddress: string;
  codAmount: string;
  dispatchedAt?: Date | string | null;
  settings: CompanySetting;
  force?: boolean;
}): Promise<EmailSendResult> {
  if (!studentEmail || !studentEmail.trim()) {
    return {
      sent: false,
      skipped: true,
      recipient: null,
      reason: "Student does not have an email address on file",
    };
  }

  const smtp = resolveSmtpConfig(settings);
  if (!smtp.enabled && !force) {
    return {
      sent: false,
      skipped: true,
      recipient: studentEmail,
      reason: "SMTP email notifications are disabled in Settings",
    };
  }

  if (!smtp.user || !smtp.pass) {
    return {
      sent: false,
      skipped: true,
      recipient: studentEmail,
      reason: "Gmail SMTP credentials are not configured in Settings",
    };
  }

  const companyName = settings.companyName || "Mentorship Finance";
  const courierName = getCourierDisplayName(courierProvider);
  const trackingUrl = buildCourierTrackingUrl(
    courierProvider,
    trackingCode,
    consignmentId
  );
  const dispatchDateStr = (
    dispatchedAt ? new Date(dispatchedAt) : new Date()
  )
    .toISOString()
    .slice(0, 10);

  const pdfBuffer = generateDeliveryInvoicePdfBuffer({
    invoiceNo,
    dispatchDate: dispatchDateStr,
    courierProvider,
    courierStatus,
    consignmentId,
    trackingCode,
    recipientName: studentName,
    recipientPhone,
    recipientAddress,
    bookTitle,
    bookLabel,
    scannedBarcode,
    codAmount,
    companyName,
    companyTagline: settings.tagline,
    companyAddress: settings.address,
    companyPhone: settings.phone,
    companyEmail: settings.email,
  });

  const recipientAddressEmail = studentEmail.trim();
  const replyTo = buildAlignedReplyTo(settings.email, smtp.user);
  const subject = `Your Book Delivery (${invoiceNo}) Sent via ${courierName} - ${companyName}`;
  const codDisplay =
    Number(codAmount || 0) > 0
      ? formatCurrency(codAmount, settings.currencySymbol || "৳")
      : "৳0.00 (Prepaid / Free)";

  const contactLine = [
    settings.address,
    settings.phone ? `Phone: ${settings.phone}` : null,
    settings.email || smtp.user,
  ]
    .filter(Boolean)
    .join(" | ");

  const bodyHtml = `
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width: 620px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden;">
    <tr>
      <td style="background-color: ${BRAND_COLOR_HEX}; color: #ffffff; padding: 18px 24px;">
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
          <tr>
            <td style="width: 52px; vertical-align: middle;">
              <img src="cid:mentorship-logo" alt="${escapeHtml(companyName)}" width="42" height="42" style="display: block; border-radius: 8px; background: #ffffff; padding: 3px;" />
            </td>
            <td style="vertical-align: middle;">
              <h1 style="margin: 0; font-size: 19px; font-weight: 700;">${escapeHtml(companyName)}</h1>
              <p style="margin: 4px 0 0; font-size: 13px; color: #fce7f1;">Book Delivery &amp; Courier Tracking (${escapeHtml(invoiceNo)})</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding: 24px;">
        <p style="margin: 0 0 10px; font-size: 15px;">প্রিয় <strong>${escapeHtml(studentName)}</strong>,</p>
        <p style="margin: 0 0 18px; color: #334155; font-size: 14px; line-height: 1.6;">
          তোমার ডেলিভারি (<strong>${escapeHtml(bookTitle)}</strong>) <strong>${escapeHtml(courierName)}</strong>-এ পাঠানো হয়েছে! নিচে কুরিয়ারের ট্র্যাকিং তথ্য এবং ইনভয়েস সংযুক্ত করা হলো:
        </p>

        ${
          trackingUrl
            ? `<div style="margin: 0 0 20px; text-align: center;">
                <a href="${escapeHtml(trackingUrl)}" target="_blank" rel="noreferrer" style="display: inline-block; background-color: ${BRAND_COLOR_HEX}; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 14px; padding: 12px 24px; border-radius: 8px;">
                  অর্ডার ট্র্যাক করুন / Track Courier Delivery
                </a>
                <p style="margin: 8px 0 0; font-size: 12px; color: #64748b; word-break: break-all;">
                  Tracking Link: <a href="${escapeHtml(trackingUrl)}" style="color: ${BRAND_COLOR_HEX};">${escapeHtml(trackingUrl)}</a>
                </p>
              </div>`
            : ""
        }

        <table role="presentation" style="width: 100%; border-collapse: collapse; margin: 0 0 18px; font-size: 14px;">
          <tbody>
            <tr>
              <td style="padding: 9px 12px; border: 1px solid #e2e8f0; background: #f8fafc; color: #475569; width: 38%;">Courier Partner</td>
              <td style="padding: 9px 12px; border: 1px solid #e2e8f0; font-weight: 700;">${escapeHtml(courierName)}</td>
            </tr>
            <tr>
              <td style="padding: 9px 12px; border: 1px solid #e2e8f0; background: #f8fafc; color: #475569;">Tracking Code</td>
              <td style="padding: 9px 12px; border: 1px solid #e2e8f0; font-family: monospace; font-weight: 700; color: ${BRAND_COLOR_HEX};">${escapeHtml(trackingCode || consignmentId || "Pending")}</td>
            </tr>
            <tr>
              <td style="padding: 9px 12px; border: 1px solid #e2e8f0; background: #f8fafc; color: #475569;">Invoice Number</td>
              <td style="padding: 9px 12px; border: 1px solid #e2e8f0; font-family: monospace;">${escapeHtml(invoiceNo)}</td>
            </tr>
            <tr>
              <td style="padding: 9px 12px; border: 1px solid #e2e8f0; background: #f8fafc; color: #475569;">Book</td>
              <td style="padding: 9px 12px; border: 1px solid #e2e8f0;">${escapeHtml(bookTitle)} (${escapeHtml(scannedBarcode || bookLabel)})</td>
            </tr>
            <tr>
              <td style="padding: 9px 12px; border: 1px solid #e2e8f0; background: #f8fafc; color: #475569;">Delivery Address</td>
              <td style="padding: 9px 12px; border: 1px solid #e2e8f0;">${escapeHtml(recipientAddress)} (${escapeHtml(recipientPhone)})</td>
            </tr>
            <tr>
              <td style="padding: 9px 12px; border: 1px solid #e2e8f0; background: #fdf2f7; color: ${BRAND_COLOR_HEX}; font-weight: 700;">COD Amount</td>
              <td style="padding: 9px 12px; border: 1px solid #e2e8f0; background: #fdf2f7; color: ${BRAND_COLOR_HEX}; font-weight: 700;">${escapeHtml(codDisplay)}</td>
            </tr>
          </tbody>
        </table>

        <p style="margin: 20px 0 0; padding-top: 14px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b; line-height: 1.5;">
          Attachment: <strong>${escapeHtml(invoiceNo)}.pdf</strong><br />
          ${escapeHtml(contactLine)}<br />
          You received this delivery update because your book order is registered with ${escapeHtml(companyName)}.
        </p>
      </td>
    </tr>
  </table>`;

  const text = [
    `${companyName} - Book Delivery & Courier Tracking (${invoiceNo})`,
    ``,
    `প্রিয় ${studentName},`,
    `তোমার ডেলিভারি (${bookTitle}) ${courierName}-এ পাঠানো হয়েছে!`,
    ``,
    `Courier: ${courierName}`,
    `Tracking Code: ${trackingCode || consignmentId || "Pending"}`,
    trackingUrl ? `Tracking Link: ${trackingUrl}` : "",
    `Invoice No: ${invoiceNo}`,
    `Book: ${bookTitle} (${scannedBarcode || bookLabel})`,
    `Delivery Address: ${recipientAddress} (${recipientPhone})`,
    `COD Amount: ${codDisplay}`,
    ``,
    `Attached PDF Invoice: ${invoiceNo}.pdf`,
    contactLine,
  ]
    .filter(Boolean)
    .join("\n");

  const transporter = createTransporter(smtp);
  const info = await transporter.sendMail({
    from: { name: smtp.fromName, address: smtp.user },
    to: { name: studentName, address: recipientAddressEmail },
    replyTo,
    envelope: {
      from: smtp.user,
      to: recipientAddressEmail,
    },
    messageId: buildMessageId(smtp.user),
    subject,
    text,
    html: wrapHtmlDocument(subject, bodyHtml),
    attachments: [
      {
        filename: "logo.png",
        content: Buffer.from(BRAND_LOGO_BASE64, "base64"),
        cid: "mentorship-logo",
        contentType: "image/png",
        contentDisposition: "inline",
      },
      {
        filename: `${invoiceNo}.pdf`,
        content: pdfBuffer,
        contentType: "application/pdf",
      },
    ],
  });

  return {
    sent: true,
    recipient: recipientAddressEmail,
    messageId: info.messageId,
  };
}
