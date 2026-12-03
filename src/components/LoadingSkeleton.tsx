export function LoadingSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-4 animate-pulse" aria-busy="true" aria-label="Loading content">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-20 bg-zinc-200/60 dark:bg-zinc-800/60 rounded-2xl border border-zinc-200/80 dark:border-zinc-800"
        />
      ))}
    </div>
  );
}
