"use client";

import * as React from "react";
import { History, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input, Select } from "@/components/ui/form-controls";
import type { AuditLogItem } from "./settings-types";

export function AuditTrailPanel({
  auditLogs,
}: {
  auditLogs: AuditLogItem[];
}) {
  const [query, setQuery] = React.useState("");
  const [actionFilter, setActionFilter] = React.useState("all");

  const actions = React.useMemo(() => {
    const set = new Set<string>();
    for (const l of auditLogs) set.add(l.action);
    return Array.from(set).sort();
  }, [auditLogs]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return auditLogs.filter((log) => {
      if (actionFilter !== "all" && log.action !== actionFilter) return false;
      if (!q) return true;
      return (
        log.summary.toLowerCase().includes(q) ||
        (log.userEmail || "").toLowerCase().includes(q) ||
        log.entityType.toLowerCase().includes(q)
      );
    });
  }, [auditLogs, query, actionFilter]);

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2">
            <History className="h-4 w-4 text-brand-700" aria-hidden="true" />
            Recent System Audit Trail ({filtered.length})
          </CardTitle>
          <CardDescription>
            Immutable log of financial creations, edits, transfers, asset audits, backups, and sign-ins
          </CardDescription>
        </div>

        <div className="flex flex-wrap gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-56">
            <Search
              className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <Input
              type="search"
              aria-label="Search audit logs"
              placeholder="Search user or summary..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select
            aria-label="Filter by action"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="w-36"
          >
            <option value="all">All Actions</option>
            {actions.map((act) => (
              <option key={act} value={act}>
                {act}
              </option>
            ))}
          </Select>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {filtered.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500">
            No audit log entries match your filter.
          </p>
        ) : (
          <div
            className="table-wrapper"
            tabIndex={0}
            role="region"
            aria-label="Audit logs"
          >
            <table className="w-full text-xs text-left border-collapse">
              <caption className="visually-hidden">
                Recent audit log entries
              </caption>
              <thead className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    Timestamp
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    User
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    Action
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    Area
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    Summary
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((log) => (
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
                              : log.action === "CREATE"
                                ? "income"
                                : "default"
                        }
                      >
                        {log.action}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap font-mono text-[11px] text-slate-500">
                      {log.entityType}
                    </td>
                    <td className="px-4 py-2.5 text-slate-800">{log.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
