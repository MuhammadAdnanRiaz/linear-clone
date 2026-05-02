"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { IssueRow } from "./issue-row";
import { IssueDrawer } from "./issue-drawer";
import { CreateIssueModal } from "./create-issue-modal";
import { useRealtimeIssues } from "@/hooks/use-realtime-issues";
import type { IssueStatus, IssuePriority } from "@prisma/client";

export interface IssueItem {
  id: string;
  title: string;
  status: IssueStatus;
  priority: IssuePriority;
  assignee: { id: string; name: string | null; image: string | null } | null;
  labels: Array<{ label: { id: string; name: string; color: string } }>;
  createdAt: Date | string;
  version: number;
}

interface Label {
  id: string;
  name: string;
  color: string;
}

interface ActiveFilters {
  status?: string;
  priority?: string;
  assignee?: string;
  label?: string;
}

interface IssueListProps {
  issues: IssueItem[];
  teamId: string;
  teamSlug: string;
  currentUserId: string;
  members: Array<{ id: string; name: string | null; image: string | null }>;
  labels?: Label[];
  activeFilters?: ActiveFilters;
}

export function IssueList({ issues: initialIssues, teamId, teamSlug, currentUserId, members, labels = [], activeFilters }: IssueListProps) {
  const [issues, setIssues] = useState<IssueItem[]>(initialIssues);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [openIssueId, setOpenIssueId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const qc = useQueryClient();
  const router = useRouter();

  function applyFilter(key: string, value: string | undefined) {
    const base = `/team/${teamSlug}/issues`;
    const params = new URLSearchParams();
    const current: ActiveFilters = activeFilters ?? {};
    const next = { ...current, [key]: value };
    Object.entries(next).forEach(([k, v]) => v && params.set(k, v));
    router.push(`${base}?${params.toString()}`);
  }

  function clearFilters() {
    router.push(`/team/${teamSlug}/issues`);
  }

  const hasFilters = activeFilters && Object.values(activeFilters).some(Boolean);

  // Realtime sync from other users
  useRealtimeIssues({
    teamId,
    currentUserId,
    onIssueCreated: (issue) => setIssues((prev) => [issue, ...prev]),
    onIssueUpdated: (updated) =>
      setIssues((prev) => prev.map((i) => (i.id === updated.id ? updated : i))),
  });

  // Keyboard navigation
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement).tagName;
      if (["INPUT", "TEXTAREA"].includes(tag)) return;

      if (e.key === "c" || e.key === "C") {
        setShowCreate(true);
        return;
      }

      if (openIssueId) {
        if (e.key === "Escape") setOpenIssueId(null);
        return;
      }

      if (e.key === "j" || e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIdx((i) => (i === null ? 0 : Math.min(i + 1, issues.length - 1)));
      } else if (e.key === "k" || e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIdx((i) => (i === null ? issues.length - 1 : Math.max(i - 1, 0)));
      } else if (e.key === "Enter" && selectedIdx !== null) {
        setOpenIssueId(issues[selectedIdx].id);
      } else if (e.key === "Escape") {
        setSelectedIdx(null);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [issues, selectedIdx, openIssueId]);

  const updateIssueMutation = useMutation({
    mutationFn: async (data: { id: string; [key: string]: unknown }) => {
      const res = await fetch(`/api/issues/${data.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Update failed");
      return res.json();
    },
    onMutate: async (data) => {
      // Optimistic update
      setIssues((prev) =>
        prev.map((issue) =>
          issue.id === data.id ? { ...issue, ...data } : issue
        )
      );
    },
    onError: (_err, _data, _ctx) => {
      // Revert on error — refetch
      qc.invalidateQueries({ queryKey: ["issues", teamId] });
    },
  });

  const onIssueCreated = useCallback((issue: IssueItem) => {
    setIssues((prev) => [issue, ...prev]);
    setShowCreate(false);
  }, []);

  const openIssue = openIssueId ? issues.find((i) => i.id === openIssueId) ?? null : null;

  return (
    <>
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-800">
        <div className="flex items-center gap-3">
          <h1 className="text-sm font-medium text-white">All Issues</h1>
          <span className="text-xs text-neutral-500">{issues.length}</span>
          {hasFilters && (
            <button
              onClick={clearFilters}
              className="text-xs text-indigo-400 hover:text-indigo-300 transition-colors"
            >
              Clear filters
            </button>
          )}
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 rounded-md text-xs text-neutral-300 transition-colors"
        >
          <span className="text-base leading-none">+</span>
          New issue
          <kbd className="ml-1 text-neutral-600 text-xs">C</kbd>
        </button>
      </div>

      {/* Filter bar */}
      <div className="flex items-center gap-2 px-6 py-2 border-b border-neutral-800/60 flex-wrap">
        <select
          value={activeFilters?.status ?? ""}
          onChange={(e) => applyFilter("status", e.target.value || undefined)}
          className="text-xs bg-neutral-800 border border-neutral-700 rounded px-2 py-1 text-neutral-300 outline-none"
        >
          <option value="">Status</option>
          {["BACKLOG","TODO","IN_PROGRESS","IN_REVIEW","DONE","CANCELLED"].map((s) => (
            <option key={s} value={s}>{s.replace("_"," ")}</option>
          ))}
        </select>

        <select
          value={activeFilters?.priority ?? ""}
          onChange={(e) => applyFilter("priority", e.target.value || undefined)}
          className="text-xs bg-neutral-800 border border-neutral-700 rounded px-2 py-1 text-neutral-300 outline-none"
        >
          <option value="">Priority</option>
          {["URGENT","HIGH","MEDIUM","LOW","NONE"].map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>

        <select
          value={activeFilters?.assignee ?? ""}
          onChange={(e) => applyFilter("assignee", e.target.value || undefined)}
          className="text-xs bg-neutral-800 border border-neutral-700 rounded px-2 py-1 text-neutral-300 outline-none"
        >
          <option value="">Assignee</option>
          <option value="me">Assigned to me</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>{m.name ?? m.id}</option>
          ))}
        </select>

        {labels.length > 0 && (
          <select
            value={activeFilters?.label ?? ""}
            onChange={(e) => applyFilter("label", e.target.value || undefined)}
            className="text-xs bg-neutral-800 border border-neutral-700 rounded px-2 py-1 text-neutral-300 outline-none"
          >
            <option value="">Label</option>
            {labels.map((l) => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>
        )}
      </div>

      {/* Issue list */}
      <div ref={listRef} className="flex-1 overflow-y-auto">
        {issues.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-neutral-600">
            <p className="text-sm">No issues yet</p>
            <p className="text-xs mt-1">Press C to create one</p>
          </div>
        ) : (
          <div className="divide-y divide-neutral-800/60">
            {issues.map((issue, idx) => (
              <IssueRow
                key={issue.id}
                issue={issue}
                selected={selectedIdx === idx}
                onClick={() => {
                  setSelectedIdx(idx);
                  setOpenIssueId(issue.id);
                }}
                onStatusChange={(status) =>
                  updateIssueMutation.mutate({ id: issue.id, status })
                }
                onPriorityChange={(priority) =>
                  updateIssueMutation.mutate({ id: issue.id, priority })
                }
              />
            ))}
          </div>
        )}
      </div>

      {/* Keyboard hints */}
      <div className="px-6 py-2 border-t border-neutral-800 flex gap-4 text-xs text-neutral-600">
        <span><kbd>J/K</kbd> navigate</span>
        <span><kbd>Enter</kbd> open</span>
        <span><kbd>C</kbd> create</span>
        <span><kbd>Esc</kbd> close</span>
      </div>

      {/* Issue drawer */}
      {openIssue && (
        <IssueDrawer
          issue={openIssue}
          teamSlug={teamSlug}
          currentUserId={currentUserId}
          members={members}
          onClose={() => setOpenIssueId(null)}
          onUpdate={(data) => updateIssueMutation.mutate({ id: openIssue.id, ...data })}
        />
      )}

      {/* Create issue modal */}
      {showCreate && (
        <CreateIssueModal
          teamId={teamId}
          members={members}
          onClose={() => setShowCreate(false)}
          onCreated={onIssueCreated}
        />
      )}
    </>
  );
}
