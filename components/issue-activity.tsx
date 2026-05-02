"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

interface Comment {
  id: string;
  body: string;
  createdAt: string;
  user: { id: string; name: string | null; image: string | null };
}

interface Activity {
  id: string;
  type: string;
  fromValue: string | null;
  toValue: string | null;
  createdAt: string;
  user: { id: string; name: string | null };
}

interface IssueDetail {
  comments: Comment[];
  activities: Activity[];
}

interface IssueActivityProps {
  issueId: string;
  currentUserId: string;
}

export function IssueActivity({ issueId, currentUserId }: IssueActivityProps) {
  const [comment, setComment] = useState("");
  const qc = useQueryClient();

  const { data } = useQuery<IssueDetail>({
    queryKey: ["issue", issueId],
    queryFn: () => fetch(`/api/issues/${issueId}`).then((r) => r.json()),
  });

  const addComment = useMutation({
    mutationFn: (body: string) =>
      fetch(`/api/issues/${issueId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      }).then((r) => r.json()),
    onSuccess: () => {
      setComment("");
      qc.invalidateQueries({ queryKey: ["issue", issueId] });
    },
  });

  const timeline = [
    ...(data?.activities ?? []).map((a) => ({ ...a, kind: "activity" as const })),
    ...(data?.comments ?? []).map((c) => ({ ...c, kind: "comment" as const })),
  ].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  function formatActivityLabel(a: Activity) {
    const name = a.user.name ?? "Someone";
    switch (a.type) {
      case "STATUS_CHANGED": return `${name} changed status from ${a.fromValue} to ${a.toValue}`;
      case "PRIORITY_CHANGED": return `${name} changed priority to ${a.toValue}`;
      case "ASSIGNEE_CHANGED": return `${name} changed assignee`;
      case "TITLE_CHANGED": return `${name} updated title`;
      case "COMMENT_ADDED": return null; // rendered as comment
      case "ISSUE_CREATED": return `${name} created this issue`;
      default: return `${name} updated issue`;
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-xs font-medium text-neutral-500 uppercase tracking-wider">Activity</p>

      <div className="space-y-3">
        {timeline.map((item) => {
          if (item.kind === "comment") {
            const c = item as Comment & { kind: "comment" };
            return (
              <div key={c.id} className="flex gap-3">
                <div className="w-6 h-6 rounded-full bg-neutral-700 flex items-center justify-center text-xs flex-shrink-0 overflow-hidden">
                  {c.user.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={c.user.image} alt="" className="w-full h-full object-cover" />
                  ) : (
                    (c.user.name ?? "?")[0].toUpperCase()
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-medium text-neutral-300">{c.user.name}</span>
                    <span className="text-xs text-neutral-600">
                      {new Date(c.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-sm text-neutral-300 whitespace-pre-wrap">{c.body}</p>
                </div>
              </div>
            );
          } else {
            const a = item as Activity & { kind: "activity" };
            const label = formatActivityLabel(a);
            if (!label) return null;
            return (
              <div key={a.id} className="flex items-center gap-2 text-xs text-neutral-500">
                <div className="w-1.5 h-1.5 rounded-full bg-neutral-700 flex-shrink-0" />
                <span>{label}</span>
                <span className="text-neutral-700">·</span>
                <span>{new Date(a.createdAt).toLocaleDateString()}</span>
              </div>
            );
          }
        })}
      </div>

      {/* Comment input */}
      <div className="pt-2">
        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && comment.trim()) {
              addComment.mutate(comment.trim());
            }
          }}
          placeholder="Add a comment… (Cmd+Enter to submit)"
          rows={3}
          className="w-full px-3 py-2 bg-neutral-800 border border-neutral-700 rounded-lg text-sm text-white placeholder-neutral-600 outline-none focus:border-neutral-600 resize-none"
        />
        <div className="flex justify-end mt-2">
          <button
            disabled={!comment.trim() || addComment.isPending}
            onClick={() => addComment.mutate(comment.trim())}
            className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs rounded-md font-medium transition-colors disabled:opacity-50"
          >
            {addComment.isPending ? "Posting…" : "Comment"}
          </button>
        </div>
      </div>
    </div>
  );
}
