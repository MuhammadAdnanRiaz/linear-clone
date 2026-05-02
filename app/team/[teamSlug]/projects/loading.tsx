import { ProjectCardSkeleton } from "@/components/skeletons";

export default function ProjectsLoading() {
  return (
    <div className="px-6 py-6">
      <div className="flex items-center justify-between mb-6 animate-pulse">
        <div className="w-20 h-3.5 rounded bg-neutral-800" />
        <div className="w-28 h-7 rounded-md bg-neutral-800" />
      </div>
      <div className="space-y-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <ProjectCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}
