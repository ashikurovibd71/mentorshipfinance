"use client";

import * as React from "react";
import Image from "next/image";
import { CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import type { InviteRoleScope } from "@/lib/auth/invite";
import { todayIsoDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/form-controls";

export function EmployeeEnrollForm({
  token,
  roleScope,
  companyName = "Mentorship Finance",
}: {
  token: string;
  roleScope: InviteRoleScope;
  companyName?: string;
}) {
  const [name, setName] = React.useState("");
  const [roleType, setRoleType] = React.useState<"teacher" | "staff">(
    roleScope === "staff" ? "staff" : "teacher"
  );
  const [designation, setDesignation] = React.useState("");
  const [department, setDepartment] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [joiningDate, setJoiningDate] = React.useState(todayIsoDate());
  const [notes, setNotes] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [enrolled, setEnrolled] = React.useState<{
    employeeCode: string;
    name: string;
    roleType: string;
    designation: string;
  } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/public/enroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          name,
          roleType,
          designation,
          department: department || null,
          phone: phone || null,
          email: email || null,
          address: address || null,
          monthlySalary: "0.00",
          joiningDate: joiningDate || null,
          notes: notes || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        const msg = json.error || "Failed to submit registration";
        setErrorMsg(msg);
        toast.error(msg);
        return;
      }
      setEnrolled(json.employee);
      toast.success("Registration completed successfully!");
    } catch {
      setErrorMsg("Network error while submitting. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (enrolled) {
    return (
      <Card className="border-emerald-200 shadow-sm">
        <CardContent className="p-8 text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">
            Registration Complete!
          </h1>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Thank you, <strong>{enrolled.name}</strong>. Your profile has been enrolled in{" "}
            <strong>{companyName}</strong> ({enrolled.designation}).
          </p>
          <div className="inline-block rounded-lg border border-slate-200 bg-slate-50 px-5 py-3">
            <p className="text-xs uppercase tracking-wider text-slate-400">
              Assigned Employee / Teacher ID
            </p>
            <p className="mt-1 font-mono text-lg font-bold text-brand-800">
              {enrolled.employeeCode}
            </p>
          </div>
          <p className="text-xs text-slate-500">
            You may close this page now. Your profile is immediately available in the finance ledger.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-slate-200 shadow-sm">
      <CardHeader className="space-y-2">
        <div className="flex items-center gap-2.5">
          <Image
            src="/logo.png"
            alt={companyName}
            width={40}
            height={40}
            unoptimized
            className="h-10 w-10 shrink-0 rounded-lg object-contain bg-white border border-brand-200 p-0.5"
          />
          <div>
            <CardTitle className="text-xl">
              {roleScope === "teacher"
                ? "Teacher / Mentor Enrollment"
                : roleScope === "staff"
                  ? "Employee Enrollment"
                  : "Teacher & Employee Enrollment"}
            </CardTitle>
            <CardDescription>
              {companyName} &bull; Fill out your details to join the payroll &amp; payment ledger
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMsg ? (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
            >
              {errorMsg}
            </div>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <Label htmlFor="enr-name" step={1} required>Full Name</Label>
              <Input
                id="enr-name"
                required
                placeholder="e.g., John Doe"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="enr-role" step={2} required>Role Type</Label>
              <Select
                id="enr-role"
                value={roleType}
                disabled={roleScope !== "any"}
                onChange={(e) =>
                  setRoleType(e.target.value as "teacher" | "staff")
                }
              >
                <option value="teacher">Teacher / Mentor</option>
                <option value="staff">Employee / Staff</option>
              </Select>
            </div>

            <div>
              <Label htmlFor="enr-desig" step={3} required>Designation</Label>
              <Input
                id="enr-desig"
                required
                placeholder="e.g., Senior Math Instructor"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="enr-phone" step={4} required>Phone Number</Label>
              <Input
                id="enr-phone"
                required
                type="tel"
                placeholder="+880 1XXX-XXXXXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="enr-email" step={5}>Email Address</Label>
              <Input
                id="enr-email"
                type="email"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="enr-dept" step={6}>Department / Subject</Label>
              <Input
                id="enr-dept"
                placeholder="e.g., Physics / Operations"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="enr-join" step={7}>Joining Date</Label>
              <Input
                id="enr-join"
                type="date"
                value={joiningDate}
                onChange={(e) => setJoiningDate(e.target.value)}
              />
            </div>

            <div className="sm:col-span-2">
              <Label htmlFor="enr-addr" step={8}>Address</Label>
              <Textarea
                id="enr-addr"
                placeholder="Present address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>

            <div className="sm:col-span-2">
              <Label htmlFor="enr-notes" step={9}>
                Payment Details / Bank or Mobile Banking Info (Optional)
              </Label>
              <Textarea
                id="enr-notes"
                placeholder="e.g., Bank account number, branch, or bKash/Nagad number for receiving payments"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>

          <div className="pt-2">
            <Button type="submit" size="lg" className="w-full" disabled={submitting}>
              {submitting ? "Submitting Registration..." : "Complete Enrollment"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
