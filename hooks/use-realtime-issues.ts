"use client";

import { useEffect } from "react";
import { pusherClient } from "@/lib/pusher-client";
import type { IssueItem } from "@/components/issue-list";

interface UseRealtimeIssuesOptions {
  teamId: string;
  currentUserId: string;
  onIssueCreated: (issue: IssueItem) => void;
  onIssueUpdated: (issue: IssueItem) => void;
}

export function useRealtimeIssues({
  teamId,
  currentUserId,
  onIssueCreated,
  onIssueUpdated,
}: UseRealtimeIssuesOptions) {
  useEffect(() => {
    const channel = pusherClient.subscribe(`private-team-${teamId}`);

    channel.bind("issue:created", (data: { issue: IssueItem; createdBy: string }) => {
      // Skip own events — we already applied optimistic update
      if (data.createdBy === currentUserId) return;
      onIssueCreated(data.issue);
    });

    channel.bind("issue:updated", (data: { issue: IssueItem; updatedBy: string }) => {
      if (data.updatedBy === currentUserId) return;
      onIssueUpdated(data.issue);
    });

    return () => {
      channel.unbind_all();
      pusherClient.unsubscribe(`private-team-${teamId}`);
    };
  }, [teamId, currentUserId, onIssueCreated, onIssueUpdated]);
}
