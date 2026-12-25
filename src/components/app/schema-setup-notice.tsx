import { Database } from "lucide-react";

export function SchemaSetupNotice() {
  return (
    <div className="rounded-[8px] border border-[#e7d4a8] bg-[#faf3e3] px-4 py-3.5 text-sm text-[#6f4700]">
      <div className="flex items-start gap-3">
        <Database className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <div className="space-y-1">
          <p className="font-semibold">Database migration pending</p>
          <p className="text-xs leading-relaxed">
            Run{" "}
            <code className="rounded bg-white/70 px-1.5 py-0.5 font-mono text-[11px]">
              supabase/migrations/20261225000002_f02_to_f06_operations.sql
            </code>{" "}
            in your Supabase SQL Editor to enable water points, complaints,
            storage, and analytics.
          </p>
        </div>
      </div>
    </div>
  );
}
