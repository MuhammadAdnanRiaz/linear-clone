import { IssueListSkeleton } from "@/components/skeletons";

export default function IssuesLoading() {
  return (
    <div className="flex flex-col h-full">
      {/* Header skeleton */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-800 animate-pulse">
        <div className="flex items-center gap-3">
          <div className="w-20 h-3.5 rounded bg-neutral-800" />
          <div className="w-6 h-3 rounded bg-neutral-800" />
        </div>
        <div className="w-24 h-7 rounded-md bg-neutral-800" />
      </div>
      {/* Filter bar skeleton */}
      <div className="flex items-center gap-2 px-6 py-2 border-b border-neutral-800/60 animate-pulse">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="w-24 h-6 rounded bg-neutral-800" />
        ))}
      </div>
      <IssueListSkeleton />
    </div>
  );
}
