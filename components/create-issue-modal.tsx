"use client";

import { useEffect, useRef, useState } from "react";
import type { IssueStatus, IssuePriority } from "@prisma/client";
import type { IssueItem } from "./issue-list";
import { PriorityIcon, StatusIcon } from "./issue-icons";

interface CreateIssueModalProps {
  teamId: string;
  members: Array<{ id: string; name: string | null; image: string | null }>;
  onClose: () => void;
  onCreated: (issue: IssueItem) => void;
}

export function CreateIssueModal({ teamId, members, onClose, onCreated }: CreateIssueModalProps) {
  const [title, setTitle] = useState("");
  const [status, setStatus] = useState<IssueStatus>("BACKLOG");
  const [priority, setPriority] = useState<IssuePriority>("NONE");
  const [assigneeId, setAssigneeId] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || loading) return;
    setLoading(true);

    const res = await fetch("/api/issues", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        teamId,
        title: title.trim(),
        status,
        priority,
        assigneeId: assigneeId || null,
      }),
    });

    if (res.ok) {
      const issue = await res.json();
      onCreated(issue);
    } else {
      setLoading(false);
    }
  }

  return (
    <>
      <div className="fixed inset-0 bg-black/60 z-50" onClick={onClose} />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
        <div
          className="w-full max-w-lg bg-[#1a1a1a] border border-neutral-700 rounded-xl shadow-2xl pointer-events-auto"
          onClick={(e) => e.stopPropagation()}
        >
          <form onSubmit={handleSubmit}>
            {/* Title */}
            <div className="px-5 pt-5">
              <input
                ref={titleRef}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Issue title"
                className="w-full text-base text-white bg-transparent outline-none placeholder-neutral-600"
              />
            </div>

            {/* Properties */}
            <div className="flex items-center gap-2 px-5 py-3 mt-2 border-t border-neutral-800">
              {/* Status */}
              <div className="flex items-center gap-1">
                <StatusIcon status={status} />
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as IssueStatus)}
                  className="text-xs text-neutral-400 bg-neutral-800 border border-neutral-700 rounded px-1.5 py-1 outline-none"
                >
                  {(["BACKLOG", "TODO", "IN_PROGRESS", "IN_REVIEW", "DONE"] as IssueStatus[]).map((s) => (
                    <option key={s} value={s}>{s.replace("_", " ")}</option>
                  ))}
                </select>
              </div>

              {/* Priority */}
              <div className="flex items-center gap-1">
                <PriorityIcon priority={priority} />
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as IssuePriority)}
                  className="text-xs text-neutral-400 bg-neutral-800 border border-neutral-700 rounded px-1.5 py-1 outline-none"
                >
                  {(["NONE", "LOW", "MEDIUM", "HIGH", "URGENT"] as IssuePriority[]).map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>

              {/* Assignee */}
              <select
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="text-xs text-neutral-400 bg-neutral-800 border border-neutral-700 rounded px-1.5 py-1 outline-none ml-auto"
              >
                <option value="">No assignee</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>{m.name ?? m.id}</option>
                ))}
              </select>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between px-5 py-3 border-t border-neutral-800">
              <button
                type="button"
                onClick={onClose}
                className="text-xs text-neutral-500 hover:text-neutral-300 transition-colors"
              >
                Cancel <kbd className="text-neutral-700">Esc</kbd>
              </button>
              <button
                type="submit"
                disabled={!title.trim() || loading}
                className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs rounded-md font-medium transition-colors disabled:opacity-50"
              >
                {loading ? "Creating…" : "Create issue"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </>
  );
}
