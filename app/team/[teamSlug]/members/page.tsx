import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";

interface MembersPageProps {
  params: Promise<{ teamSlug: string }>;
}

export default async function MembersPage({ params }: MembersPageProps) {
  const [session, { teamSlug }] = await Promise.all([auth(), params]);
  if (!session) redirect("/login");

  const membership = await prisma.membership.findFirst({
    where: { userId: session.user.id, team: { slug: teamSlug } },
    include: { team: true },
  });
  if (!membership) redirect("/");

  const members = await prisma.membership.findMany({
    where: { teamId: membership.team.id },
    include: { user: { select: { id: true, name: true, email: true, image: true } } },
    orderBy: { createdAt: "asc" },
  });

  return (
    <div className="px-6 py-6">
      <h1 className="text-sm font-medium text-white mb-6">Members</h1>
      <div className="space-y-2">
        {members.map((m) => (
          <div key={m.id} className="flex items-center gap-3 px-4 py-3 bg-neutral-800/40 rounded-lg">
            <div className="w-8 h-8 rounded-full bg-neutral-700 flex items-center justify-center text-sm overflow-hidden">
              {m.user.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={m.user.image} alt={m.user.name ?? ""} className="w-full h-full object-cover" />
              ) : (
                <span>{(m.user.name ?? "?")[0].toUpperCase()}</span>
              )}
            </div>
            <div>
              <p className="text-sm text-white">{m.user.name}</p>
              <p className="text-xs text-neutral-500">{m.user.email}</p>
            </div>
            <span className="ml-auto text-xs text-neutral-500 capitalize">{m.role.toLowerCase()}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
