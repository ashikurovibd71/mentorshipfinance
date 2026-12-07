"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Download,
  Edit3,
  FileText,
  Mail,
  Plus,
  Printer,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/money";
import {
  currentYearMonth,
  formatDateDisplay,
  formatMonthDisplay,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHOD_OPTIONS,
  todayIsoDate,
} from "@/lib/utils";
import {
  downloadEmployeePaymentVoucherPdf,
  downloadTableReportPdf,
} from "@/lib/pdf/voucher-pdf";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/form-controls";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ModalDialog } from "@/components/ui/modal-dialog";
import {
  VoucherPreviewModal,
  type PrintableDocument,
} from "@/components/transactions/voucher-preview-modal";
import type { AccountOption } from "@/components/transactions/transaction-form";
import type { EmployeePaymentRow, EmployeeRow } from "./ledger-manager";

export function EmployeeLedgerDetailClient({
  initialEmployee,
  initialPayments,
  initialTotalPaid,
  accounts,
  currencySymbol = "৳",
}: {
  initialEmployee: EmployeeRow;
  initialPayments: EmployeePaymentRow[];
  initialTotalPaid: string;
  accounts: AccountOption[];
  currencySymbol?: string;
}) {
  const router = useRouter();
  const [employee, setEmployee] = React.useState(initialEmployee);
  const [payments, setPayments] = React.useState(initialPayments);
  const [totalPaid, setTotalPaid] = React.useState(initialTotalPaid);
  const [monthFilter, setMonthFilter] = React.useState("");
  const [previewDoc, setPreviewDoc] = React.useState<PrintableDocument | null>(null);

  // Modals
  const [empEditOpen, setEmpEditOpen] = React.useState(false);
  const [empDeleteOpen, setEmpDeleteOpen] = React.useState(false);
  const [payModalOpen, setPayModalOpen] = React.useState(false);
  const [editingPayment, setEditingPayment] = React.useState<EmployeePaymentRow | null>(null);
  const [deletingPayment, setDeletingPayment] = React.useState<EmployeePaymentRow | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  // Employee Edit State
  const [empName, setEmpName] = React.useState(employee.name);
  const [empRoleType, setEmpRoleType] = React.useState<"teacher" | "staff">(employee.roleType);
  const [empDesignation, setEmpDesignation] = React.useState(employee.designation);
  const [empPhone, setEmpPhone] = React.useState(employee.phone || "");
  const [empEmail, setEmpEmail] = React.useState(employee.email || "");
  const [empSalary, setEmpSalary] = React.useState(employee.monthlySalary);
  const [empStatus, setEmpStatus] = React.useState<"active" | "inactive">(employee.status);

  // Payment Form State
  const [payMonth, setPayMonth] = React.useState(currentYearMonth());
  const [payDate, setPayDate] = React.useState(todayIsoDate());
  const [payAmount, setPayAmount] = React.useState("");
  const [payMethod, setPayMethod] = React.useState("bank_transfer");
  const [payAccountId, setPayAccountId] = React.useState(accounts[0]?.id || "");
  const [payPurpose, setPayPurpose] = React.useState("Monthly Payment");
  const [payDesc, setPayDesc] = React.useState("");
  const [paySendEmail, setPaySendEmail] = React.useState(Boolean(employee.email));
  const [emailingId, setEmailingId] = React.useState<string | null>(null);

  async function applyMonth(m: string) {
    setMonthFilter(m);
    const params = new URLSearchParams();
    if (m) params.set("paymentMonth", m);
    const res = await fetch(`/api/employees/${employee.id}?${params.toString()}`);
    if (res.ok) {
      const json = await res.json();
      if (json.employee) setEmployee(json.employee);
      setPayments(json.payments || []);
      setTotalPaid(json.totalPaid || "0.00");
    }
  }

  function openNewPayment() {
    setEditingPayment(null);
    setPayMonth(currentYearMonth());
    setPayDate(todayIsoDate());
    setPayAmount(Number(employee.monthlySalary) > 0 ? employee.monthlySalary : "");
    setPayMethod("bank_transfer");
    setPayAccountId(accounts[0]?.id || "");
    setPayPurpose(
      employee.roleType === "teacher" ? "Teacher Honorarium" : "Monthly Staff Salary"
    );
    setPayDesc("");
    setPaySendEmail(Boolean(employee.email));
    setPayModalOpen(true);
  }

  function openEditPayment(p: EmployeePaymentRow) {
    setEditingPayment(p);
    setPayMonth(p.paymentMonth);
    setPayDate(p.paymentDate);
    setPayAmount(p.amount);
    setPayMethod(p.paymentMethod);
    setPayAccountId(p.accountId || p.account?.id || accounts[0]?.id || "");
    setPayPurpose(p.purpose);
    setPayDesc(p.description || "");
    setPayModalOpen(true);
  }

  async function handleSaveEmployee(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch(`/api/employees/${employee.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: empName,
          roleType: empRoleType,
          designation: empDesignation,
          phone: empPhone || null,
          email: empEmail || null,
          monthlySalary: empSalary || "0.00",
          status: empStatus,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to update profile");
        return;
      }
      toast.success("Profile updated");
      setEmpEditOpen(false);
      await applyMonth(monthFilter);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteEmployee() {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/employees/${employee.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to delete profile");
        return;
      }
      toast.success("Profile deleted");
      router.push("/ledger");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSavePayment(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const url = editingPayment
        ? `/api/employee-payments/${editingPayment.id}`
        : "/api/employee-payments";
      const method = editingPayment ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: employee.id,
          paymentMonth: payMonth,
          paymentDate: payDate,
          amount: payAmount,
          paymentMethod: payMethod,
          accountId: payAccountId,
          purpose: payPurpose,
          description: payDesc || null,
          sendEmail: editingPayment ? false : paySendEmail,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Payment failed");
        return;
      }
      if (!editingPayment && json.emailResult?.sent) {
        toast.success(
          `Payment recorded & PDF invoice emailed to ${json.emailResult.recipient}`
        );
      } else if (
        !editingPayment &&
        paySendEmail &&
        json.emailResult &&
        !json.emailResult.skipped &&
        json.emailResult.reason
      ) {
        toast.warning(`Payment recorded, but email failed: ${json.emailResult.reason}`);
      } else {
        toast.success(editingPayment ? "Payment updated" : "Payment recorded");
      }
      setPayModalOpen(false);
      setEditingPayment(null);
      await applyMonth(monthFilter);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSendInvoiceEmail(p: EmployeePaymentRow) {
    setEmailingId(p.id);
    try {
      const res = await fetch(`/api/employee-payments/${p.id}/email`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to send invoice email");
        return;
      }
      toast.success(`Invoice PDF emailed to ${json.result?.recipient || employee.email}`);
    } finally {
      setEmailingId(null);
    }
  }

  async function handleDeletePayment() {
    if (!deletingPayment) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/employee-payments/${deletingPayment.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to reverse payment");
        return;
      }
      toast.success("Payment reversed and account balance restored");
      setDeletingPayment(null);
      await applyMonth(monthFilter);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/ledger"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Ledger &amp; Staff
        </Link>

        <div className="flex flex-wrap items-end gap-2">
          <div>
            <Label htmlFor="emp-ledger-month" className="text-xs">
              Filter by Month
            </Label>
            <Input
              id="emp-ledger-month"
              type="month"
              value={monthFilter}
              onChange={(e) => void applyMonth(e.target.value)}
              className="h-9 w-40 text-xs"
            />
          </div>
          <Button type="button" size="sm" onClick={openNewPayment}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Record Payment
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4" aria-hidden="true" />
            Print Statement
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              downloadTableReportPdf({
                title: `Ledger Statement - ${employee.name}`,
                subtitle: `${employee.designation} (${employee.employeeCode})`,
                summaryLines: [
                  ["Name", employee.name],
                  ["Role / Designation", `${employee.roleType.toUpperCase()} - ${employee.designation}`],
                  ["Total Payments Shown", formatCurrency(totalPaid, "BDT ")],
                ],
                columns: ["Date", "Voucher", "Month", "Purpose", "Method", "Account", "Amount"],
                rows: payments.map((p) => [
                  formatDateDisplay(p.paymentDate),
                  p.voucherNumber,
                  formatMonthDisplay(p.paymentMonth),
                  p.purpose,
                  PAYMENT_METHOD_LABELS[p.paymentMethod] || p.paymentMethod,
                  p.account?.name || "-",
                  formatCurrency(p.amount, "BDT "),
                ]),
                filename: `ledger-${employee.employeeCode}`,
              })
            }
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            PDF
          </Button>
          <Button type="button" variant="secondary" size="sm" onClick={() => setEmpEditOpen(true)}>
            <Edit3 className="h-4 w-4" aria-hidden="true" />
            Edit Profile
          </Button>
          <Button type="button" variant="destructive" size="sm" onClick={() => setEmpDeleteOpen(true)}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Delete
          </Button>
        </div>
      </div>

      <Card className="print-container">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <CardTitle className="text-xl">{employee.name}</CardTitle>
              <Badge variant={employee.roleType === "teacher" ? "teal" : "default"}>
                {employee.roleType === "teacher" ? "Teacher" : "Staff"}
              </Badge>
            </div>
            <CardDescription className="mt-1">
              {employee.designation} &bull; Code: {employee.employeeCode}
              {employee.phone ? ` • ${employee.phone}` : ""}
              {employee.email ? ` • ${employee.email}` : ""}
            </CardDescription>
          </div>
          <div className="sm:text-right">
            <p className="text-xs text-slate-500">Total Paid (Filtered)</p>
            <p className="text-2xl font-bold text-slate-900 tabular-nums">
              {formatCurrency(totalPaid, currencySymbol)}
            </p>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {payments.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="No payments found"
                description="No payment records exist for this person in the selected filter."
              />
            </div>
          ) : (
            <div
              className="table-wrapper"
              tabIndex={0}
              role="region"
              aria-label="Individual ledger statement"
            >
              <table className="w-full text-sm text-left border-collapse">
                <caption className="visually-hidden">
                  Individual payment statement for {employee.name}
                </caption>
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-medium">Payment Date</th>
                    <th scope="col" className="px-4 py-3 font-medium">Voucher No</th>
                    <th scope="col" className="px-4 py-3 font-medium">Month</th>
                    <th scope="col" className="px-4 py-3 font-medium">Purpose &amp; Notes</th>
                    <th scope="col" className="px-4 py-3 font-medium">Method &amp; Account</th>
                    <th scope="col" className="px-4 py-3 font-medium text-right">Amount</th>
                    <th scope="col" className="no-print px-4 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payments.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5 whitespace-nowrap text-slate-600">
                        {formatDateDisplay(p.paymentDate)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap font-mono text-xs text-slate-500">
                        {p.voucherNumber}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap font-medium text-slate-800">
                        {formatMonthDisplay(p.paymentMonth)}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-slate-900">{p.purpose}</p>
                        {p.description ? (
                          <p className="text-xs text-slate-500">{p.description}</p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-slate-600">
                        <p>{PAYMENT_METHOD_LABELS[p.paymentMethod] || p.paymentMethod}</p>
                        <p className="text-xs text-slate-400">{p.account?.name || "-"}</p>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-right font-semibold tabular-nums text-slate-900">
                        {formatCurrency(p.amount, currencySymbol)}
                      </td>
                      <td className="no-print px-4 py-3.5 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Print preview voucher ${p.voucherNumber}`}
                            onClick={() =>
                              setPreviewDoc({
                                docKind: "employee_payment",
                                voucherNumber: p.voucherNumber,
                                employeeName: employee.name,
                                employeeCode: employee.employeeCode,
                                roleType: employee.roleType,
                                designation: employee.designation,
                                paymentMonth: p.paymentMonth,
                                paymentDate: p.paymentDate,
                                amount: p.amount,
                                paymentMethod: p.paymentMethod,
                                accountName: p.account?.name || "-",
                                purpose: p.purpose,
                                description: p.description,
                              })
                            }
                          >
                            <FileText className="h-4 w-4 text-slate-600" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Download voucher ${p.voucherNumber}`}
                            onClick={() =>
                              downloadEmployeePaymentVoucherPdf({
                                voucherNumber: p.voucherNumber,
                                employeeName: employee.name,
                                employeeCode: employee.employeeCode,
                                roleType: employee.roleType,
                                designation: employee.designation,
                                paymentMonth: p.paymentMonth,
                                paymentDate: p.paymentDate,
                                amount: p.amount,
                                paymentMethod: p.paymentMethod,
                                accountName: p.account?.name || "-",
                                purpose: p.purpose,
                                description: p.description,
                              })
                            }
                          >
                            <Download className="h-4 w-4 text-brand-700" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            title={
                              employee.email
                                ? `Email PDF invoice to ${employee.email}`
                                : "Add email to employee profile first"
                            }
                            aria-label={`Email invoice ${p.voucherNumber}`}
                            disabled={emailingId === p.id}
                            onClick={() => handleSendInvoiceEmail(p)}
                          >
                            <Mail
                              className={`h-4 w-4 ${
                                emailingId === p.id
                                  ? "animate-pulse text-slate-400"
                                  : "text-indigo-600"
                              }`}
                              aria-hidden="true"
                            />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Edit payment ${p.voucherNumber}`}
                            onClick={() => openEditPayment(p)}
                          >
                            <Edit3 className="h-4 w-4 text-slate-600" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Delete payment ${p.voucherNumber}`}
                            onClick={() => setDeletingPayment(p)}
                          >
                            <Trash2 className="h-4 w-4 text-rose-600" aria-hidden="true" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit Profile Modal */}
      <ModalDialog open={empEditOpen} title="Edit Profile" onClose={() => setEmpEditOpen(false)}>
        <form onSubmit={handleSaveEmployee} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <Label htmlFor="ed-emp-name" step={1} required>Full Name</Label>
              <Input id="ed-emp-name" required value={empName} onChange={(e) => setEmpName(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="ed-emp-role" step={2} required>Type</Label>
              <Select
                id="ed-emp-role"
                value={empRoleType}
                onChange={(e) => setEmpRoleType(e.target.value as "teacher" | "staff")}
              >
                <option value="teacher">Teacher / Mentor</option>
                <option value="staff">Employee / Staff</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="ed-emp-desig" step={3} required>Designation</Label>
              <Input id="ed-emp-desig" required value={empDesignation} onChange={(e) => setEmpDesignation(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="ed-emp-phone" step={4}>Phone</Label>
              <Input id="ed-emp-phone" value={empPhone} onChange={(e) => setEmpPhone(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="ed-emp-email" step={5}>Email</Label>
              <Input id="ed-emp-email" type="email" value={empEmail} onChange={(e) => setEmpEmail(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="ed-emp-sal" step={6}>Monthly Salary / Fee</Label>
              <Input id="ed-emp-sal" inputMode="decimal" value={empSalary} onChange={(e) => setEmpSalary(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="ed-emp-stat" step={7}>Status</Label>
              <Select id="ed-emp-stat" value={empStatus} onChange={(e) => setEmpStatus(e.target.value as "active" | "inactive")}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </Select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setEmpEditOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={submitting}>{submitting ? "Saving..." : "Save Changes"}</Button>
          </div>
        </form>
      </ModalDialog>

      {/* Record / Edit Payment Modal */}
      <ModalDialog
        open={payModalOpen}
        title={editingPayment ? "Edit Payment" : "Record Payment"}
        description="Updates linked expense and reconciles Bank/Cash account balance."
        onClose={() => setPayModalOpen(false)}
      >
        <form onSubmit={handleSavePayment} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="dp-month" step={1} required>Payment Month</Label>
              <Input id="dp-month" required type="month" value={payMonth} onChange={(e) => setPayMonth(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="dp-date" step={2} required>Payment Date</Label>
              <Input id="dp-date" required type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="dp-amt" step={3} required>Amount</Label>
              <Input id="dp-amt" required inputMode="decimal" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="dp-method" step={4} required>Method</Label>
              <Select id="dp-method" value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
                {PAYMENT_METHOD_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </Select>
            </div>
          </div>
          <div>
            <Label htmlFor="dp-acc" step={5} required>Source Account</Label>
            <Select id="dp-acc" required value={payAccountId} onChange={(e) => setPayAccountId(e.target.value)}>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="dp-purpose" step={6} required>Purpose</Label>
            <Input id="dp-purpose" required value={payPurpose} onChange={(e) => setPayPurpose(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="dp-desc" step={7}>Description</Label>
            <Textarea id="dp-desc" value={payDesc} onChange={(e) => setPayDesc(e.target.value)} />
          </div>
          {!editingPayment ? (
            <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
              <input
                id="dp-send-email"
                type="checkbox"
                checked={paySendEmail}
                disabled={!employee.email}
                onChange={(e) => setPaySendEmail(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-brand-700"
              />
              <label htmlFor="dp-send-email" className="text-xs text-slate-700">
                <strong>Send Invoice PDF via Email</strong>
                <span className="block text-slate-500">
                  {employee.email
                    ? `Emails ${employee.email} automatically with the A4 PDF invoice attached.`
                    : "No email address on this employee profile."}
                </span>
              </label>
            </div>
          ) : null}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setPayModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={submitting}>{submitting ? "Saving..." : "Save Payment"}</Button>
          </div>
        </form>
      </ModalDialog>

      <VoucherPreviewModal
        voucher={previewDoc}
        currencySymbol={currencySymbol}
        onClose={() => setPreviewDoc(null)}
      />

      <ConfirmDialog
        open={empDeleteOpen}
        title="Delete Teacher / Employee Profile?"
        description={`Are you sure you want to delete "${employee.name}"? Profiles with active payment history cannot be deleted until payments are reversed.`}
        confirmLabel="Yes, Delete Profile"
        isLoading={submitting}
        onCancel={() => setEmpDeleteOpen(false)}
        onConfirm={handleDeleteEmployee}
      />

      <ConfirmDialog
        open={Boolean(deletingPayment)}
        title="Reverse & Delete Payment?"
        description={
          deletingPayment
            ? `Delete voucher ${deletingPayment.voucherNumber} (${formatCurrency(deletingPayment.amount, currencySymbol)}) and restore account balance?`
            : ""
        }
        confirmLabel="Reverse Payment"
        isLoading={submitting}
        onCancel={() => setDeletingPayment(null)}
        onConfirm={handleDeletePayment}
      />
    </div>
  );
}
