export function IssueRowSkeleton() {
  return (
    <div className="flex items-center gap-3 px-6 py-2.5 animate-pulse">
      <div className="w-4 h-4 rounded bg-neutral-800 flex-shrink-0" />
      <div className="w-4 h-4 rounded-full bg-neutral-800 flex-shrink-0" />
      <div className="flex-1 h-3.5 rounded bg-neutral-800" />
      <div className="w-16 h-3 rounded bg-neutral-800" />
      <div className="w-5 h-5 rounded-full bg-neutral-800 flex-shrink-0" />
    </div>
  );
}

export function IssueListSkeleton() {
  return (
    <div className="divide-y divide-neutral-800/60">
      {Array.from({ length: 8 }).map((_, i) => (
        <IssueRowSkeleton key={i} />
      ))}
    </div>
  );
}

export function ProjectCardSkeleton() {
  return (
    <div className="flex items-center gap-3 px-4 py-3 bg-neutral-800/40 rounded-lg animate-pulse">
      <div className="w-2.5 h-2.5 rounded-full bg-neutral-700 flex-shrink-0" />
      <div className="flex-1 h-3.5 rounded bg-neutral-700" />
      <div className="w-12 h-3 rounded bg-neutral-700" />
    </div>
  );
}
