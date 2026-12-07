"use client";

import * as React from "react";
import { Clock, Database, Download, Eye, EyeOff, Mail, Send } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input, Label } from "@/components/ui/form-controls";
import type { SettingsData } from "./settings-types";

export function EmailBackupPanel({
  settings,
  savingSmtp,
  savingBackup,
  runningBackup,
  testingSmtp,
  testEmail,
  onChange,
  onTestEmailChange,
  onSaveSmtp,
  onTestEmail,
  onSaveBackup,
  onRunBackupNow,
}: {
  settings: SettingsData;
  savingSmtp: boolean;
  savingBackup: boolean;
  runningBackup: boolean;
  testingSmtp: boolean;
  testEmail: string;
  onChange: (next: SettingsData) => void;
  onTestEmailChange: (v: string) => void;
  onSaveSmtp: (e: React.FormEvent) => void;
  onTestEmail: () => void;
  onSaveBackup: (e: React.FormEvent) => void;
  onRunBackupNow: () => void;
}) {
  const [showSmtpPass, setShowSmtpPass] = React.useState(false);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 items-start">
      {/* Gmail SMTP & Invoice Email Settings */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-brand-700" aria-hidden="true" />
              Gmail SMTP &amp; Invoice Email Settings
            </CardTitle>
            <Badge
              variant={
                settings.hasSmtpPass && settings.smtpUser ? "income" : "warning"
              }
            >
              {settings.hasSmtpPass && settings.smtpUser
                ? "Configured"
                : "Needs Setup"}
            </Badge>
          </div>
          <CardDescription>
            Send teacher &amp; employee payment invoices with A4 PDF attachments automatically via Gmail SMTP
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={onSaveSmtp} className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <input
                id="smtp-enabled"
                type="checkbox"
                checked={settings.smtpEnabled ?? true}
                onChange={(e) =>
                  onChange({ ...settings, smtpEnabled: e.target.checked })
                }
                className="mt-1 h-4 w-4 accent-brand-700"
              />
              <label htmlFor="smtp-enabled" className="text-sm text-slate-700">
                <strong>Enable Automatic Employee Invoice Emails</strong>
                <span className="block text-xs text-slate-500">
                  Automatically sends a PDF invoice email whenever a payment is recorded for a teacher or employee with an email address.
                </span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <Label htmlFor="smtp-user" step={1}>
                  Gmail / SMTP Email
                </Label>
                <Input
                  id="smtp-user"
                  type="email"
                  placeholder="youraccount@gmail.com"
                  value={settings.smtpUser || ""}
                  onChange={(e) =>
                    onChange({ ...settings, smtpUser: e.target.value })
                  }
                />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="smtp-pass" step={2}>
                  Gmail App Password{" "}
                  {settings.hasSmtpPass ? (
                    <span className="text-xs font-normal text-emerald-700">
                      (Saved — leave blank to keep current password)
                    </span>
                  ) : null}
                </Label>
                <div className="relative">
                  <Input
                    id="smtp-pass"
                    type={showSmtpPass ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder={
                      settings.hasSmtpPass
                        ? "•••••••••••••••• (enter new App Password to replace)"
                        : "16-character Gmail App Password"
                    }
                    value={settings.smtpPass || ""}
                    onChange={(e) =>
                      onChange({ ...settings, smtpPass: e.target.value })
                    }
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSmtpPass((v) => !v)}
                    aria-label={
                      showSmtpPass ? "Hide app password" : "Show app password"
                    }
                    className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showSmtpPass ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="smtp-from-name" step={3}>
                  Sender Display Name
                </Label>
                <Input
                  id="smtp-from-name"
                  placeholder="Mentorship Finance"
                  value={settings.smtpFromName || ""}
                  onChange={(e) =>
                    onChange({ ...settings, smtpFromName: e.target.value })
                  }
                />
              </div>
              <div>
                <Label htmlFor="smtp-host" step={4}>
                  SMTP Host
                </Label>
                <Input
                  id="smtp-host"
                  placeholder="smtp.gmail.com"
                  value={settings.smtpHost || "smtp.gmail.com"}
                  onChange={(e) =>
                    onChange({ ...settings, smtpHost: e.target.value })
                  }
                />
              </div>
              <div>
                <Label htmlFor="smtp-port" step={5}>
                  SMTP Port
                </Label>
                <Input
                  id="smtp-port"
                  type="number"
                  min={1}
                  max={65535}
                  value={settings.smtpPort ?? 465}
                  onChange={(e) =>
                    onChange({
                      ...settings,
                      smtpPort: Number(e.target.value) || 465,
                    })
                  }
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={savingSmtp}>
                {savingSmtp ? "Saving SMTP..." : "Save SMTP Settings"}
              </Button>
            </div>
          </form>

          <div className="border-t border-slate-100 pt-4">
            <Label htmlFor="smtp-test-email" className="text-xs">
              Verify Connection — Send Test Email
            </Label>
            <div className="mt-1.5 flex flex-wrap gap-2">
              <Input
                id="smtp-test-email"
                type="email"
                placeholder="recipient@example.com"
                value={testEmail}
                onChange={(e) => onTestEmailChange(e.target.value)}
                className="flex-1 min-w-[200px]"
              />
              <Button
                type="button"
                variant="outline"
                onClick={onTestEmail}
                disabled={testingSmtp}
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                {testingSmtp ? "Sending..." : "Send Test Email"}
              </Button>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Inbox deliverability: Reply-To and Message-ID headers automatically align with your Gmail sender domain. For maximum inbox placement at scale, use a Google Workspace domain with SPF, DKIM, and DMARC configured.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Daily Automatic Backup */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2">
              <Database className="h-4 w-4 text-brand-700" aria-hidden="true" />
              Daily Automatic Backup (10:00 PM BDT)
            </CardTitle>
            <Badge
              variant={(settings.backupEnabled ?? true) ? "income" : "default"}
            >
              {(settings.backupEnabled ?? true) ? "Active" : "Paused"}
            </Badge>
          </div>
          <CardDescription>
            Automatically exports all finance &amp; asset audit data every night at 10:00 PM Bangladesh Standard Time (Asia/Dhaka) and emails the sanitized JSON snapshot.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={onSaveBackup} className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <input
                id="backup-enabled"
                type="checkbox"
                checked={settings.backupEnabled ?? true}
                onChange={(e) =>
                  onChange({ ...settings, backupEnabled: e.target.checked })
                }
                className="mt-1 h-4 w-4 accent-brand-700"
              />
              <label htmlFor="backup-enabled" className="text-sm text-slate-700">
                <strong>Enable Daily 10:00 PM BDT Backup</strong>
                <span className="block text-xs text-slate-500">
                  Runs every day at 22:00 Asia/Dhaka (16:00 UTC) via Vercel Cron and local Node scheduler.
                </span>
              </label>
            </div>

            <div>
              <Label htmlFor="backup-email" step={1}>
                Backup Delivery Email
              </Label>
              <Input
                id="backup-email"
                type="email"
                placeholder="backup@company.com"
                value={settings.backupEmail || ""}
                onChange={(e) =>
                  onChange({ ...settings, backupEmail: e.target.value })
                }
              />
              <p className="mt-1 text-xs text-slate-500">
                Daily JSON backups will be sent as an email attachment using your Gmail SMTP configuration.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-brand-700" aria-hidden="true" />
                Last Backup:{" "}
                <strong className="text-slate-900">
                  {settings.lastBackupAt
                    ? new Intl.DateTimeFormat("en-GB", {
                        timeZone: "Asia/Dhaka",
                        dateStyle: "medium",
                        timeStyle: "short",
                      }).format(new Date(settings.lastBackupAt)) + " BDT"
                    : "Never"}
                </strong>
              </span>
              <Button type="submit" size="sm" disabled={savingBackup}>
                {savingBackup ? "Saving..." : "Save Backup Settings"}
              </Button>
            </div>
          </form>

          <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3">
            <Button
              type="button"
              variant="secondary"
              onClick={onRunBackupNow}
              disabled={runningBackup}
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              {runningBackup ? "Backing up..." : "Run Backup & Email Now"}
            </Button>
            <a
              href="/api/settings/backup"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 shadow-xs transition hover:bg-slate-50"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Download JSON Backup
            </a>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
