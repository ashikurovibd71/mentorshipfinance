"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  Copy,
  Edit3,
  ExternalLink,
  Link2,
  Plus,
  Receipt,
  Search,
  Trash2,
  UserPlus,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/money";
import {
  currentYearMonth,
  PAYMENT_METHOD_OPTIONS,
  todayIsoDate,
} from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/form-controls";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ModalDialog } from "@/components/ui/modal-dialog";
import type { AccountOption } from "@/components/transactions/transaction-form";

export interface EmployeeRow {
  id: string;
  employeeCode: string;
  name: string;
  roleType: "teacher" | "staff";
  designation: string;
  department: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  monthlySalary: string;
  joiningDate: string | null;
  status: "active" | "inactive";
  notes: string | null;
  totalPaid: string;
  paymentCount: number;
}

export interface EmployeePaymentRow {
  id: string;
  voucherNumber: string;
  employeeId: string;
  paymentMonth: string;
  paymentDate: string;
  amount: string;
  paymentMethod: string;
  purpose: string;
  description: string | null;
  accountId: string;
  employee?: {
    id: string;
    name: string;
    employeeCode: string;
    roleType: string;
    designation: string;
  } | null;
  account?: { id: string; name: string } | null;
}

export function LedgerManager({
  initialEmployees,
  accounts,
  currencySymbol = "৳",
}: {
  initialEmployees: EmployeeRow[];
  accounts: AccountOption[];
  currencySymbol?: string;
}) {
  const router = useRouter();
  const [employees, setEmployees] = React.useState<EmployeeRow[]>(initialEmployees);

  // Filters
  const [roleFilter, setRoleFilter] = React.useState<"all" | "teacher" | "staff">("all");
  const [search, setSearch] = React.useState("");

  // Modals
  const [empModalOpen, setEmpModalOpen] = React.useState(false);
  const [editingEmp, setEditingEmp] = React.useState<EmployeeRow | null>(null);
  const [payModalOpen, setPayModalOpen] = React.useState(false);
  const [deletingEmp, setDeletingEmp] = React.useState<EmployeeRow | null>(null);
  const [inviteModalOpen, setInviteModalOpen] = React.useState(false);
  const [inviteRoleScope, setInviteRoleScope] = React.useState<"any" | "teacher" | "staff">("any");
  const [inviteDays, setInviteDays] = React.useState("30");
  const [generatedUrl, setGeneratedUrl] = React.useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);

  // Employee form state
  const [empName, setEmpName] = React.useState("");
  const [empRoleType, setEmpRoleType] = React.useState<"teacher" | "staff">("teacher");
  const [empDesignation, setEmpDesignation] = React.useState("");
  const [empDepartment, setEmpDepartment] = React.useState("");
  const [empPhone, setEmpPhone] = React.useState("");
  const [empEmail, setEmpEmail] = React.useState("");
  const [empSalary, setEmpSalary] = React.useState("0.00");
  const [empJoiningDate, setEmpJoiningDate] = React.useState(todayIsoDate());
  const [empStatus, setEmpStatus] = React.useState<"active" | "inactive">("active");

  // Payment form state
  const [payEmpId, setPayEmpId] = React.useState(initialEmployees[0]?.id || "");
  const [payMonth, setPayMonth] = React.useState(currentYearMonth());
  const [payDate, setPayDate] = React.useState(todayIsoDate());
  const [payAmount, setPayAmount] = React.useState("");
  const [payMethod, setPayMethod] = React.useState("bank_transfer");
  const [payAccountId, setPayAccountId] = React.useState(accounts[0]?.id || "");
  const [paySendEmail, setPaySendEmail] = React.useState(true);
  const [payPurpose, setPayPurpose] = React.useState("Monthly Honorarium / Salary");
  const [payDesc, setPayDesc] = React.useState("");

  const refreshData = React.useCallback(async () => {
    const empParams = new URLSearchParams();
    if (roleFilter !== "all") empParams.set("roleType", roleFilter);
    if (search.trim()) empParams.set("search", search.trim());

    const eRes = await fetch(`/api/employees?${empParams.toString()}`);
    if (eRes.ok) {
      const ej = await eRes.json();
      setEmployees(ej.employees || []);
    }
  }, [roleFilter, search]);

  function openNewEmployee() {
    setEditingEmp(null);
    setEmpName("");
    setEmpRoleType("teacher");
    setEmpDesignation("");
    setEmpDepartment("");
    setEmpPhone("");
    setEmpEmail("");
    setEmpSalary("0.00");
    setEmpJoiningDate(todayIsoDate());
    setEmpStatus("active");
    setEmpModalOpen(true);
  }

  function openEditEmployee(emp: EmployeeRow) {
    setEditingEmp(emp);
    setEmpName(emp.name);
    setEmpRoleType(emp.roleType);
    setEmpDesignation(emp.designation);
    setEmpDepartment(emp.department || "");
    setEmpPhone(emp.phone || "");
    setEmpEmail(emp.email || "");
    setEmpSalary(emp.monthlySalary);
    setEmpJoiningDate(emp.joiningDate || "");
    setEmpStatus(emp.status);
    setEmpModalOpen(true);
  }

  function openRecordPayment(presetEmployee?: EmployeeRow) {
    const target = presetEmployee || employees[0];
    setPayEmpId(target?.id || "");
    setPayAmount(
      target && Number(target.monthlySalary) > 0 ? target.monthlySalary : ""
    );
    setPayMonth(currentYearMonth());
    setPayDate(todayIsoDate());
    setPayMethod("bank_transfer");
    setPayAccountId(accounts[0]?.id || "");
    setPayPurpose(
      target?.roleType === "teacher"
        ? "Teacher Honorarium / Class Payment"
        : "Monthly Staff Salary"
    );
    setPayDesc("");
    setPaySendEmail(true);
    setPayModalOpen(true);
  }

  async function handleSaveEmployee(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const url = editingEmp
        ? `/api/employees/${editingEmp.id}`
        : "/api/employees";
      const method = editingEmp ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: empName,
          roleType: empRoleType,
          designation: empDesignation,
          department: empDepartment || null,
          phone: empPhone || null,
          email: empEmail || null,
          monthlySalary: empSalary || "0.00",
          joiningDate: empJoiningDate || null,
          status: empStatus,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to save profile");
        return;
      }
      toast.success(editingEmp ? "Profile updated" : "Profile added");
      setEmpModalOpen(false);
      await refreshData();
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/employee-payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: payEmpId,
          paymentMonth: payMonth,
          paymentDate: payDate,
          amount: payAmount,
          paymentMethod: payMethod,
          accountId: payAccountId,
          purpose: payPurpose,
          description: payDesc || null,
          sendEmail: paySendEmail,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Payment failed");
        return;
      }
      if (json.emailResult?.sent) {
        toast.success(
          `Payment recorded & PDF invoice emailed to ${json.emailResult.recipient}`
        );
      } else if (
        paySendEmail &&
        json.emailResult &&
        !json.emailResult.skipped &&
        json.emailResult.reason
      ) {
        toast.warning(
          `Payment recorded, but email failed: ${json.emailResult.reason}`
        );
      } else {
        toast.success("Payment recorded and debit ledger updated");
      }
      setPayModalOpen(false);
      await refreshData();
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteEmployee() {
    if (!deletingEmp) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/employees/${deletingEmp.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to delete profile");
        return;
      }
      toast.success("Profile deleted");
      setDeletingEmp(null);
      await refreshData();
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGenerateInviteLink(
    scope = inviteRoleScope,
    days = Number(inviteDays) || 30
  ) {
    setSubmitting(true);
    setCopiedInvite(false);
    try {
      const res = await fetch("/api/employees/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roleScope: scope, expiresInDays: days }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to generate registration link");
        return;
      }
      setGeneratedUrl(json.enrollUrl);
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(json.enrollUrl).catch(() => undefined);
        setCopiedInvite(true);
        toast.success("Registration link generated & copied to clipboard");
      } else {
        toast.success("Registration link generated");
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCopyInvite() {
    if (!generatedUrl) return;
    await navigator.clipboard.writeText(generatedUrl);
    setCopiedInvite(true);
    toast.success("Link copied to clipboard");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Teacher &amp; Employee Ledger
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Manage instructors and staff profiles, record monthly payments, and print payment vouchers.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link href="/payments">
            <Button type="button" variant="outline">
              <Receipt className="h-4 w-4 text-slate-600" aria-hidden="true" />
              Payment History
            </Button>
          </Link>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setInviteModalOpen(true);
              if (!generatedUrl) {
                void handleGenerateInviteLink("any", 30);
              }
            }}
          >
            <Link2 className="h-4 w-4 text-brand-700" aria-hidden="true" />
            Registration Link
          </Button>
          <Button type="button" variant="outline" onClick={openNewEmployee}>
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            Add Teacher / Employee
          </Button>
          <Button
            type="button"
            onClick={() => openRecordPayment()}
            disabled={employees.length === 0}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Record Payment
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <search>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void refreshData();
              }}
              className="grid grid-cols-1 gap-3 sm:grid-cols-3 items-end"
            >
              <div className="min-w-0">
                <Label htmlFor="led-search" className="text-xs">Search</Label>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <Input
                    id="led-search"
                    type="search"
                    placeholder="Name, code, designation..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </div>
              <div className="min-w-0">
                <Label htmlFor="led-role" className="text-xs">Role Type</Label>
                <Select
                  id="led-role"
                  value={roleFilter}
                  onChange={(e) =>
                    setRoleFilter(e.target.value as "all" | "teacher" | "staff")
                  }
                >
                  <option value="all">All Teachers &amp; Staff</option>
                  <option value="teacher">Teachers / Mentors</option>
                  <option value="staff">Employees / Staff</option>
                </Select>
              </div>
              <div className="flex justify-end sm:justify-start min-w-0">
                <Button type="submit" className="w-full sm:w-auto">
                  Apply Filters
                </Button>
              </div>
            </form>
          </search>
        </CardContent>
      </Card>

      {/* Profiles Directory */}
      <Card>
        <CardHeader>
          <CardTitle>Teachers &amp; Employees ({employees.length})</CardTitle>
          <CardDescription>
            Click &ldquo;View Ledger&rdquo; on any person to inspect or print their individual payment statement
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {employees.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="No teacher or employee profiles yet"
                description="Add a teacher or staff member first before recording salary or honorarium payments."
                action={
                  <Button type="button" size="sm" onClick={openNewEmployee}>
                    <UserPlus className="h-4 w-4" aria-hidden="true" />
                    Add First Profile
                  </Button>
                }
              />
            </div>
          ) : (
            <div
              className="table-wrapper"
              tabIndex={0}
              role="region"
              aria-label="Teacher and employee profiles"
            >
              <table className="w-full text-sm text-left border-collapse">
                <caption className="visually-hidden">
                  Teacher and employee profiles
                </caption>
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-medium">Name &amp; Code</th>
                    <th scope="col" className="px-4 py-3 font-medium">Role &amp; Designation</th>
                    <th scope="col" className="px-4 py-3 font-medium">Contact</th>
                    <th scope="col" className="px-4 py-3 font-medium text-right">Base Salary</th>
                    <th scope="col" className="px-4 py-3 font-medium text-right">Total Paid</th>
                    <th scope="col" className="px-4 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {employees.map((emp) => (
                    <tr key={emp.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-slate-900">{emp.name}</p>
                        <p className="font-mono text-xs text-slate-500">
                          {emp.employeeCode}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-1.5">
                          <Badge variant={emp.roleType === "teacher" ? "teal" : "default"}>
                            {emp.roleType === "teacher" ? "Teacher" : "Staff"}
                          </Badge>
                          <span className="text-slate-700">{emp.designation}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-slate-600 text-xs">
                        <p>{emp.phone || "-"}</p>
                        <p className="text-slate-400">{emp.email || ""}</p>
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums text-slate-700">
                        {formatCurrency(emp.monthlySalary, currencySymbol)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-slate-900">
                        {formatCurrency(emp.totalPaid, currencySymbol)}
                        <span className="block text-[11px] font-normal text-slate-500">
                          {emp.paymentCount} payments
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => openRecordPayment(emp)}
                          >
                            <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
                            Pay
                          </Button>
                          <Link href={`/ledger/${emp.id}`}>
                            <Button type="button" size="sm" variant="secondary">
                              Ledger
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                          </Link>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            aria-label={`Edit ${emp.name}`}
                            onClick={() => openEditEmployee(emp)}
                          >
                            <Edit3 className="h-4 w-4 text-slate-500" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            aria-label={`Delete ${emp.name}`}
                            onClick={() => setDeletingEmp(emp)}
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

      {/* Add / Edit Employee Modal */}
      <ModalDialog
        open={empModalOpen}
        title={editingEmp ? "Edit Profile" : "Add Teacher or Employee"}
        onClose={() => setEmpModalOpen(false)}
      >
        <form onSubmit={handleSaveEmployee} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <Label htmlFor="emp-name" step={1} required>Full Name</Label>
              <Input
                id="emp-name"
                required
                placeholder="e.g., John Doe"
                value={empName}
                onChange={(e) => setEmpName(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="emp-role" step={2} required>Profile Type</Label>
              <Select
                id="emp-role"
                value={empRoleType}
                onChange={(e) => setEmpRoleType(e.target.value as "teacher" | "staff")}
              >
                <option value="teacher">Teacher / Mentor</option>
                <option value="staff">Employee / Staff</option>
              </Select>
            </div>

            <div>
              <Label htmlFor="emp-desig" step={3} required>Designation</Label>
              <Input
                id="emp-desig"
                required
                placeholder="e.g., Senior Instructor"
                value={empDesignation}
                onChange={(e) => setEmpDesignation(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="emp-phone" step={4}>Phone</Label>
              <Input
                id="emp-phone"
                placeholder="+880..."
                value={empPhone}
                onChange={(e) => setEmpPhone(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="emp-email" step={5}>Email</Label>
              <Input
                id="emp-email"
                type="email"
                value={empEmail}
                onChange={(e) => setEmpEmail(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="emp-salary" step={6}>Default Monthly Salary / Fee</Label>
              <Input
                id="emp-salary"
                inputMode="decimal"
                value={empSalary}
                onChange={(e) => setEmpSalary(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="emp-join" step={7}>Joining Date</Label>
              <Input
                id="emp-join"
                type="date"
                value={empJoiningDate}
                onChange={(e) => setEmpJoiningDate(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="emp-dept" step={8}>Department</Label>
              <Input
                id="emp-dept"
                value={empDepartment}
                onChange={(e) => setEmpDepartment(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="emp-status" step={9}>Status</Label>
              <Select
                id="emp-status"
                value={empStatus}
                onChange={(e) => setEmpStatus(e.target.value as "active" | "inactive")}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </Select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setEmpModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Saving..." : "Save Profile"}
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Record Payment Modal */}
      <ModalDialog
        open={payModalOpen}
        title="Record Teacher / Employee Payment"
        description="Saving automatically updates the linked debit ledger and reconciles your Bank or Cash account balance."
        onClose={() => setPayModalOpen(false)}
      >
        <form onSubmit={handleRecordPayment} className="space-y-4">
          <div>
            <Label htmlFor="pay-emp" step={1} required>Teacher / Employee</Label>
            <Select
              id="pay-emp"
              required
              value={payEmpId}
              onChange={(e) => setPayEmpId(e.target.value)}
            >
              <option value="">Select person</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name} — {emp.designation} ({emp.roleType})
                </option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="pay-month" step={2} required>Payment Month</Label>
              <Input
                id="pay-month"
                required
                type="month"
                value={payMonth}
                onChange={(e) => setPayMonth(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="pay-date" step={3} required>Payment Date</Label>
              <Input
                id="pay-date"
                required
                type="date"
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="pay-amt" step={4} required>Amount</Label>
              <Input
                id="pay-amt"
                required
                inputMode="decimal"
                placeholder="15000.00"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="pay-method" step={5} required>Payment Method</Label>
              <Select
                id="pay-method"
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value)}
              >
                {PAYMENT_METHOD_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div>
            <Label htmlFor="pay-acc" step={6} required>Source Account (Bank / Cash)</Label>
            <Select
              id="pay-acc"
              required
              value={payAccountId}
              onChange={(e) => setPayAccountId(e.target.value)}
            >
              <option value="">Select account</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({formatCurrency(a.currentBalance, currencySymbol)})
                </option>
              ))}
            </Select>
          </div>

          <div>
            <Label htmlFor="pay-purpose" step={7} required>Payment Purpose</Label>
            <Input
              id="pay-purpose"
              required
              value={payPurpose}
              onChange={(e) => setPayPurpose(e.target.value)}
            />
          </div>

          <div>
            <Label htmlFor="pay-desc" step={8}>Description</Label>
            <Textarea
              id="pay-desc"
              value={payDesc}
              onChange={(e) => setPayDesc(e.target.value)}
            />
          </div>

          {(() => {
            const selectedEmp = employees.find((item) => item.id === payEmpId);
            return (
              <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
                <input
                  id="pay-send-email"
                  type="checkbox"
                  checked={Boolean(selectedEmp?.email) && paySendEmail}
                  disabled={!selectedEmp?.email}
                  onChange={(e) => setPaySendEmail(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-brand-700"
                />
                <label htmlFor="pay-send-email" className="text-xs text-slate-700">
                  <strong>Send Invoice PDF via Email</strong>
                  <span className="block text-slate-500">
                    {selectedEmp?.email
                      ? `Emails ${selectedEmp.email} automatically with the A4 PDF invoice attached.`
                      : "Selected teacher/employee does not have an email address."}
                  </span>
                </label>
              </div>
            );
          })()}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setPayModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Saving..." : "Confirm Payment"}
            </Button>
          </div>
        </form>
      </ModalDialog>

      <ModalDialog
        open={inviteModalOpen}
        title="Share Teacher / Employee Registration Link"
        description="Send this secure link to teachers or employees so they can enroll themselves directly into your ledger."
        onClose={() => setInviteModalOpen(false)}
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="inv-scope">Who can register?</Label>
              <Select
                id="inv-scope"
                value={inviteRoleScope}
                onChange={(e) => {
                  const next = e.target.value as "any" | "teacher" | "staff";
                  setInviteRoleScope(next);
                  void handleGenerateInviteLink(next, Number(inviteDays) || 30);
                }}
              >
                <option value="any">Teachers &amp; Staff (Choose on form)</option>
                <option value="teacher">Teachers / Mentors Only</option>
                <option value="staff">Employees / Staff Only</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="inv-days">Link Validity</Label>
              <Select
                id="inv-days"
                value={inviteDays}
                onChange={(e) => {
                  const next = e.target.value;
                  setInviteDays(next);
                  void handleGenerateInviteLink(inviteRoleScope, Number(next) || 30);
                }}
              >
                <option value="7">7 Days</option>
                <option value="30">30 Days</option>
                <option value="90">90 Days</option>
              </Select>
            </div>
          </div>

          {generatedUrl ? (
            <div className="space-y-2">
              <Label htmlFor="inv-url">Shareable Enrollment URL</Label>
              <div className="flex gap-2">
                <Input
                  id="inv-url"
                  readOnly
                  value={generatedUrl}
                  onFocus={(e) => e.currentTarget.select()}
                  className="font-mono text-xs bg-slate-50"
                />
                <Button type="button" variant="secondary" onClick={() => void handleCopyInvite()}>
                  {copiedInvite ? (
                    <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <Copy className="h-4 w-4" aria-hidden="true" />
                  )}
                  {copiedInvite ? "Copied" : "Copy"}
                </Button>
              </div>
              <div className="flex items-center justify-between pt-1">
                <a
                  href={generatedUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-700 hover:underline"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  Open Registration Form
                </a>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={submitting}
                  onClick={() => void handleGenerateInviteLink()}
                >
                  Regenerate Link
                </Button>
              </div>
            </div>
          ) : (
            <Button
              type="button"
              disabled={submitting}
              onClick={() => void handleGenerateInviteLink()}
              className="w-full"
            >
              {submitting ? "Generating..." : "Generate Registration Link"}
            </Button>
          )}
        </div>
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(deletingEmp)}
        title="Delete Teacher / Employee Profile?"
        description={
          deletingEmp
            ? `Are you sure you want to delete "${deletingEmp.name}" (${deletingEmp.employeeCode})? Profiles with active payment history cannot be deleted until payments are reversed.`
            : ""
        }
        confirmLabel="Yes, Delete Profile"
        isLoading={submitting}
        onCancel={() => setDeletingEmp(null)}
        onConfirm={handleDeleteEmployee}
      />
    </div>
  );
}
