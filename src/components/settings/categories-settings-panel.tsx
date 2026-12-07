"use client";

import * as React from "react";
import { Edit3, Plus, Search, Tag, Trash2 } from "lucide-react";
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
import type { CategoryItem } from "./settings-types";

export function CategoriesSettingsPanel({
  categories,
  catCode,
  catName,
  catType,
  catColor,
  savingCat,
  onCatCodeChange,
  onCatNameChange,
  onCatTypeChange,
  onCatColorChange,
  onAddCategory,
  onEditCategory,
  onDeleteCategory,
}: {
  categories: CategoryItem[];
  catCode: string;
  catName: string;
  catType: "income" | "expense" | "purchase";
  catColor: string;
  savingCat: boolean;
  onCatCodeChange: (v: string) => void;
  onCatNameChange: (v: string) => void;
  onCatTypeChange: (v: "income" | "expense" | "purchase") => void;
  onCatColorChange: (v: string) => void;
  onAddCategory: (e: React.FormEvent) => void;
  onEditCategory: (cat: CategoryItem) => void;
  onDeleteCategory: (cat: CategoryItem) => void;
}) {
  const [typeFilter, setTypeFilter] = React.useState<
    "all" | "expense" | "income" | "purchase"
  >("all");
  const [query, setQuery] = React.useState("");

  const counts = React.useMemo(() => {
    let expense = 0;
    let income = 0;
    let purchase = 0;
    for (const c of categories) {
      if (c.type === "expense") expense += 1;
      else if (c.type === "income") income += 1;
      else if (c.type === "purchase") purchase += 1;
    }
    return { all: categories.length, expense, income, purchase };
  }, [categories]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return categories.filter((c) => {
      if (typeFilter !== "all" && c.type !== typeFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.code || "").toLowerCase().includes(q)
      );
    });
  }, [categories, typeFilter, query]);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-brand-700" aria-hidden="true" />
            Add New Category
          </CardTitle>
          <CardDescription>
            Create categories for Credit receipts, Debit vouchers, or Purchases (you can also add categories inline while recording transactions)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={onAddCategory}
            className="grid grid-cols-1 gap-3 sm:grid-cols-12 items-end"
          >
            <div className="sm:col-span-2">
              <Label htmlFor="cat-code" step={1} className="text-xs">
                Code
              </Label>
              <Input
                id="cat-code"
                placeholder="3015"
                value={catCode}
                onChange={(e) => onCatCodeChange(e.target.value)}
              />
            </div>
            <div className="sm:col-span-5">
              <Label htmlFor="cat-name" step={2} required className="text-xs">
                Name
              </Label>
              <Input
                id="cat-name"
                required
                placeholder="e.g., Studio Production"
                value={catName}
                onChange={(e) => onCatNameChange(e.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="cat-type" step={3} className="text-xs">
                Type
              </Label>
              <Select
                id="cat-type"
                value={catType}
                onChange={(e) =>
                  onCatTypeChange(
                    e.target.value as "income" | "expense" | "purchase"
                  )
                }
              >
                <option value="expense">Debit</option>
                <option value="income">Credit</option>
                <option value="purchase">Purchase</option>
              </Select>
            </div>
            <div className="sm:col-span-1">
              <Label htmlFor="cat-color" step={4} className="text-xs">
                Color
              </Label>
              <Input
                id="cat-color"
                type="color"
                value={catColor}
                onChange={(e) => onCatColorChange(e.target.value)}
                className="w-full p-1"
              />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" disabled={savingCat} className="w-full">
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Tag className="h-4 w-4 text-brand-700" aria-hidden="true" />
              Category Directory ({filtered.length})
            </CardTitle>
            <CardDescription>
              Filter by Credit, Debit, or Purchase to edit codes, names, or colors
            </CardDescription>
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <Input
              type="search"
              aria-label="Search categories"
              placeholder="Search code or name..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-9"
            />
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "all", label: `All (${counts.all})` },
                { id: "expense", label: `Debit (${counts.expense})` },
                { id: "income", label: `Credit (${counts.income})` },
                { id: "purchase", label: `Purchase (${counts.purchase})` },
              ] as const
            ).map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setTypeFilter(pill.id)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  typeFilter === pill.id
                    ? "border-brand-700 bg-brand-50 text-brand-800"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No categories match your current filter.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: c.color }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900">
                        {c.code ? (
                          <span className="mr-1.5 font-mono font-semibold text-brand-700">
                            {c.code}
                          </span>
                        ) : null}
                        {c.name}
                      </p>
                      <div className="mt-0.5 flex items-center gap-1.5">
                        <Badge
                          variant={
                            c.type === "income"
                              ? "income"
                              : c.type === "expense"
                                ? "expense"
                                : "transfer"
                          }
                          className="text-[10px] px-1.5 py-0"
                        >
                          {c.type === "income"
                            ? "Credit"
                            : c.type === "expense"
                              ? "Debit"
                              : "Purchase"}
                        </Badge>
                        {c.isSystem ? (
                          <span className="text-[10px] text-slate-400">
                            System
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Edit category ${c.name}`}
                      onClick={() => onEditCategory(c)}
                    >
                      <Edit3
                        className="h-3.5 w-3.5 text-slate-500"
                        aria-hidden="true"
                      />
                    </Button>
                    {!c.isSystem ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Delete category ${c.name}`}
                        onClick={() => onDeleteCategory(c)}
                      >
                        <Trash2
                          className="h-3.5 w-3.5 text-rose-600"
                          aria-hidden="true"
                        />
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
