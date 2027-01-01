import { MOTION_VARIANTS } from '../motion/motion';

export function LoadingSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading content">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className={`skeleton-shimmer ${MOTION_VARIANTS.loading} h-20 rounded-2xl border border-zinc-200/80 bg-zinc-200/60 dark:border-zinc-800 dark:bg-zinc-800/60`}
        />
      ))}
    </div>
  );
}
