export default function LoadingSkeleton({ rows = 3 }) {
  return (
    <div className="space-y-3 animate-pulse" aria-label="Loading content">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-20 rounded-xl border border-[#E2E8F0] bg-white p-4 flex items-center justify-between"
        >
          <div className="space-y-2 w-2/3">
            <div className="h-4 bg-slate-200/70 rounded w-1/2" />
            <div className="h-3 bg-slate-100/80 rounded w-3/4" />
          </div>
          <div className="h-9 bg-slate-200/70 rounded-lg w-24" />
        </div>
      ))}
    </div>
  );
}
