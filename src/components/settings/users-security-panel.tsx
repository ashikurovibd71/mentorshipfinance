"use client";

import * as React from "react";
import { Shield, Trash2, UserPlus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/form-controls";
import type { UserItem } from "./settings-types";

export function UsersSecurityPanel({
  users,
  currentUserRole,
  currentUserId,
  newUserName,
  newUserEmail,
  newUserPassword,
  newUserRole,
  savingUser,
  currentPassword,
  newPassword,
  savingPwd,
  onNewUserNameChange,
  onNewUserEmailChange,
  onNewUserPasswordChange,
  onNewUserRoleChange,
  onCreateUser,
  onToggleUserStatus,
  onDeleteUser,
  onCurrentPasswordChange,
  onNewPasswordChange,
  onChangePassword,
}: {
  users: UserItem[];
  currentUserRole: string;
  currentUserId: string;
  newUserName: string;
  newUserEmail: string;
  newUserPassword: string;
  newUserRole: "admin" | "accountant" | "viewer";
  savingUser: boolean;
  currentPassword: string;
  newPassword: string;
  savingPwd: boolean;
  onNewUserNameChange: (v: string) => void;
  onNewUserEmailChange: (v: string) => void;
  onNewUserPasswordChange: (v: string) => void;
  onNewUserRoleChange: (v: "admin" | "accountant" | "viewer") => void;
  onCreateUser: (e: React.FormEvent) => void;
  onToggleUserStatus: (u: UserItem) => void;
  onDeleteUser: (u: UserItem) => void;
  onCurrentPasswordChange: (v: string) => void;
  onNewPasswordChange: (v: string) => void;
  onChangePassword: (e: React.FormEvent) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 items-start">
      {/* Users Management */}
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-brand-700" aria-hidden="true" />
            Users &amp; Role Access ({users.length})
          </CardTitle>
          <CardDescription>
            Manage team access levels (Admin, Accountant, Viewer)
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {currentUserRole === "admin" ? (
            <form
              onSubmit={onCreateUser}
              className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3 items-end rounded-lg bg-slate-50 p-4 border border-slate-200"
            >
              <div>
                <Label htmlFor="u-name" step={1} className="text-xs">
                  Full Name
                </Label>
                <Input
                  id="u-name"
                  required
                  value={newUserName}
                  onChange={(e) => onNewUserNameChange(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="u-email" step={2} className="text-xs">
                  Email
                </Label>
                <Input
                  id="u-email"
                  type="email"
                  required
                  value={newUserEmail}
                  onChange={(e) => onNewUserEmailChange(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="u-pwd" step={3} className="text-xs">
                  Password
                </Label>
                <Input
                  id="u-pwd"
                  type="password"
                  required
                  minLength={8}
                  value={newUserPassword}
                  onChange={(e) => onNewUserPasswordChange(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="u-role" className="text-xs">
                  Role
                </Label>
                <Select
                  id="u-role"
                  value={newUserRole}
                  onChange={(e) =>
                    onNewUserRoleChange(
                      e.target.value as "admin" | "accountant" | "viewer"
                    )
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

          <div
            className="table-wrapper"
            tabIndex={0}
            role="region"
            aria-label="Users table"
          >
            <table className="w-full text-sm text-left border-collapse">
              <caption className="visually-hidden">System users</caption>
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    Name
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    Email
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    Role
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    Status
                  </th>
                  {currentUserRole === "admin" ? (
                    <th
                      scope="col"
                      className="px-4 py-2.5 font-medium text-right"
                    >
                      Actions
                    </th>
                  ) : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-2.5 font-medium text-slate-900">
                      {u.name}
                    </td>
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
                              onClick={() => onToggleUserStatus(u)}
                            >
                              {u.isActive ? "Disable" : "Enable"}
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              aria-label={`Delete ${u.email}`}
                              onClick={() => onDeleteUser(u)}
                            >
                              <Trash2
                                className="h-4 w-4 text-rose-600"
                                aria-hidden="true"
                              />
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

      {/* Change Password */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-brand-700" aria-hidden="true" />
            Change Password
          </CardTitle>
          <CardDescription>
            Update your personal sign-in credentials
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onChangePassword} className="space-y-4">
            <div>
              <Label htmlFor="pwd-cur" step={1} required>
                Current Password
              </Label>
              <Input
                id="pwd-cur"
                type="password"
                required
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => onCurrentPasswordChange(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="pwd-new" step={2} required>
                New Password (min 8 chars)
              </Label>
              <Input
                id="pwd-new"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => onNewPasswordChange(e.target.value)}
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
    </div>
  );
}
