"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Clock,
  Database,
  Download,
  Edit3,
  Eye,
  EyeOff,
  Mail,
  Plus,
  Send,
  Shield,
  Tag,
  Trash2,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/form-controls";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ModalDialog } from "@/components/ui/modal-dialog";

interface SettingsData {
  companyName: string;
  tagline: string;
  currencySymbol: string;
  currencyCode: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  preventNegativeBalance: boolean;
  fiscalYearStartMonth: number;
  smtpEnabled?: boolean;
  smtpHost?: string;
  smtpPort?: number;
  smtpUser?: string | null;
  smtpPass?: string | null;
  smtpFromName?: string | null;
  hasSmtpPass?: boolean;
  backupEnabled?: boolean;
  backupEmail?: string | null;
  lastBackupAt?: string | Date | null;
}

interface CategoryItem {
  id: string;
  code?: string | null;
  name: string;
  type: "income" | "expense" | "purchase";
  color: string;
  isSystem: boolean;
}

interface UserItem {
  id: string;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
  lastLoginAt: string | null;
}

interface AuditLogItem {
  id: string;
  userEmail: string | null;
  action: string;
  entityType: string;
  summary: string;
  createdAt: string;
}

export function SettingsManager({
  initialSettings,
  initialCategories,
  initialUsers,
  initialAuditLogs,
  currentUserRole,
  currentUserId,
}: {
  initialSettings: SettingsData;
  initialCategories: CategoryItem[];
  initialUsers: UserItem[];
  initialAuditLogs: AuditLogItem[];
  currentUserRole: string;
  currentUserId: string;
}) {
  const router = useRouter();
  const [settings, setSettings] = React.useState(initialSettings);
  const [categories, setCategories] = React.useState(initialCategories);
  const [users, setUsers] = React.useState(initialUsers);
  const [savingSettings, setSavingSettings] = React.useState(false);
  const [savingSmtp, setSavingSmtp] = React.useState(false);
  const [savingBackup, setSavingBackup] = React.useState(false);
  const [runningBackup, setRunningBackup] = React.useState(false);
  const [showSmtpPass, setShowSmtpPass] = React.useState(false);
  const [testEmail, setTestEmail] = React.useState(
    initialSettings.smtpUser || initialSettings.email || ""
  );
  const [testingSmtp, setTestingSmtp] = React.useState(false);

  // New / Edit Category
  const [catCode, setCatCode] = React.useState("");
  const [catName, setCatName] = React.useState("");
  const [catType, setCatType] = React.useState<"income" | "expense" | "purchase">("expense");
  const [catColor, setCatColor] = React.useState("#950d4d");
  const [savingCat, setSavingCat] = React.useState(false);
  const [editingCat, setEditingCat] = React.useState<CategoryItem | null>(null);
  const [deletingCat, setDeletingCat] = React.useState<CategoryItem | null>(null);
  const [deletingUser, setDeletingUser] = React.useState<UserItem | null>(null);

  // Change password
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [savingPwd, setSavingPwd] = React.useState(false);

  // Create user
  const [newUserName, setNewUserName] = React.useState("");
  const [newUserEmail, setNewUserEmail] = React.useState("");
  const [newUserPassword, setNewUserPassword] = React.useState("");
  const [newUserRole, setNewUserRole] = React.useState<"admin" | "accountant" | "viewer">("accountant");
  const [savingUser, setSavingUser] = React.useState(false);

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to update settings");
        return;
      }
      if (json.settings) setSettings(json.settings);
      toast.success("Company settings saved");
      router.refresh();
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleSaveSmtp(e: React.FormEvent) {
    e.preventDefault();
    setSavingSmtp(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to update Gmail SMTP settings");
        return;
      }
      if (json.settings) setSettings(json.settings);
      toast.success("Gmail SMTP settings saved");
      router.refresh();
    } finally {
      setSavingSmtp(false);
    }
  }

  async function handleTestEmail() {
    if (!testEmail.trim()) {
      toast.error("Enter a recipient email address to send a test message");
      return;
    }
    setTestingSmtp(true);
    try {
      const res = await fetch("/api/settings/test-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ toEmail: testEmail.trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to send test email");
        return;
      }
      toast.success(`Test email sent to ${testEmail.trim()}`);
    } finally {
      setTestingSmtp(false);
    }
  }

  async function handleSaveBackup(e: React.FormEvent) {
    e.preventDefault();
    setSavingBackup(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to update daily backup settings");
        return;
      }
      if (json.settings) setSettings(json.settings);
      toast.success("Daily backup settings saved (10:00 PM BDT)");
      router.refresh();
    } finally {
      setSavingBackup(false);
    }
  }

  async function handleRunBackupNow() {
    setRunningBackup(true);
    try {
      const res = await fetch("/api/settings/backup", {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to run database backup");
        return;
      }

      if (json.emailResult?.sent) {
        toast.success(
          `Backup completed (${json.totalRecords ?? 0} records) and emailed to ${json.emailResult.recipient}`
        );
      } else {
        toast.success(
          `Backup completed (${json.totalRecords ?? 0} records)${
            json.emailResult?.reason ? ` — Email skipped: ${json.emailResult.reason}` : ""
          }`
        );
      }
      setSettings((prev) => ({
        ...prev,
        lastBackupAt: new Date().toISOString(),
      }));
      router.refresh();
    } finally {
      setRunningBackup(false);
    }
  }

  async function handleAddCategory(e: React.FormEvent) {
    e.preventDefault();
    setSavingCat(true);
    try {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: catCode.trim() || null,
          name: catName,
          type: catType,
          color: catColor,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to add category");
        return;
      }
      toast.success(`Category "${catName}" added`);
      setCategories((prev) => [...prev, json.category]);
      setCatCode("");
      setCatName("");
    } finally {
      setSavingCat(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setSavingPwd(true);
    try {
      const res = await fetch("/api/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Password update failed");
        return;
      }
      toast.success("Password updated successfully");
      setCurrentPassword("");
      setNewPassword("");
    } finally {
      setSavingPwd(false);
    }
  }

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setSavingUser(true);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newUserName,
          email: newUserEmail,
          password: newUserPassword,
          role: newUserRole,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to add user");
        return;
      }
      toast.success(`User ${json.user.email} created`);
      setUsers((prev) => [...prev, json.user]);
      setNewUserName("");
      setNewUserEmail("");
      setNewUserPassword("");
    } finally {
      setSavingUser(false);
    }
  }

  async function handleUpdateCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!editingCat) return;
    setSavingCat(true);
    try {
      const res = await fetch(`/api/categories/${editingCat.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: editingCat.code?.trim() || null,
          name: editingCat.name,
          type: editingCat.type,
          color: editingCat.color,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to update category");
        return;
      }
      toast.success("Category updated");
      setCategories((prev) =>
        prev.map((c) => (c.id === editingCat.id ? json.category : c))
      );
      setEditingCat(null);
    } finally {
      setSavingCat(false);
    }
  }

  async function handleDeleteCategory() {
    if (!deletingCat) return;
    setSavingCat(true);
    try {
      const res = await fetch(`/api/categories/${deletingCat.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to delete category");
        return;
      }
      toast.success("Category removed");
      setCategories((prev) => prev.filter((c) => c.id !== deletingCat.id));
      setDeletingCat(null);
    } finally {
      setSavingCat(false);
    }
  }

  async function handleToggleUserStatus(u: UserItem) {
    const res = await fetch(`/api/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !u.isActive }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast.error(json.error || "Failed to update user");
      return;
    }
    toast.success(`User ${u.isActive ? "disabled" : "activated"}`);
    setUsers((prev) =>
      prev.map((item) => (item.id === u.id ? { ...item, isActive: !u.isActive } : item))
    );
  }

  async function handleDeleteUser() {
    if (!deletingUser) return;
    setSavingUser(true);
    try {
      const res = await fetch(`/api/users/${deletingUser.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to delete user");
        return;
      }
      toast.success("User deleted");
      setUsers((prev) => prev.filter((u) => u.id !== deletingUser.id));
      setDeletingUser(null);
    } finally {
      setSavingUser(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Settings &amp; Administration
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Configure company branding, accounting guardrails, categories, users, and inspect audit logs.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          {/* Organization & Accounting Rules */}
          <Card>
          <CardHeader>
            <CardTitle>Company &amp; Accounting Preferences</CardTitle>
            <CardDescription>
              Used across receipts, vouchers, PDF exports, and balance checks
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveSettings} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <Label htmlFor="s-name" step={1} required>Company Name</Label>
                  <Input
                    id="s-name"
                    required
                    value={settings.companyName}
                    onChange={(e) =>
                      setSettings({ ...settings, companyName: e.target.value })
                    }
                  />
                </div>
                <div className="sm:col-span-2">
                  <Label htmlFor="s-tag" step={2}>Tagline</Label>
                  <Input
                    id="s-tag"
                    value={settings.tagline}
                    onChange={(e) =>
                      setSettings({ ...settings, tagline: e.target.value })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="s-sym" step={3} required>Currency Symbol</Label>
                  <Input
                    id="s-sym"
                    required
                    value={settings.currencySymbol}
                    onChange={(e) =>
                      setSettings({ ...settings, currencySymbol: e.target.value })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="s-code" step={4} required>Currency Code</Label>
                  <Input
                    id="s-code"
                    required
                    value={settings.currencyCode}
                    onChange={(e) =>
                      setSettings({ ...settings, currencyCode: e.target.value })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="s-email" step={5}>Contact Email</Label>
                  <Input
                    id="s-email"
                    type="email"
                    value={settings.email || ""}
                    onChange={(e) =>
                      setSettings({ ...settings, email: e.target.value })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="s-phone" step={6}>Phone</Label>
                  <Input
                    id="s-phone"
                    value={settings.phone || ""}
                    onChange={(e) =>
                      setSettings({ ...settings, phone: e.target.value })
                    }
                  />
                </div>
                <div className="sm:col-span-2">
                  <Label htmlFor="s-addr" step={7}>Office Address</Label>
                  <Textarea
                    id="s-addr"
                    value={settings.address || ""}
                    onChange={(e) =>
                      setSettings({ ...settings, address: e.target.value })
                    }
                  />
                </div>
                <div className="sm:col-span-2 flex items-start gap-2.5 pt-1">
                  <input
                    id="s-neg"
                    type="checkbox"
                    checked={settings.preventNegativeBalance}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        preventNegativeBalance: e.target.checked,
                      })
                    }
                    className="mt-1 h-4 w-4 accent-brand-700"
                  />
                  <label htmlFor="s-neg" className="text-sm text-slate-700">
                    <strong>Prevent Negative Account Balances</strong>
                    <span className="block text-xs text-slate-500">
                      Blocks expenses, withdrawals, or transfers when the selected account has insufficient funds.
                    </span>
                  </label>
                </div>
              </div>
              <div className="flex justify-end">
                <Button type="submit" disabled={savingSettings}>
                  {savingSettings ? "Saving..." : "Save Settings"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

          {/* Gmail SMTP & Invoice Email Settings */}
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-brand-700" aria-hidden="true" />
                  Gmail SMTP &amp; Invoice Email Settings
                </CardTitle>
                <Badge variant={settings.hasSmtpPass && settings.smtpUser ? "income" : "warning"}>
                  {settings.hasSmtpPass && settings.smtpUser ? "Configured" : "Needs Setup"}
                </Badge>
              </div>
              <CardDescription>
                Send teacher &amp; employee payment invoices with A4 PDF attachments automatically via Gmail SMTP
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={handleSaveSmtp} className="space-y-4">
                <div className="flex items-start gap-2.5">
                  <input
                    id="smtp-enabled"
                    type="checkbox"
                    checked={settings.smtpEnabled ?? true}
                    onChange={(e) =>
                      setSettings({ ...settings, smtpEnabled: e.target.checked })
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
                    <Label htmlFor="smtp-user" step={1}>Gmail / SMTP Email</Label>
                    <Input
                      id="smtp-user"
                      type="email"
                      placeholder="youraccount@gmail.com"
                      value={settings.smtpUser || ""}
                      onChange={(e) =>
                        setSettings({ ...settings, smtpUser: e.target.value })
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
                          setSettings({ ...settings, smtpPass: e.target.value })
                        }
                        className="pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSmtpPass((v) => !v)}
                        aria-label={showSmtpPass ? "Hide app password" : "Show app password"}
                        className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700"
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
                    <Label htmlFor="smtp-from-name" step={3}>Sender Display Name</Label>
                    <Input
                      id="smtp-from-name"
                      placeholder="Mentorship Finance"
                      value={settings.smtpFromName || ""}
                      onChange={(e) =>
                        setSettings({ ...settings, smtpFromName: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <Label htmlFor="smtp-host" step={4}>SMTP Host</Label>
                    <Input
                      id="smtp-host"
                      placeholder="smtp.gmail.com"
                      value={settings.smtpHost || "smtp.gmail.com"}
                      onChange={(e) =>
                        setSettings({ ...settings, smtpHost: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <Label htmlFor="smtp-port" step={5}>SMTP Port</Label>
                    <Input
                      id="smtp-port"
                      type="number"
                      min={1}
                      max={65535}
                      value={settings.smtpPort ?? 465}
                      onChange={(e) =>
                        setSettings({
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
                    onChange={(e) => setTestEmail(e.target.value)}
                    className="flex-1 min-w-[200px]"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleTestEmail}
                    disabled={testingSmtp}
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    {testingSmtp ? "Sending..." : "Send Test Email"}
                  </Button>
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  Inbox deliverability: Reply-To and Message-ID headers automatically align with your Gmail sender domain. For maximum inbox placement at scale, ask employees to star/save your sender address or use a Google Workspace domain with SPF, DKIM, and DMARC configured.
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Database className="h-4 w-4 text-brand-700" aria-hidden="true" />
                Daily Automatic Backup (10:00 PM BDT)
              </CardTitle>
              <CardDescription>
                Automatically exports all finance data every night at 10:00 PM Bangladesh Standard Time (Asia/Dhaka) and emails the sanitized JSON snapshot.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={handleSaveBackup} className="space-y-4">
                <div className="flex items-start gap-2.5">
                  <input
                    id="backup-enabled"
                    type="checkbox"
                    checked={settings.backupEnabled ?? true}
                    onChange={(e) =>
                      setSettings({ ...settings, backupEnabled: e.target.checked })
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
                      setSettings({ ...settings, backupEmail: e.target.value })
                    }
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    Daily JSON backups will be sent as an email attachment using your Gmail SMTP configuration above.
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
                  onClick={handleRunBackupNow}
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

        {/* Security & Password */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-brand-700" aria-hidden="true" />
                Change Password
              </CardTitle>
              <CardDescription>Update your administrator sign-in credentials</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleChangePassword} className="space-y-4">
                <div>
                  <Label htmlFor="pwd-cur" step={1} required>Current Password</Label>
                  <Input
                    id="pwd-cur"
                    type="password"
                    required
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="pwd-new" step={2} required>New Password (min 8 chars)</Label>
                  <Input
                    id="pwd-new"
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </div>
                <div className="flex justify-end">
                  <Button type="submit" variant="secondary" disabled={savingPwd}>
                    {savingPwd ? "Updating..." : "Update Password"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Categories */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Tag className="h-4 w-4 text-brand-700" aria-hidden="true" />
                Transaction Categories ({categories.length})
              </CardTitle>
              <CardDescription>Add custom credit, debit, or purchase categories</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={handleAddCategory} className="flex flex-wrap gap-2 items-end">
                <div className="w-24">
                  <Label htmlFor="cat-code" step={1} className="text-xs">Code</Label>
                  <Input
                    id="cat-code"
                    placeholder="3015"
                    value={catCode}
                    onChange={(e) => setCatCode(e.target.value)}
                  />
                </div>
                <div className="flex-1 min-w-[140px]">
                  <Label htmlFor="cat-name" step={2} className="text-xs">Name</Label>
                  <Input
                    id="cat-name"
                    required
                    placeholder="e.g., Studio Production"
                    value={catName}
                    onChange={(e) => setCatName(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="cat-type" step={3} className="text-xs">Type</Label>
                  <Select
                    id="cat-type"
                    value={catType}
                    onChange={(e) =>
                      setCatType(e.target.value as "income" | "expense" | "purchase")
                    }
                  >
                    <option value="expense">Debit</option>
                    <option value="income">Credit</option>
                    <option value="purchase">Purchase</option>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="cat-color" step={4} className="text-xs">Color</Label>
                  <Input
                    id="cat-color"
                    type="color"
                    value={catColor}
                    onChange={(e) => setCatColor(e.target.value)}
                    className="w-14 p-1"
                  />
                </div>
                <Button type="submit" disabled={savingCat}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add
                </Button>
              </form>

              <div className="flex flex-wrap gap-1.5 max-h-44 overflow-y-auto pt-2">
                {categories.map((c) => (
                  <span
                    key={c.id}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700"
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: c.color }}
                      aria-hidden="true"
                    />
                    {c.code ? (
                      <span className="font-mono font-semibold text-brand-700">
                        {c.code}
                      </span>
                    ) : null}
                    {c.name}
                    <span className="text-[10px] uppercase text-slate-400">
                      ({c.type === "income" ? "credit" : c.type === "expense" ? "debit" : c.type})
                    </span>
                    <button
                      type="button"
                      aria-label={`Edit category ${c.name}`}
                      onClick={() => setEditingCat(c)}
                      className="ml-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <Edit3 className="h-3 w-3" aria-hidden="true" />
                    </button>
                    {!c.isSystem ? (
                      <button
                        type="button"
                        aria-label={`Delete category ${c.name}`}
                        onClick={() => setDeletingCat(c)}
                        className="text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                      </button>
                    ) : null}
                  </span>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Users Management (Extensible Multi-User / Role-Based Architecture) */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-brand-700" aria-hidden="true" />
            Users &amp; Role Access
          </CardTitle>
          <CardDescription>
            Manage team access (Admin, Accountant, Viewer)
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {currentUserRole === "admin" ? (
            <form
              onSubmit={handleCreateUser}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end rounded-lg bg-slate-50 p-4 border border-slate-200"
            >
              <div>
                <Label htmlFor="u-name" step={1} className="text-xs">Full Name</Label>
                <Input
                  id="u-name"
                  required
                  value={newUserName}
                  onChange={(e) => setNewUserName(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="u-email" step={2} className="text-xs">Email</Label>
                <Input
                  id="u-email"
                  type="email"
                  required
                  value={newUserEmail}
                  onChange={(e) => setNewUserEmail(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="u-pwd" step={3} className="text-xs">Password</Label>
                <Input
                  id="u-pwd"
                  type="password"
                  required
                  minLength={8}
                  value={newUserPassword}
                  onChange={(e) => setNewUserPassword(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="u-role" className="text-xs">Role</Label>
                <Select
                  id="u-role"
                  value={newUserRole}
                  onChange={(e) =>
                    setNewUserRole(e.target.value as "admin" | "accountant" | "viewer")
                  }
                >
                  <option value="accountant">Accountant</option>
                  <option value="viewer">Viewer</option>
                  <option value="admin">Admin</option>
                </Select>
              </div>
              <Button type="submit" disabled={savingUser}>
                {savingUser ? "Adding..." : "Add User"}
              </Button>
            </form>
          ) : null}

          <div className="table-wrapper" tabIndex={0} role="region" aria-label="Users table">
            <table className="w-full text-sm text-left border-collapse">
              <caption className="visually-hidden">System users</caption>
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-medium">Name</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Email</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Role</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Status</th>
                  {currentUserRole === "admin" ? (
                    <th scope="col" className="px-4 py-2.5 font-medium text-right">Actions</th>
                  ) : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-2.5 font-medium text-slate-900">{u.name}</td>
                    <td className="px-4 py-2.5 text-slate-600">{u.email}</td>
                    <td className="px-4 py-2.5 capitalize">
                      <Badge variant="teal">{u.role}</Badge>
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge variant={u.isActive ? "income" : "expense"}>
                        {u.isActive ? "Active" : "Disabled"}
                      </Badge>
                    </td>
                    {currentUserRole === "admin" ? (
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        {u.id !== currentUserId ? (
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => void handleToggleUserStatus(u)}
                            >
                              {u.isActive ? "Disable" : "Enable"}
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              aria-label={`Delete ${u.email}`}
                              onClick={() => setDeletingUser(u)}
                            >
                              <Trash2 className="h-4 w-4 text-rose-600" aria-hidden="true" />
                            </Button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">You</span>
                        )}
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Audit Log Trail */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Audit Trail</CardTitle>
          <CardDescription>
            Immutable log of financial creations, edits, transfers, deletions, and sign-ins
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="table-wrapper" tabIndex={0} role="region" aria-label="Audit logs">
            <table className="w-full text-xs text-left border-collapse">
              <caption className="visually-hidden">Recent audit log entries</caption>
              <thead className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-medium">Timestamp</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">User</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Action</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {initialAuditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 whitespace-nowrap text-slate-500">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap text-slate-700">
                      {log.userEmail || "System"}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <Badge
                        variant={
                          log.action === "DELETE"
                            ? "expense"
                            : log.action === "TRANSFER"
                              ? "transfer"
                              : "default"
                        }
                      >
                        {log.action}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5 text-slate-800">{log.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <ModalDialog
        open={Boolean(editingCat)}
        title="Edit Category"
        onClose={() => setEditingCat(null)}
      >
        {editingCat ? (
          <form onSubmit={handleUpdateCategory} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <Label htmlFor="ec-code">Code</Label>
                <Input
                  id="ec-code"
                  placeholder="3001"
                  value={editingCat.code || ""}
                  onChange={(e) =>
                    setEditingCat({ ...editingCat, code: e.target.value })
                  }
                />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="ec-name" required>Category Name</Label>
                <Input
                  id="ec-name"
                  required
                  value={editingCat.name}
                  onChange={(e) =>
                    setEditingCat({ ...editingCat, name: e.target.value })
                  }
                />
              </div>
            </div>
            <div>
              <Label htmlFor="ec-color">Color</Label>
              <Input
                id="ec-color"
                type="color"
                value={editingCat.color}
                onChange={(e) =>
                  setEditingCat({ ...editingCat, color: e.target.value })
                }
                className="w-16 p-1"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setEditingCat(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingCat}>
                Save Category
              </Button>
            </div>
          </form>
        ) : null}
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(deletingCat)}
        title="Delete Category?"
        description={
          deletingCat ? `Remove custom category "${deletingCat.name}"?` : ""
        }
        confirmLabel="Remove Category"
        isLoading={savingCat}
        onCancel={() => setDeletingCat(null)}
        onConfirm={handleDeleteCategory}
      />

      <ConfirmDialog
        open={Boolean(deletingUser)}
        title="Delete User Account?"
        description={
          deletingUser
            ? `Permanently delete user "${deletingUser.email}"?`
            : ""
        }
        confirmLabel="Delete User"
        isLoading={savingUser}
        onCancel={() => setDeletingUser(null)}
        onConfirm={handleDeleteUser}
      />
    </div>
  );
}
