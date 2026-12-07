import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Clock, Search, X } from 'lucide-react';

interface SearchBarProps {
  inputRef: React.RefObject<HTMLInputElement | null>;
  value: string;
  onChange: (value: string) => void;
  recentSearches: string[];
  onCommitSearch: (query: string) => void;
  onRemoveRecent: (query: string) => void;
  onClearRecent: () => void;
}

export function SearchBar({
  inputRef,
  value,
  onChange,
  recentSearches,
  onCommitSearch,
  onRemoveRecent,
  onClearRecent,
}: SearchBarProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);

  const visibleRecentSearches = useMemo(() => {
    const trimmed = value.trim().toLowerCase();
    if (!trimmed) return recentSearches;
    return recentSearches.filter((item) => {
      const lower = item.toLowerCase();
      return lower.includes(trimmed) && lower !== trimmed;
    });
  }, [recentSearches, value]);

  const showDropdown = isOpen && visibleRecentSearches.length > 0;
  const activeOptionIndex =
    highlightedIndex >= 0 && highlightedIndex < visibleRecentSearches.length
      ? highlightedIndex
      : -1;

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setIsOpen(false);
        setHighlightedIndex(-1);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [isOpen]);

  const applyRecentSearch = (query: string) => {
    onChange(query);
    onCommitSearch(query);
    setIsOpen(false);
    setHighlightedIndex(-1);
  };

  const handleClearInput = () => {
    if (value.trim()) {
      onCommitSearch(value.trim());
    }
    onChange('');
    setIsOpen(recentSearches.length > 0);
    setHighlightedIndex(-1);
    inputRef.current?.focus();
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      if (visibleRecentSearches.length === 0) return;
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        setHighlightedIndex(0);
      } else {
        setHighlightedIndex((prev) =>
          prev < visibleRecentSearches.length - 1 ? prev + 1 : 0
        );
      }
      return;
    }

    if (e.key === 'ArrowUp') {
      if (visibleRecentSearches.length === 0) return;
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        setHighlightedIndex(visibleRecentSearches.length - 1);
      } else {
        setHighlightedIndex((prev) =>
          prev <= 0 ? visibleRecentSearches.length - 1 : prev - 1
        );
      }
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      if (showDropdown && activeOptionIndex >= 0) {
        applyRecentSearch(visibleRecentSearches[activeOptionIndex]);
        return;
      }
      if (value.trim()) {
        onCommitSearch(value.trim());
      }
      setIsOpen(false);
      setHighlightedIndex(-1);
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (showDropdown) {
        setIsOpen(false);
        setHighlightedIndex(-1);
        return;
      }
      if (value) {
        if (value.trim()) {
          onCommitSearch(value.trim());
        }
        onChange('');
        return;
      }
      inputRef.current?.blur();
    }
  };

  const handleBlur = (e: React.FocusEvent<HTMLDivElement>) => {
    const nextFocused = e.relatedTarget as Node | null;
    if (nextFocused && containerRef.current?.contains(nextFocused)) {
      return;
    }
    if (value.trim()) {
      onCommitSearch(value.trim());
    }
    setIsOpen(false);
    setHighlightedIndex(-1);
  };

  return (
    <div ref={containerRef} onBlur={handleBlur} className="relative flex-1">
      <Search
        className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
        aria-hidden="true"
      />
      <input
        ref={inputRef}
        type="text"
        role="combobox"
        aria-expanded={showDropdown}
        aria-controls="recent-searches-listbox"
        aria-autocomplete="list"
        aria-activedescendant={
          showDropdown && activeOptionIndex >= 0
            ? `recent-search-option-${activeOptionIndex}`
            : undefined
        }
        value={value}
        onFocus={() => {
          setIsOpen(true);
          setHighlightedIndex(-1);
        }}
        onClick={() => {
          if (!isOpen) setIsOpen(true);
        }}
        onChange={(e) => {
          onChange(e.target.value);
          setIsOpen(true);
          setHighlightedIndex(-1);
        }}
        onKeyDown={handleInputKeyDown}
        placeholder="Search tasks…"
        aria-label="Search tasks"
        className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-14 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400"
      />

      <div className="absolute right-2.5 top-1/2 flex -translate-y-1/2 items-center gap-1">
        {value ? (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleClearInput}
            aria-label="Clear search"
            className="rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : (
          <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] text-slate-400 dark:border-slate-700 dark:bg-slate-800">
            /
          </kbd>
        )}
      </div>

      {showDropdown && (
        <div className="absolute left-0 right-0 top-full z-30 mt-1.5 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 px-3 py-2 dark:border-slate-800">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {value.trim() ? 'Matching recent searches' : 'Recent searches'}
            </span>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onClearRecent();
                setIsOpen(false);
                setHighlightedIndex(-1);
              }}
              className="text-xs font-medium text-slate-500 transition-colors hover:text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-400 dark:hover:text-slate-100"
            >
              Clear all
            </button>
          </div>

          <ul
            id="recent-searches-listbox"
            role="listbox"
            aria-label="Recent searches"
            className="max-h-60 overflow-y-auto py-1"
          >
            {visibleRecentSearches.map((query, index) => {
              const isHighlighted = index === activeOptionIndex;
              return (
                <li
                  key={query}
                  id={`recent-search-option-${index}`}
                  role="option"
                  aria-selected={isHighlighted}
                  className={`flex items-center justify-between gap-2 px-2 py-0.5 transition-colors ${
                    isHighlighted
                      ? 'bg-slate-100 dark:bg-slate-800'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => setHighlightedIndex(index)}
                    onClick={() => applyRecentSearch(query)}
                    className="flex min-w-0 flex-1 items-center gap-2.5 rounded px-1.5 py-1.5 text-left text-sm text-slate-700 focus-visible:outline-none dark:text-slate-200"
                  >
                    <Clock
                      className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-500"
                      aria-hidden="true"
                    />
                    <span className="truncate">{query}</span>
                  </button>

                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      onRemoveRecent(query);
                      setHighlightedIndex(-1);
                    }}
                    aria-label={`Remove ${query} from recent searches`}
                    title="Remove from recent searches"
                    className="rounded p-1 text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700 shrink-0 dark:text-slate-500 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="border-t border-slate-100 px-3 py-1.5 text-[11px] text-slate-400 dark:border-slate-800 dark:text-slate-500">
            ↑↓ navigate · Enter apply · Esc close
          </div>
        </div>
      )}
    </div>
  );
}
