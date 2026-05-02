import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { IssueList } from "@/components/issue-list";

interface IssuesPageProps {
  params: Promise<{ teamSlug: string }>;
}

export default async function IssuesPage({ params }: IssuesPageProps) {
  const [session, { teamSlug }] = await Promise.all([auth(), params]);
  if (!session) redirect("/login");

  const membership = await prisma.membership.findFirst({
    where: { userId: session.user.id, team: { slug: teamSlug } },
    include: { team: true },
  });
  if (!membership) redirect("/");

  const issues = await prisma.issue.findMany({
    where: { teamId: membership.team.id, deletedAt: null },
    include: {
      assignee: { select: { id: true, name: true, image: true } },
      labels: { include: { label: true } },
    },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take: 100,
  });

  const teamMembers = await prisma.membership.findMany({
    where: { teamId: membership.team.id },
    include: { user: { select: { id: true, name: true, image: true } } },
  });

  return (
    <div className="flex flex-col h-full">
      <IssueList
        issues={issues}
        teamId={membership.team.id}
        teamSlug={teamSlug}
        currentUserId={session.user.id}
        members={teamMembers.map((m) => m.user)}
      />
    </div>
  );
}
