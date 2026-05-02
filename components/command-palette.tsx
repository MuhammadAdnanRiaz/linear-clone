"use client";

import { useEffect, useRef, useState, useCallback, useTransition } from "react";
import { useRouter } from "next/navigation";

interface SearchResult {
  type: "issue" | "project" | "member";
  id: string;
  title: string;
  subtitle?: string;
  href: string;
}

interface CommandPaletteProps {
  teamSlug: string;
  teamId: string;
  onClose: () => void;
  onCreateIssue: () => void;
}

export function CommandPalette({ teamSlug, teamId, onClose, onCreateIssue }: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [isPending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const search = useCallback(
    (q: string) => {
      startTransition(async () => {
        if (!q.trim()) {
          setResults([]);
          return;
        }
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(q)}&teamId=${teamId}`
        );
        if (res.ok) {
          const data = await res.json();
          setResults(data.results ?? []);
          setSelectedIdx(0);
        }
      });
    },
    [teamId]
  );

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => search(query), 200);
    return () => clearTimeout(timer);
  }, [query, search]);

  const defaultActions = [
    {
      type: "action" as const,
      id: "create-issue",
      title: "Create new issue",
      subtitle: "Press C from issues list",
      icon: "+",
      action: () => {
        onClose();
        onCreateIssue();
      },
    },
    {
      type: "action" as const,
      id: "go-issues",
      title: "Go to Issues",
      subtitle: teamSlug,
      icon: "⊡",
      action: () => {
        router.push(`/team/${teamSlug}/issues`);
        onClose();
      },
    },
    {
      type: "action" as const,
      id: "go-projects",
      title: "Go to Projects",
      subtitle: teamSlug,
      icon: "◫",
      action: () => {
        router.push(`/team/${teamSlug}/projects`);
        onClose();
      },
    },
  ];

  const items =
    query.trim()
      ? results.map((r) => ({
          type: "result" as const,
          id: r.id,
          title: r.title,
          subtitle: `${r.type} · ${r.subtitle ?? ""}`,
          icon: r.type === "issue" ? "⊡" : r.type === "project" ? "◫" : "⊕",
          action: () => {
            router.push(r.href);
            onClose();
          },
        }))
      : defaultActions;

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIdx((i) => Math.min(i + 1, items.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIdx((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      items[selectedIdx]?.action();
    } else if (e.key === "Escape") {
      onClose();
    }
  }

  return (
    <>
      <div className="fixed inset-0 bg-black/60 z-50" onClick={onClose} />
      <div className="fixed inset-0 z-50 flex items-start justify-center pt-[15vh] px-4 pointer-events-none">
        <div
          className="w-full max-w-xl bg-[#1c1c1c] border border-neutral-700 rounded-xl shadow-2xl overflow-hidden pointer-events-auto"
          onKeyDown={handleKeyDown}
        >
          {/* Search input */}
          <div className="flex items-center gap-3 px-4 py-3 border-b border-neutral-800">
            <span className="text-neutral-500 text-sm">⌕</span>
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search issues, projects, members…"
              className="flex-1 bg-transparent text-sm text-white outline-none placeholder-neutral-600"
            />
            {isPending && (
              <span className="text-xs text-neutral-600">…</span>
            )}
            <kbd className="text-xs text-neutral-600 border border-neutral-700 rounded px-1">Esc</kbd>
          </div>

          {/* Results */}
          <div className="max-h-80 overflow-y-auto py-1">
            {items.length === 0 && query.trim() ? (
              <div className="px-4 py-6 text-center text-sm text-neutral-600">
                No results for &ldquo;{query}&rdquo;
              </div>
            ) : (
              items.map((item, idx) => (
                <button
                  key={item.id}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors ${
                    idx === selectedIdx ? "bg-neutral-800" : "hover:bg-neutral-800/50"
                  }`}
                  onClick={item.action}
                  onMouseEnter={() => setSelectedIdx(idx)}
                >
                  <span className="text-base text-neutral-500 w-4 text-center">{item.icon}</span>
                  <div className="min-w-0">
                    <p className="text-sm text-white truncate">{item.title}</p>
                    {item.subtitle && (
                      <p className="text-xs text-neutral-500 truncate">{item.subtitle}</p>
                    )}
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </>
  );
}
