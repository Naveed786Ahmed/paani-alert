export default function ManagerAnalyticsLoading() {
  return (
    <div
      className="space-y-6 animate-pulse"
      aria-busy="true"
      aria-label="Loading analytics dashboard"
    >
      <div className="space-y-2">
        <div className="h-8 w-52 rounded-[6px] bg-secondary" />
        <div className="h-4 w-80 max-w-full rounded-[4px] bg-secondary/70" />
      </div>

      <div className="grid grid-cols-2 gap-2.5 rounded-[8px] border border-border bg-card p-3.5 sm:grid-cols-3 lg:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-9 rounded-[5px] bg-secondary" />
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="h-24 rounded-[8px] border border-border bg-card p-4"
          >
            <div className="h-3 w-24 rounded bg-secondary" />
            <div className="mt-4 h-7 w-16 rounded bg-secondary/80" />
          </div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-72 rounded-[8px] border border-border bg-card p-5"
          />
        ))}
      </div>

      <div className="h-[360px] rounded-[8px] border border-border bg-card p-5" />
    </div>
  );
}
