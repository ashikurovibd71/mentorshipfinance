"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  Database,
  History,
  Mail,
  Shield,
  Tag,
  Truck,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input, Label } from "@/components/ui/form-controls";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { AuditTrailPanel } from "./audit-trail-panel";
import { CategoriesSettingsPanel } from "./categories-settings-panel";
import { CourierSettingsPanel } from "./courier-settings-panel";
import { EmailBackupPanel } from "./email-backup-panel";
import { GeneralSettingsPanel } from "./general-settings-panel";
import type {
  AuditLogItem,
  CategoryItem,
  SettingsData,
  UserItem,
} from "./settings-types";
import type { CourierConfigsMap, CourierProviderId } from "@/lib/courier/types";
import { UsersSecurityPanel } from "./users-security-panel";

type SettingsTabId =
  | "general"
  | "couriers"
  | "categories"
  | "email-backup"
  | "users"
  | "audit";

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
  const baseId = React.useId();

  const [activeTab, setActiveTab] = React.useState<SettingsTabId>("general");
  const tabRefs = React.useRef<Record<string, HTMLButtonElement | null>>({});

  const [settings, setSettings] = React.useState(initialSettings);
  const [categories, setCategories] = React.useState(initialCategories);
  const [users, setUsers] = React.useState(initialUsers);
  const [savingSettings, setSavingSettings] = React.useState(false);
  const [savingCourier, setSavingCourier] = React.useState(false);
  const [testingCourier, setTestingCourier] = React.useState(false);
  const [savingSmtp, setSavingSmtp] = React.useState(false);
  const [savingBackup, setSavingBackup] = React.useState(false);
  const [runningBackup, setRunningBackup] = React.useState(false);
  const [testEmail, setTestEmail] = React.useState(
    initialSettings.smtpUser || initialSettings.email || ""
  );
  const [testingSmtp, setTestingSmtp] = React.useState(false);

  // New / Edit Category
  const [catCode, setCatCode] = React.useState("");
  const [catName, setCatName] = React.useState("");
  const [catType, setCatType] = React.useState<"income" | "expense" | "purchase">(
    "expense"
  );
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
  const [newUserRole, setNewUserRole] = React.useState<
    "admin" | "accountant" | "viewer"
  >("accountant");
  const [savingUser, setSavingUser] = React.useState(false);

  const tabs: Array<{
    id: SettingsTabId;
    label: string;
    icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
    count?: number;
  }> = [
    { id: "general", label: "Company & Accounting", icon: Building2 },
    { id: "couriers", label: "Courier APIs", icon: Truck },
    {
      id: "categories",
      label: "Categories",
      icon: Tag,
      count: categories.length,
    },
    { id: "email-backup", label: "Email & Backups", icon: Mail },
    {
      id: "users",
      label: "Users & Security",
      icon: Shield,
      count: users.length,
    },
    {
      id: "audit",
      label: "Audit Trail",
      icon: History,
      count: initialAuditLogs.length,
    },
  ];

  function selectTab(nextTab: SettingsTabId, focusTab = false) {
    setActiveTab(nextTab);
    if (focusTab) {
      tabRefs.current[nextTab]?.focus();
    }
    tabRefs.current[nextTab]?.scrollIntoView({
      block: "nearest",
      inline: "nearest",
    });
  }

  function handleTabKeyDown(
    e: React.KeyboardEvent<HTMLButtonElement>,
    index: number
  ) {
    let nextIndex = index;
    if (e.key === "ArrowRight") {
      nextIndex = (index + 1) % tabs.length;
    } else if (e.key === "ArrowLeft") {
      nextIndex = (index - 1 + tabs.length) % tabs.length;
    } else if (e.key === "Home") {
      nextIndex = 0;
    } else if (e.key === "End") {
      nextIndex = tabs.length - 1;
    } else {
      return;
    }
    e.preventDefault();
    selectTab(tabs[nextIndex].id, true);
  }

  async function saveSettingsPatch(
    successMessage: string,
    errorMessage: string,
    setBusy: React.Dispatch<React.SetStateAction<boolean>>
  ) {
    setBusy(true);
    try {
      const generalPayload = { ...settings };
      delete generalPayload.courierConfigs;
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(generalPayload),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || errorMessage);
        return;
      }
      if (json.settings) setSettings(json.settings);
      toast.success(successMessage);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveCourier(payload: {
    activeCourierProvider: CourierProviderId;
    autoDispatchOnScan: boolean;
    courierConfigs: CourierConfigsMap;
  }) {
    setSavingCourier(true);
    try {
      const baseSettings = { ...settings };
      delete baseSettings.courierConfigs;
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...baseSettings,
          activeCourierProvider: payload.activeCourierProvider,
          autoDispatchOnScan: payload.autoDispatchOnScan,
          courierConfigs: payload.courierConfigs,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to save courier settings");
        return;
      }
      if (json.settings) setSettings(json.settings);
      toast.success(
        `Courier settings saved (Active: ${payload.activeCourierProvider.toUpperCase()})`
      );
      router.refresh();
    } finally {
      setSavingCourier(false);
    }
  }

  async function handleTestCourier(provider: CourierProviderId) {
    setTestingCourier(true);
    try {
      const res = await fetch("/api/settings/test-courier", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        toast.error(json.message || json.error || "Courier test failed");
        return;
      }
      toast.success(json.message);
    } finally {
      setTestingCourier(false);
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
            json.emailResult?.reason
              ? ` — Email skipped: ${json.emailResult.reason}`
              : ""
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
      prev.map((item) =>
        item.id === u.id ? { ...item, isActive: !u.isActive } : item
      )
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

  const smtpConfigured = Boolean(settings.hasSmtpPass && settings.smtpUser);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Settings
        </h1>
      </div>

      {/* Quick Status Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => selectTab("general")}
          className="text-left cursor-pointer group"
        >
          <Card className="h-full transition-colors group-hover:border-brand-300">
            <CardContent className="p-4 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500">Company</p>
                <p className="mt-1 truncate text-sm font-bold text-slate-900">
                  {settings.companyName}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {settings.currencySymbol} {settings.currencyCode} &middot;{" "}
                  {settings.preventNegativeBalance ? "Safe balance" : "Overdraft OK"}
                </p>
              </div>
              <Building2 className="h-4 w-4 shrink-0 text-brand-700" aria-hidden="true" />
            </CardContent>
          </Card>
        </button>

        <button
          type="button"
          onClick={() => selectTab("email-backup")}
          className="text-left cursor-pointer group"
        >
          <Card className="h-full transition-colors group-hover:border-brand-300">
            <CardContent className="p-4 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500">Email (SMTP)</p>
                <div className="mt-1 flex items-center gap-1.5">
                  <Badge variant={smtpConfigured ? "income" : "warning"}>
                    {smtpConfigured ? "Ready" : "Setup Needed"}
                  </Badge>
                </div>
                <p className="mt-1 truncate text-xs text-slate-500">
                  {settings.smtpUser || "Not configured"}
                </p>
              </div>
              <Mail className="h-4 w-4 shrink-0 text-brand-700" aria-hidden="true" />
            </CardContent>
          </Card>
        </button>

        <button
          type="button"
          onClick={() => selectTab("email-backup")}
          className="text-left cursor-pointer group"
        >
          <Card className="h-full transition-colors group-hover:border-brand-300">
            <CardContent className="p-4 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500">Backup</p>
                <div className="mt-1 flex items-center gap-1.5">
                  <Badge
                    variant={(settings.backupEnabled ?? true) ? "income" : "default"}
                  >
                    {(settings.backupEnabled ?? true) ? "10:00 PM BDT" : "Paused"}
                  </Badge>
                </div>
                <p className="mt-1 truncate text-xs text-slate-500">
                  {settings.lastBackupAt
                    ? new Intl.DateTimeFormat("en-GB", {
                        timeZone: "Asia/Dhaka",
                        dateStyle: "medium",
                      }).format(new Date(settings.lastBackupAt))
                    : "Pending"}
                </p>
              </div>
              <Database className="h-4 w-4 shrink-0 text-brand-700" aria-hidden="true" />
            </CardContent>
          </Card>
        </button>

        <button
          type="button"
          onClick={() => selectTab("categories")}
          className="text-left cursor-pointer group"
        >
          <Card className="h-full transition-colors group-hover:border-brand-300">
            <CardContent className="p-4 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500">Directory</p>
                <p className="mt-1 text-sm font-bold text-slate-900">
                  {categories.length} Categories &middot; {users.length} Users
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {initialAuditLogs.length} audit logs
                </p>
              </div>
              <Tag className="h-4 w-4 shrink-0 text-brand-700" aria-hidden="true" />
            </CardContent>
          </Card>
        </button>
      </div>

      {/* Horizontal Accessible Tablist */}
      <div className="border-b border-slate-200 bg-white rounded-t-xl px-2 sm:px-4">
        <div
          role="tablist"
          aria-label="Settings sections"
          className="flex overflow-x-auto gap-1"
        >
          {tabs.map((tab, idx) => {
            const Icon = tab.icon;
            const isSelected = activeTab === tab.id;
            const tabId = `${baseId}-tab-${tab.id}`;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[tab.id] = el;
                }}
                id={tabId}
                type="button"
                role="tab"
                aria-selected={isSelected}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => selectTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className={`relative flex-none inline-flex items-center gap-2 px-3.5 py-3 text-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  isSelected
                    ? "text-brand-800 after:content-[''] after:absolute after:inset-x-0 after:bottom-0 after:border-b-2 after:border-brand-700"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
                {typeof tab.count === "number" ? (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold leading-none ${
                      isSelected
                        ? "bg-brand-100 text-brand-800"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {tab.count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Panels */}
      <div
        role="tabpanel"
        aria-labelledby={`${baseId}-tab-general`}
        hidden={activeTab !== "general"}
      >
        <GeneralSettingsPanel
          settings={settings}
          savingSettings={savingSettings}
          onChange={setSettings}
          onSubmit={(e) => {
            e.preventDefault();
            void saveSettingsPatch(
              "Company settings saved",
              "Failed to update settings",
              setSavingSettings
            );
          }}
        />
      </div>

      <div
        role="tabpanel"
        aria-labelledby={`${baseId}-tab-couriers`}
        hidden={activeTab !== "couriers"}
      >
        <CourierSettingsPanel
          settings={settings}
          savingCourier={savingCourier}
          testingCourier={testingCourier}
          onSaveCourier={handleSaveCourier}
          onTestCourier={handleTestCourier}
        />
      </div>

      <div
        role="tabpanel"
        aria-labelledby={`${baseId}-tab-categories`}
        hidden={activeTab !== "categories"}
      >
        <CategoriesSettingsPanel
          categories={categories}
          catCode={catCode}
          catName={catName}
          catType={catType}
          catColor={catColor}
          savingCat={savingCat}
          onCatCodeChange={setCatCode}
          onCatNameChange={setCatName}
          onCatTypeChange={setCatType}
          onCatColorChange={setCatColor}
          onAddCategory={handleAddCategory}
          onEditCategory={setEditingCat}
          onDeleteCategory={setDeletingCat}
        />
      </div>

      <div
        role="tabpanel"
        aria-labelledby={`${baseId}-tab-email-backup`}
        hidden={activeTab !== "email-backup"}
      >
        <EmailBackupPanel
          settings={settings}
          savingSmtp={savingSmtp}
          savingBackup={savingBackup}
          runningBackup={runningBackup}
          testingSmtp={testingSmtp}
          testEmail={testEmail}
          onChange={setSettings}
          onTestEmailChange={setTestEmail}
          onSaveSmtp={(e) => {
            e.preventDefault();
            void saveSettingsPatch(
              "Gmail SMTP settings saved",
              "Failed to update Gmail SMTP settings",
              setSavingSmtp
            );
          }}
          onTestEmail={handleTestEmail}
          onSaveBackup={(e) => {
            e.preventDefault();
            void saveSettingsPatch(
              "Daily backup settings saved (10:00 PM BDT)",
              "Failed to update daily backup settings",
              setSavingBackup
            );
          }}
          onRunBackupNow={handleRunBackupNow}
        />
      </div>

      <div
        role="tabpanel"
        aria-labelledby={`${baseId}-tab-users`}
        hidden={activeTab !== "users"}
      >
        <UsersSecurityPanel
          users={users}
          currentUserRole={currentUserRole}
          currentUserId={currentUserId}
          newUserName={newUserName}
          newUserEmail={newUserEmail}
          newUserPassword={newUserPassword}
          newUserRole={newUserRole}
          savingUser={savingUser}
          currentPassword={currentPassword}
          newPassword={newPassword}
          savingPwd={savingPwd}
          onNewUserNameChange={setNewUserName}
          onNewUserEmailChange={setNewUserEmail}
          onNewUserPasswordChange={setNewUserPassword}
          onNewUserRoleChange={setNewUserRole}
          onCreateUser={handleCreateUser}
          onToggleUserStatus={handleToggleUserStatus}
          onDeleteUser={setDeletingUser}
          onCurrentPasswordChange={setCurrentPassword}
          onNewPasswordChange={setNewPassword}
          onChangePassword={handleChangePassword}
        />
      </div>

      <div
        role="tabpanel"
        aria-labelledby={`${baseId}-tab-audit`}
        hidden={activeTab !== "audit"}
      >
        <AuditTrailPanel auditLogs={initialAuditLogs} />
      </div>

      {/* Category Edit Modal */}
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
                <Label htmlFor="ec-name" required>
                  Category Name
                </Label>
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
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingCat(null)}
              >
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
