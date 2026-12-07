"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Loader2, Plus, X } from "lucide-react";
import {
  type CategoryOption,
  filterCategoryOptions,
  findExactCategoryMatch,
} from "@/lib/category-utils";
import { cn } from "@/lib/utils";

interface DropdownPosition {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
  placeAbove: boolean;
}

export interface CategoryComboboxProps {
  id?: string;
  ariaLabel: string;
  categories: CategoryOption[];
  valueId: string;
  valueName: string;
  placeholder?: string;
  onChangeText: (text: string) => void;
  onSelectCategory: (category: CategoryOption | null) => void;
  onCreateCategory: (name: string) => Promise<CategoryOption | null>;
}

export function CategoryCombobox({
  id,
  ariaLabel,
  categories,
  valueId,
  valueName,
  placeholder = "Type to search or add...",
  onChangeText,
  onSelectCategory,
  onCreateCategory,
}: CategoryComboboxProps) {
  const instanceId = React.useId();
  const listboxId = `${instanceId}-listbox`;

  const wrapperRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const listboxRef = React.useRef<HTMLDivElement>(null);

  const [isOpen, setIsOpen] = React.useState(false);
  const [filterActive, setFilterActive] = React.useState(false);
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [creating, setCreating] = React.useState(false);
  const [position, setPosition] = React.useState<DropdownPosition | null>(null);

  const filtered = React.useMemo(
    () =>
      filterCategoryOptions(
        categories,
        valueId && !filterActive ? "" : valueName
      ),
    [categories, valueId, filterActive, valueName]
  );

  const trimmedQuery = valueName.trim();
  const exactMatch = React.useMemo(
    () => findExactCategoryMatch(categories, trimmedQuery),
    [categories, trimmedQuery]
  );

  const canCreateNew = trimmedQuery.length >= 2 && !exactMatch;
  const needsMoreCharsToCreate = trimmedQuery.length === 1 && !exactMatch;
  const totalOptions = filtered.length + (canCreateNew ? 1 : 0);

  const updatePosition = React.useCallback(() => {
    const input = inputRef.current;
    if (!input) return;
    const rect = input.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const viewportWidth = window.innerWidth;

    const spaceBelow = viewportHeight - rect.bottom - 8;
    const spaceAbove = rect.top - 8;
    const placeAbove = spaceBelow < 210 && spaceAbove > spaceBelow;
    const availableSpace = placeAbove ? spaceAbove : spaceBelow;
    const maxHeight = Math.max(140, Math.min(260, availableSpace));
    const width = Math.min(Math.max(rect.width, 240), viewportWidth - 16);
    const left = Math.max(8, Math.min(rect.left, viewportWidth - width - 8));

    setPosition({
      top: placeAbove ? rect.top - 4 : rect.bottom + 4,
      left,
      width,
      maxHeight,
      placeAbove,
    });
  }, []);

  React.useEffect(() => {
    if (!isOpen) return;
    updatePosition();

    const handleReposition = () => updatePosition();
    window.addEventListener("resize", handleReposition);
    window.addEventListener("scroll", handleReposition, true);
    return () => {
      window.removeEventListener("resize", handleReposition);
      window.removeEventListener("scroll", handleReposition, true);
    };
  }, [isOpen, updatePosition]);

  React.useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (wrapperRef.current?.contains(target)) return;
      if (listboxRef.current?.contains(target)) return;
      setIsOpen(false);
    };

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [isOpen]);

  React.useEffect(() => {
    setActiveIndex(0);
  }, [valueName, isOpen]);

  React.useEffect(() => {
    if (!isOpen || totalOptions === 0) return;
    const activeEl = listboxRef.current?.querySelector<HTMLElement>(
      `#${CSS.escape(`${instanceId}-opt-${activeIndex}`)}`
    );
    activeEl?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, isOpen, totalOptions, instanceId]);

  function handleSelect(cat: CategoryOption) {
    setFilterActive(false);
    onSelectCategory(cat);
    setIsOpen(false);
  }

  async function handleCreate() {
    if (!canCreateNew || creating) return;
    setCreating(true);
    try {
      const created = await onCreateCategory(trimmedQuery);
      if (created) {
        setFilterActive(false);
        onSelectCategory(created);
        setIsOpen(false);
      }
    } finally {
      setCreating(false);
    }
  }

  function handleInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    setFilterActive(true);
    onChangeText(e.target.value);
    if (!isOpen) setIsOpen(true);
  }

  function handleInputBlur() {
    if (!valueId && trimmedQuery && exactMatch) {
      onSelectCategory(exactMatch);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.nativeEvent.isComposing || e.keyCode === 229) {
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        return;
      }
      if (totalOptions > 0) {
        setActiveIndex((prev) => (prev + 1) % totalOptions);
      }
      return;
    }

    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        return;
      }
      if (totalOptions > 0) {
        setActiveIndex((prev) => (prev - 1 + totalOptions) % totalOptions);
      }
      return;
    }

    if (e.key === "Enter") {
      if (!isOpen) return;
      if (totalOptions > 0) {
        e.preventDefault();
        if (activeIndex < filtered.length) {
          handleSelect(filtered[activeIndex]);
        } else if (canCreateNew) {
          void handleCreate();
        }
      }
      return;
    }

    if (e.key === "Escape") {
      if (isOpen) {
        e.preventDefault();
        e.stopPropagation();
        setIsOpen(false);
      }
      return;
    }

    if (e.key === "Tab") {
      setIsOpen(false);
    }
  }

  const activeOptionId =
    isOpen && totalOptions > 0 ? `${instanceId}-opt-${activeIndex}` : undefined;

  const portalTarget =
    typeof document !== "undefined"
      ? (wrapperRef.current?.closest("dialog") ?? document.body)
      : null;

  const dropdown =
    isOpen && position && portalTarget
      ? createPortal(
          <div
            ref={listboxRef}
            id={listboxId}
            role="listbox"
            aria-label={`${ariaLabel} suggestions`}
            data-combobox-open="true"
            style={{
              position: "fixed",
              top: position.placeAbove ? undefined : position.top,
              bottom: position.placeAbove
                ? window.innerHeight - position.top
                : undefined,
              left: position.left,
              width: position.width,
              maxHeight: position.maxHeight,
              zIndex: 70,
            }}
            className="overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 shadow-lg ring-1 ring-slate-900/5"
          >
            {filtered.length > 0 ? (
              filtered.map((cat, idx) => {
                const isSelected = cat.id === valueId;
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={cat.id}
                    id={`${instanceId}-opt-${idx}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => handleSelect(cat)}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-xs transition-colors cursor-pointer",
                      isActive
                        ? "bg-brand-50 text-brand-900"
                        : "text-slate-700 hover:bg-slate-100"
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      {cat.code ? (
                        <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                          {cat.code}
                        </span>
                      ) : null}
                      <span className="truncate font-medium">{cat.name}</span>
                    </span>
                    {isSelected ? (
                      <Check
                        className="h-3.5 w-3.5 shrink-0 text-brand-700"
                        aria-hidden="true"
                      />
                    ) : null}
                  </button>
                );
              })
            ) : !canCreateNew && !needsMoreCharsToCreate ? (
              <p className="px-2.5 py-2 text-xs text-slate-500">
                No categories found. Type a name to add a new one.
              </p>
            ) : null}

            {needsMoreCharsToCreate ? (
              <p className="px-2.5 py-2 text-[11px] text-slate-500">
                Type at least 2 characters to add &ldquo;{trimmedQuery}&rdquo; as a new category.
              </p>
            ) : null}

            {canCreateNew ? (
              <button
                id={`${instanceId}-opt-${filtered.length}`}
                type="button"
                role="option"
                aria-selected={false}
                disabled={creating}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActiveIndex(filtered.length)}
                onClick={() => void handleCreate()}
                className={cn(
                  "flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs font-semibold transition-colors cursor-pointer",
                  filtered.length > 0 ? "mt-1 border-t border-slate-100 pt-2" : "",
                  activeIndex === filtered.length
                    ? "bg-brand-50 text-brand-800"
                    : "text-brand-700 hover:bg-brand-50/70"
                )}
              >
                {creating ? (
                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
                ) : (
                  <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                <span className="truncate">
                  {creating
                    ? `Adding "${trimmedQuery}"...`
                    : `Add "${trimmedQuery}" as new category`}
                </span>
              </button>
            ) : null}
          </div>,
          portalTarget
        )
      : null;

  return (
    <div ref={wrapperRef} className="relative">
      <input
        ref={inputRef}
        id={id}
        type="text"
        role="combobox"
        aria-label={ariaLabel}
        aria-autocomplete="list"
        aria-expanded={isOpen}
        aria-controls={isOpen ? listboxId : undefined}
        aria-activedescendant={activeOptionId}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        placeholder={placeholder}
        value={valueName}
        onFocus={() => {
          setFilterActive(false);
          setIsOpen(true);
        }}
        onClick={() => {
          if (!isOpen) {
            setFilterActive(false);
            setIsOpen(true);
          }
        }}
        onChange={handleInputChange}
        onBlur={handleInputBlur}
        onKeyDown={handleKeyDown}
        className="flex h-9 w-full min-w-0 rounded-lg border border-slate-300 bg-white pl-2.5 pr-12 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 transition-colors hover:border-slate-400 focus:border-brand-600"
      />
      <div className="absolute inset-y-0 right-1 flex items-center gap-0.5">
        {valueName ? (
          <button
            type="button"
            tabIndex={-1}
            aria-label="Clear category"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              onSelectCategory(null);
              setIsOpen(true);
              inputRef.current?.focus();
            }}
            className="inline-flex h-6 w-6 items-center justify-center rounded text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : null}
        <button
          type="button"
          tabIndex={-1}
          aria-label={isOpen ? "Hide category suggestions" : "Show category suggestions"}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            setIsOpen((prev) => !prev);
            inputRef.current?.focus();
          }}
          className="inline-flex h-6 w-6 items-center justify-center rounded text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
        >
          <ChevronDown
            className={cn(
              "h-3.5 w-3.5 transition-transform",
              isOpen ? "rotate-180" : ""
            )}
            aria-hidden="true"
          />
        </button>
      </div>
      {dropdown}
    </div>
  );
}
