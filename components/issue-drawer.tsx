"use client";

import { useEffect, useRef, useState } from "react";
import type { IssuePriority, IssueStatus } from "@prisma/client";
import { StatusIcon, PriorityIcon } from "./issue-icons";
import { IssueActivity } from "./issue-activity";
import type { IssueItem } from "./issue-list";

const STATUSES: IssueStatus[] = ["BACKLOG", "TODO", "IN_PROGRESS", "IN_REVIEW", "DONE", "CANCELLED"];
const PRIORITIES: IssuePriority[] = ["URGENT", "HIGH", "MEDIUM", "LOW", "NONE"];

interface IssueDrawerProps {
  issue: IssueItem;
  teamSlug: string;
  currentUserId: string;
  members: Array<{ id: string; name: string | null; image: string | null }>;
  onClose: () => void;
  onUpdate: (data: Partial<IssueItem>) => void;
}

export function IssueDrawer({ issue, currentUserId, members, onClose, onUpdate }: IssueDrawerProps) {
  const [editingTitle, setEditingTitle] = useState(false);
  const [title, setTitle] = useState(issue.title);
  const titleRef = useRef<HTMLInputElement>(null);

  // Focus title input when editing
  useEffect(() => {
    if (editingTitle) titleRef.current?.focus();
  }, [editingTitle]);

  // Sync title with issue prop
  useEffect(() => {
    setTitle(issue.title);
  }, [issue.title]);

  function handleTitleBlur() {
    setEditingTitle(false);
    if (title.trim() && title !== issue.title) {
      onUpdate({ title: title.trim() });
    } else {
      setTitle(issue.title);
    }
  }

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/40 z-40"
        onClick={onClose}
      />

      {/* Drawer */}
      <div className="fixed right-0 top-0 h-full w-[580px] max-w-full bg-[#141414] border-l border-neutral-800 z-50 flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-800">
          <div className="flex items-center gap-2">
            <StatusIcon status={issue.status} />
            <span className="text-xs text-neutral-500">{issue.status.replace("_", " ")}</span>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-neutral-500 hover:text-neutral-300 transition-colors rounded"
          >
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Title */}
          {editingTitle ? (
            <input
              ref={titleRef}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={handleTitleBlur}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleTitleBlur();
                if (e.key === "Escape") {
                  setTitle(issue.title);
                  setEditingTitle(false);
                }
              }}
              className="w-full text-lg font-semibold text-white bg-transparent border-b border-neutral-700 outline-none pb-1"
            />
          ) : (
            <h2
              className="text-lg font-semibold text-white cursor-text hover:text-neutral-100"
              onClick={() => setEditingTitle(true)}
            >
              {issue.title}
            </h2>
          )}

          {/* Properties */}
          <div className="space-y-3">
            {/* Status */}
            <PropertyRow label="Status">
              <select
                value={issue.status}
                onChange={(e) => onUpdate({ status: e.target.value as IssueStatus })}
                className="bg-neutral-800 border border-neutral-700 rounded px-2 py-1 text-sm text-white outline-none"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{s.replace("_", " ")}</option>
                ))}
              </select>
            </PropertyRow>

            {/* Priority */}
            <PropertyRow label="Priority">
              <div className="flex items-center gap-2">
                <PriorityIcon priority={issue.priority} />
                <select
                  value={issue.priority}
                  onChange={(e) => onUpdate({ priority: e.target.value as IssuePriority })}
                  className="bg-neutral-800 border border-neutral-700 rounded px-2 py-1 text-sm text-white outline-none"
                >
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
            </PropertyRow>

            {/* Assignee */}
            <PropertyRow label="Assignee">
              <select
                value={issue.assignee?.id ?? ""}
                onChange={(e) => onUpdate({ assignee: members.find((m) => m.id === e.target.value) ?? null })}
                className="bg-neutral-800 border border-neutral-700 rounded px-2 py-1 text-sm text-white outline-none"
              >
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>{m.name ?? m.id}</option>
                ))}
              </select>
            </PropertyRow>
          </div>

          {/* Activity & Comments */}
          <div className="border-t border-neutral-800 pt-6">
            <IssueActivity issueId={issue.id} currentUserId={currentUserId} />
          </div>
        </div>
      </div>
    </>
  );
}

function PropertyRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-4">
      <span className="w-24 text-xs text-neutral-500 flex-shrink-0">{label}</span>
      {children}
    </div>
  );
}
