import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { CyclesView } from "./cycles-view";

interface CyclesPageProps {
  params: Promise<{ teamSlug: string }>;
}

export default async function CyclesPage({ params }: CyclesPageProps) {
  const [session, { teamSlug }] = await Promise.all([auth(), params]);
  if (!session) redirect("/login");

  const membership = await prisma.membership.findFirst({
    where: { userId: session.user.id, team: { slug: teamSlug } },
    include: { team: true },
  });
  if (!membership) redirect("/");

  const now = new Date();
  const cycles = await prisma.cycle.findMany({
    where: { teamId: membership.team.id, deletedAt: null },
    include: {
      _count: { select: { issues: { where: { deletedAt: null } } } },
    },
    orderBy: { startDate: "desc" },
  });

  const cyclesWithStatus = cycles.map((c) => ({
    ...c,
    computedStatus:
      now < new Date(c.startDate)
        ? ("UPCOMING" as const)
        : now > new Date(c.endDate)
        ? ("COMPLETED" as const)
        : ("ACTIVE" as const),
  }));

  return (
    <div className="px-6 py-6 h-full flex flex-col">
      <CyclesView cycles={cyclesWithStatus} teamId={membership.team.id} teamSlug={teamSlug} />
    </div>
  );
}
