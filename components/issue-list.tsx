"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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

interface IssueListProps {
  issues: IssueItem[];
  teamId: string;
  teamSlug: string;
  currentUserId: string;
  members: Array<{ id: string; name: string | null; image: string | null }>;
}

export function IssueList({ issues: initialIssues, teamId, teamSlug, currentUserId, members }: IssueListProps) {
  const [issues, setIssues] = useState<IssueItem[]>(initialIssues);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [openIssueId, setOpenIssueId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const qc = useQueryClient();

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
