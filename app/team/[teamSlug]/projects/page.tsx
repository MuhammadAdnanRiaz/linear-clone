import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { ProjectsView } from "./projects-view";

interface ProjectsPageProps {
  params: Promise<{ teamSlug: string }>;
}

export default async function ProjectsPage({ params }: ProjectsPageProps) {
  const [session, { teamSlug }] = await Promise.all([auth(), params]);
  if (!session) redirect("/login");

  const membership = await prisma.membership.findFirst({
    where: { userId: session.user.id, team: { slug: teamSlug } },
    include: { team: true },
  });
  if (!membership) redirect("/");

  const projects = await prisma.project.findMany({
    where: { teamId: membership.team.id, deletedAt: null },
    include: {
      _count: {
        select: {
          issues: { where: { deletedAt: null } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="px-6 py-6 h-full flex flex-col">
      <ProjectsView projects={projects} teamId={membership.team.id} teamSlug={teamSlug} />
    </div>
  );
}
