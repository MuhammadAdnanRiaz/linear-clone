"use client";

import type { IssuePriority, IssueStatus } from "@prisma/client";
import { StatusIcon, PriorityIcon } from "./issue-icons";
import type { IssueItem } from "./issue-list";

interface IssueRowProps {
  issue: IssueItem;
  selected: boolean;
  onClick: () => void;
  onStatusChange: (status: IssueStatus) => void;
  onPriorityChange: (priority: IssuePriority) => void;
}

export function IssueRow({ issue, selected, onClick, onStatusChange, onPriorityChange }: IssueRowProps) {
  return (
    <div
      className={`group flex items-center gap-3 px-6 py-2.5 cursor-pointer transition-colors ${
        selected ? "bg-neutral-800" : "hover:bg-neutral-800/50"
      }`}
      onClick={onClick}
      tabIndex={0}
      onKeyDown={(e) => e.key === "Enter" && onClick()}
    >
      {/* Priority */}
      <button
        className="flex-shrink-0 opacity-60 hover:opacity-100 transition-opacity"
        onClick={(e) => {
          e.stopPropagation();
          const priorities: IssuePriority[] = ["URGENT", "HIGH", "MEDIUM", "LOW", "NONE"];
          const next = priorities[(priorities.indexOf(issue.priority) + 1) % priorities.length];
          onPriorityChange(next);
        }}
        title={`Priority: ${issue.priority}`}
      >
        <PriorityIcon priority={issue.priority} />
      </button>

      {/* Status */}
      <button
        className="flex-shrink-0"
        onClick={(e) => {
          e.stopPropagation();
          const statuses: IssueStatus[] = ["BACKLOG", "TODO", "IN_PROGRESS", "IN_REVIEW", "DONE", "CANCELLED"];
          const next = statuses[(statuses.indexOf(issue.status) + 1) % statuses.length];
          onStatusChange(next);
        }}
        title={`Status: ${issue.status}`}
      >
        <StatusIcon status={issue.status} />
      </button>

      {/* Title */}
      <span className="flex-1 text-sm text-neutral-200 truncate">{issue.title}</span>

      {/* Labels */}
      {issue.labels.slice(0, 2).map(({ label }) => (
        <span
          key={label.id}
          className="hidden sm:flex items-center gap-1 px-1.5 py-0.5 rounded text-xs border border-neutral-700 text-neutral-400"
          style={{ borderColor: label.color + "40", color: label.color }}
        >
          {label.name}
        </span>
      ))}

      {/* Assignee */}
      {issue.assignee ? (
        <div
          className="w-5 h-5 rounded-full bg-neutral-700 flex items-center justify-center text-xs text-neutral-300 flex-shrink-0 overflow-hidden"
          title={issue.assignee.name ?? "Assignee"}
        >
          {issue.assignee.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={issue.assignee.image} alt={issue.assignee.name ?? ""} className="w-full h-full object-cover" />
          ) : (
            <span>{(issue.assignee.name ?? "?")[0].toUpperCase()}</span>
          )}
        </div>
      ) : (
        <div className="w-5 h-5 rounded-full border border-dashed border-neutral-700 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />
      )}
    </div>
  );
}
