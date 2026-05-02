import type { IssueStatus, IssuePriority } from "@prisma/client";

export function StatusIcon({ status }: { status: IssueStatus }) {
  const map: Record<IssueStatus, { color: string; symbol: string }> = {
    BACKLOG:     { color: "#6B7280", symbol: "○" },
    TODO:        { color: "#94A3B8", symbol: "◎" },
    IN_PROGRESS: { color: "#F59E0B", symbol: "◑" },
    IN_REVIEW:   { color: "#8B5CF6", symbol: "◕" },
    DONE:        { color: "#10B981", symbol: "●" },
    CANCELLED:   { color: "#EF4444", symbol: "⊗" },
  };

  const { color, symbol } = map[status];
  return (
    <span style={{ color }} className="text-base leading-none w-4 h-4 flex items-center justify-center">
      {symbol}
    </span>
  );
}

export function PriorityIcon({ priority }: { priority: IssuePriority }) {
  const map: Record<IssuePriority, { color: string; symbol: string }> = {
    URGENT: { color: "#EF4444", symbol: "⚡" },
    HIGH:   { color: "#F97316", symbol: "▲" },
    MEDIUM: { color: "#F59E0B", symbol: "■" },
    LOW:    { color: "#3B82F6", symbol: "▼" },
    NONE:   { color: "#374151", symbol: "·" },
  };

  const { color, symbol } = map[priority];
  return (
    <span style={{ color }} className="text-sm leading-none w-4 h-4 flex items-center justify-center">
      {symbol}
    </span>
  );
}
