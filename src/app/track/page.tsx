import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { BrandMark } from "@/components/brand/brand-mark";
import { TrackComplaintClient } from "@/components/citizen/track-complaint-client";

export const dynamic = "force-dynamic";

export default async function TrackComplaintPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string | string[] }>;
}) {
  const params = await searchParams;
  const rawRef = Array.isArray(params.ref) ? params.ref[0] : params.ref;

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-20 bg-primary text-white">
        <div className="mx-auto flex h-14 max-w-xl items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2.5">
            <BrandMark tone="light" className="h-8 w-8" />
            <span className="text-sm font-semibold">Paani Alert</span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1 rounded-[4px] border border-white/20 px-3 py-1.5 text-xs font-medium text-slate-100 transition-colors hover:bg-white/10"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Home
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-xl space-y-5 px-4 py-8">
        <div className="space-y-1.5 text-center">
          <p className="text-xs font-medium uppercase tracking-[0.08em] text-teal">
            Citizen Service
          </p>
          <h1 className="font-serif text-[2rem] font-medium leading-tight tracking-[-0.015em] text-foreground">
            Track Your Complaint
          </h1>
          <p className="text-sm text-muted-foreground">
            Enter your reference number and private tracking code to see your
            current status.
          </p>
        </div>

        <TrackComplaintClient defaultRef={rawRef ?? ""} />

        <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
          <ShieldCheck className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
          Private tracking — only matching codes reveal complaint details.
        </p>
      </main>
    </div>
  );
}
