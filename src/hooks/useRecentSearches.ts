import { useCallback, useEffect, useState } from 'react';

const RECENT_SEARCHES_STORAGE_KEY = 'cadence_recent_searches_v1';
const MAX_RECENT_SEARCHES = 8;

function sanitizeRecentSearches(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const cleaned: string[] = [];

  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    cleaned.push(trimmed);
    if (cleaned.length >= MAX_RECENT_SEARCHES) break;
  }

  return cleaned;
}

function loadRecentSearches(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCHES_STORAGE_KEY);
    if (!raw) return [];
    return sanitizeRecentSearches(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function useRecentSearches() {
  const [recentSearches, setRecentSearches] = useState<string[]>(loadRecentSearches);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        RECENT_SEARCHES_STORAGE_KEY,
        JSON.stringify(recentSearches)
      );
    } catch {
      // Ignore storage quota or private mode errors
    }
  }, [recentSearches]);

  const addRecentSearch = useCallback((rawQuery: string) => {
    const trimmed = rawQuery.trim();
    if (!trimmed) return;

    setRecentSearches((prev) => {
      const normalized = trimmed.toLowerCase();
      const filtered = prev.filter((item) => item.toLowerCase() !== normalized);
      return [trimmed, ...filtered].slice(0, MAX_RECENT_SEARCHES);
    });
  }, []);

  const removeRecentSearch = useCallback((queryToRemove: string) => {
    const normalized = queryToRemove.trim().toLowerCase();
    setRecentSearches((prev) =>
      prev.filter((item) => item.toLowerCase() !== normalized)
    );
  }, []);

  const clearRecentSearches = useCallback(() => {
    setRecentSearches([]);
  }, []);

  return {
    recentSearches,
    addRecentSearch,
    removeRecentSearch,
    clearRecentSearches,
  };
}
