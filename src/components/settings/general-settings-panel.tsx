"use client";

import * as React from "react";
import { Building2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/form-controls";
import type { SettingsData } from "./settings-types";

const MONTH_OPTIONS = [
  { value: 1, label: "January" },
  { value: 2, label: "February" },
  { value: 3, label: "March" },
  { value: 4, label: "April" },
  { value: 5, label: "May" },
  { value: 6, label: "June" },
  { value: 7, label: "July (Bangladesh Fiscal Year)" },
  { value: 8, label: "August" },
  { value: 9, label: "September" },
  { value: 10, label: "October" },
  { value: 11, label: "November" },
  { value: 12, label: "December" },
];

export function GeneralSettingsPanel({
  settings,
  savingSettings,
  onChange,
  onSubmit,
}: {
  settings: SettingsData;
  savingSettings: boolean;
  onChange: (next: SettingsData) => void;
  onSubmit: (e: React.FormEvent) => void;
}) {
  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Company Profile */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-brand-700" aria-hidden="true" />
              Company Profile &amp; Branding
            </CardTitle>
            <CardDescription>
              Displayed on official receipts, payment vouchers, invoices, and PDF reports
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="s-name" step={1} required>
                Company Name
              </Label>
              <Input
                id="s-name"
                required
                value={settings.companyName}
                onChange={(e) =>
                  onChange({ ...settings, companyName: e.target.value })
                }
              />
            </div>
            <div>
              <Label htmlFor="s-tag" step={2}>
                Tagline
              </Label>
              <Input
                id="s-tag"
                value={settings.tagline}
                onChange={(e) =>
                  onChange({ ...settings, tagline: e.target.value })
                }
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="s-email" step={3}>
                  Contact Email
                </Label>
                <Input
                  id="s-email"
                  type="email"
                  value={settings.email || ""}
                  onChange={(e) =>
                    onChange({ ...settings, email: e.target.value })
                  }
                />
              </div>
              <div>
                <Label htmlFor="s-phone" step={4}>
                  Phone
                </Label>
                <Input
                  id="s-phone"
                  value={settings.phone || ""}
                  onChange={(e) =>
                    onChange({ ...settings, phone: e.target.value })
                  }
                />
              </div>
            </div>
            <div>
              <Label htmlFor="s-addr" step={5}>
                Office Address
              </Label>
              <Textarea
                id="s-addr"
                rows={3}
                value={settings.address || ""}
                onChange={(e) =>
                  onChange({ ...settings, address: e.target.value })
                }
              />
            </div>
          </CardContent>
        </Card>

        {/* Currency & Accounting Guardrails */}
        <Card className="flex flex-col justify-between">
          <div>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck
                  className="h-4 w-4 text-brand-700"
                  aria-hidden="true"
                />
                Currency &amp; Accounting Rules
              </CardTitle>
              <CardDescription>
                Formatting defaults, fiscal calendar, and balance protection checks
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="s-sym" step={1} required>
                    Currency Symbol
                  </Label>
                  <Input
                    id="s-sym"
                    required
                    value={settings.currencySymbol}
                    onChange={(e) =>
                      onChange({ ...settings, currencySymbol: e.target.value })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="s-code" step={2} required>
                    Currency Code
                  </Label>
                  <Input
                    id="s-code"
                    required
                    value={settings.currencyCode}
                    onChange={(e) =>
                      onChange({ ...settings, currencyCode: e.target.value })
                    }
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="s-fy" step={3}>
                  Fiscal Year Start Month
                </Label>
                <Select
                  id="s-fy"
                  value={String(settings.fiscalYearStartMonth || 1)}
                  onChange={(e) =>
                    onChange({
                      ...settings,
                      fiscalYearStartMonth: Number(e.target.value) || 1,
                    })
                  }
                >
                  {MONTH_OPTIONS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 flex items-start gap-2.5">
                <input
                  id="s-neg"
                  type="checkbox"
                  checked={settings.preventNegativeBalance}
                  onChange={(e) =>
                    onChange({
                      ...settings,
                      preventNegativeBalance: e.target.checked,
                    })
                  }
                  className="mt-1 h-4 w-4 accent-brand-700"
                />
                <label htmlFor="s-neg" className="text-sm text-slate-700">
                  <strong>Prevent Negative Account Balances</strong>
                  <span className="block text-xs text-slate-500 mt-0.5">
                    Blocks debits, withdrawals, or transfers when the selected account has insufficient funds.
                  </span>
                </label>
              </div>
            </CardContent>
          </div>

          <div className="border-t border-slate-100 px-6 py-4 flex justify-end">
            <Button type="submit" disabled={savingSettings}>
              {savingSettings ? "Saving..." : "Save Company & Accounting Settings"}
            </Button>
          </div>
        </Card>
      </div>
    </form>
  );
}
