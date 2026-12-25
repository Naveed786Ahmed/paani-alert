import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireManager } from "@/lib/auth/guards";
import { createWaterPointAction } from "@/lib/actions/water-points";
import { WaterPointForm } from "@/components/water-points/water-point-form";

export default async function NewWaterPointPage() {
  await requireManager();

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <Link
          href="/manager/water-points"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Water Points
        </Link>
        <h1 className="mt-3 font-serif text-[2rem] font-medium leading-tight tracking-[-0.015em] text-foreground">
          Register Water Point
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Assign or generate a unique site ID. A dedicated QR reporting label
          will be created automatically.
        </p>
      </div>

      <div className="overflow-hidden rounded-[6px] border border-border-strong/90 bg-card shadow-[0_1px_3px_rgba(14,34,51,0.04)]">
        <div className="h-[3px] w-full bg-teal" aria-hidden="true" />
        <div className="p-6">
          <WaterPointForm
            action={createWaterPointAction}
            submitLabel="Register Water Point"
          />
        </div>
      </div>
    </div>
  );
}
