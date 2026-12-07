export interface CategoryOption {
  id: string;
  code?: string | null;
  name: string;
  type: string;
}

/**
 * Filter categories by whitespace-separated tokens against name and code,
 * ranking exact/prefix matches ahead of mid-string matches.
 */
export function filterCategoryOptions<T extends CategoryOption>(
  categories: T[],
  query: string
): T[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return categories;

  const tokens = normalized.split(/\s+/).filter(Boolean);
  const matches = categories.filter((cat) => {
    const haystack = `${cat.code ?? ""} ${cat.name}`.toLowerCase();
    return tokens.every((token) => haystack.includes(token));
  });

  return matches.sort((a, b) => {
    const aName = a.name.toLowerCase();
    const bName = b.name.toLowerCase();
    const aCode = (a.code ?? "").toLowerCase();
    const bCode = (b.code ?? "").toLowerCase();

    const aExact = aName === normalized || aCode === normalized ? 0 : 1;
    const bExact = bName === normalized || bCode === normalized ? 0 : 1;
    if (aExact !== bExact) return aExact - bExact;

    const aStarts =
      aName.startsWith(normalized) || aCode.startsWith(normalized) ? 0 : 1;
    const bStarts =
      bName.startsWith(normalized) || bCode.startsWith(normalized) ? 0 : 1;
    if (aStarts !== bStarts) return aStarts - bStarts;

    return aName.localeCompare(bName);
  });
}

/**
 * Find an existing category matching the input name case-insensitively.
 */
export function findExactCategoryMatch<T extends CategoryOption>(
  categories: T[],
  name: string
): T | undefined {
  const normalized = name.trim().toLowerCase();
  if (!normalized) return undefined;
  return categories.find(
    (cat) => cat.name.trim().toLowerCase() === normalized
  );
}
