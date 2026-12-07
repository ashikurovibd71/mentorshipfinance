import { describe, expect, it } from "vitest";
import {
  type CategoryOption,
  filterCategoryOptions,
  findExactCategoryMatch,
} from "@/lib/category-utils";

const SAMPLE_CATEGORIES: CategoryOption[] = [
  { id: "1", code: "3001", name: "Teacher Honorarium", type: "expense" },
  { id: "2", code: "3002", name: "Office Rent", type: "expense" },
  { id: "3", code: "3003", name: "Internet & Utilities", type: "expense" },
  { id: "4", code: "3004", name: "Tea & Snacks", type: "expense" },
  { id: "5", code: null, name: "Rent Deposit", type: "expense" },
];

describe("category-utils", () => {
  it("returns all categories when query is empty or whitespace", () => {
    expect(filterCategoryOptions(SAMPLE_CATEGORIES, "")).toHaveLength(5);
    expect(filterCategoryOptions(SAMPLE_CATEGORIES, "   ")).toHaveLength(5);
  });

  it("matches categories by 1-2 letters or multiple words across name and code", () => {
    const tea = filterCategoryOptions(SAMPLE_CATEGORIES, "te");
    expect(tea.map((c) => c.name)).toEqual([
      "Tea & Snacks",
      "Teacher Honorarium",
      "Internet & Utilities",
    ]);

    const multiWord = filterCategoryOptions(SAMPLE_CATEGORIES, "3001 hon");
    expect(multiWord.map((c) => c.id)).toEqual(["1"]);

    const rent = filterCategoryOptions(SAMPLE_CATEGORIES, "rent");
    expect(rent.map((c) => c.name)).toEqual(["Rent Deposit", "Office Rent"]);
  });

  it("finds exact category matches case-insensitively and ignores whitespace", () => {
    expect(findExactCategoryMatch(SAMPLE_CATEGORIES, "  office rent ")?.id).toBe(
      "2"
    );
    expect(findExactCategoryMatch(SAMPLE_CATEGORIES, "Office")).toBeUndefined();
    expect(findExactCategoryMatch(SAMPLE_CATEGORIES, "")).toBeUndefined();
  });
});
