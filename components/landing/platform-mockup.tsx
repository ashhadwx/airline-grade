export function PlatformMockup({ className = "" }: { className?: string }) {
  return (
    <div className={`relative overflow-hidden rounded-2xl border border-border/80 bg-card shadow-2xl ${className}`} aria-hidden>
      {/* Browser chrome */}
      <div className="flex items-center gap-2 border-b border-border/80 bg-muted/50 px-4 py-3">
        <div className="flex gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-red-400/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-green-400/80" />
        </div>
        <div className="flex-1 flex justify-center">
          <span className="text-xs text-muted-foreground font-medium">roster.airhostess.app</span>
        </div>
      </div>
      {/* Mock content: calendar / roster grid */}
      <div className="p-4 bg-background/50 min-h-[200px] md:min-h-[240px]">
        <div className="flex gap-2 mb-4">
          <div className="h-8 w-24 rounded-md bg-muted animate-pulse" style={{ animationDuration: "2s" }} />
          <div className="h-8 w-32 rounded-md bg-primary/10" />
          <div className="h-8 w-20 rounded-md bg-muted animate-pulse" style={{ animationDuration: "2.2s" }} />
        </div>
        <div className="grid grid-cols-7 gap-1 text-center">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d, i) => (
            <div key={d} className="text-[10px] font-medium text-muted-foreground py-1">
              {d}
            </div>
          ))}
          {Array.from({ length: 28 }).map((_, i) => (
            <div
              key={i}
              className={`h-8 rounded-md flex items-center justify-center text-[10px] transition-transform duration-300 hover:scale-105 ${
                i === 5 || i === 12 || i === 19
                  ? "bg-[hsl(199,89%,48%)]/20 text-[hsl(199,89%,38%)] font-medium border border-[hsl(199,89%,48%)]/30"
                  : "bg-muted/50 text-muted-foreground"
              }`}
              style={{ animationDelay: `${i * 20}ms` }}
            >
              {i === 5 ? "FLT" : i === 12 ? "OFF" : i === 19 ? "SBY" : i + 1}
            </div>
          ))}
        </div>
        <div className="mt-4 flex gap-2">
          <div className="h-6 w-16 rounded bg-muted/60" />
          <div className="h-6 w-20 rounded bg-muted/40" />
          <div className="h-6 w-14 rounded bg-[hsl(199,89%,48%)]/20" />
        </div>
      </div>
    </div>
  );
}
