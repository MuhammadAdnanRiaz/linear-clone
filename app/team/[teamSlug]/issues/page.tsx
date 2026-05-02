import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { IssueList } from "@/components/issue-list";
import type { IssueStatus, IssuePriority } from "@prisma/client";

interface IssuesPageProps {
  params: Promise<{ teamSlug: string }>;
  searchParams: Promise<{
    status?: string;
    priority?: string;
    assignee?: string;
    label?: string;
    project?: string;
  }>;
}

const VALID_STATUSES = ["BACKLOG", "TODO", "IN_PROGRESS", "IN_REVIEW", "DONE", "CANCELLED"] as const;
const VALID_PRIORITIES = ["URGENT", "HIGH", "MEDIUM", "LOW", "NONE"] as const;

export default async function IssuesPage({ params, searchParams }: IssuesPageProps) {
  const [session, { teamSlug }, filters] = await Promise.all([auth(), params, searchParams]);
  if (!session) redirect("/login");

  const membership = await prisma.membership.findFirst({
    where: { userId: session.user.id, team: { slug: teamSlug } },
    include: { team: true },
  });
  if (!membership) redirect("/");

  const teamId = membership.team.id;

  // Parse and validate filters
  const statusFilter = filters.status && VALID_STATUSES.includes(filters.status as IssueStatus)
    ? (filters.status as IssueStatus)
    : undefined;
  const priorityFilter = filters.priority && VALID_PRIORITIES.includes(filters.priority as IssuePriority)
    ? (filters.priority as IssuePriority)
    : undefined;

  const issues = await prisma.issue.findMany({
    where: {
      teamId,
      deletedAt: null,
      ...(statusFilter && { status: statusFilter }),
      ...(priorityFilter && { priority: priorityFilter }),
      ...(filters.assignee === "me" && { assigneeId: session.user.id }),
      ...(filters.assignee && filters.assignee !== "me" && { assigneeId: filters.assignee }),
      ...(filters.label && { labels: { some: { labelId: filters.label } } }),
      ...(filters.project && { projectId: filters.project }),
    },
    include: {
      assignee: { select: { id: true, name: true, image: true } },
      labels: { include: { label: true } },
    },
    orderBy: [{ priority: "asc" }, { createdAt: "desc" }],
    take: 200,
  });

  const [teamMembers, labels] = await Promise.all([
    prisma.membership.findMany({
      where: { teamId },
      include: { user: { select: { id: true, name: true, image: true } } },
    }),
    prisma.label.findMany({ where: { teamId }, orderBy: { name: "asc" } }),
  ]);

  return (
    <div className="flex flex-col h-full">
      <IssueList
        issues={issues}
        teamId={teamId}
        teamSlug={teamSlug}
        currentUserId={session.user.id}
        members={teamMembers.map((m) => m.user)}
        labels={labels}
        activeFilters={{
          status: statusFilter,
          priority: priorityFilter,
          assignee: filters.assignee,
          label: filters.label,
        }}
      />
    </div>
  );
}
