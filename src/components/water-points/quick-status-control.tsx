"use client";

import { useActionState, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import {
  quickUpdateWaterPointStatusAction,
  type WaterPointActionState,
} from "@/lib/actions/water-points";
import {
  WATER_POINT_STATUSES,
  WATER_POINT_STATUS_LABELS,
  type WaterPointStatus,
} from "@/lib/domain/constants";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";

interface QuickStatusControlProps {
  waterPointId: string;
  currentStatus: WaterPointStatus;
}

const INITIAL_STATE: WaterPointActionState = { error: null };

export function QuickStatusControl({
  waterPointId,
  currentStatus,
}: QuickStatusControlProps) {
  const [state, formAction, isPending] = useActionState(
    quickUpdateWaterPointStatusAction,
    INITIAL_STATE
  );
  const [selected, setSelected] = useState<WaterPointStatus>(currentStatus);
  const isUnchanged = selected === currentStatus;

  return (
    <div className="space-y-2.5 rounded-[6px] border border-border bg-card p-4 print:hidden">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[13px] font-semibold text-foreground">
          Operational Status
        </p>
        <span className="text-[11px] text-muted-foreground">
          Manual update only
        </span>
      </div>

      <form action={formAction} className="flex flex-col gap-2 sm:flex-row">
        <input type="hidden" name="id" value={waterPointId} />
        <Select
          name="status"
          aria-label="Update operational status"
          value={selected}
          onChange={(e) => setSelected(e.target.value as WaterPointStatus)}
          disabled={isPending}
          className="h-9 flex-1 text-sm"
        >
          {WATER_POINT_STATUSES.map((st) => (
            <option key={st} value={st}>
              {WATER_POINT_STATUS_LABELS[st]}
            </option>
          ))}
        </Select>
        <Button
          type="submit"
          variant="teal"
          size="sm"
          disabled={isPending || isUnchanged}
          className="sm:w-auto"
        >
          {isPending ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              Updating…
            </>
          ) : (
            "Update"
          )}
        </Button>
      </form>

      {state.error ? (
        <p
          role="alert"
          className="flex items-center gap-1.5 text-xs font-medium text-destructive"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{state.error}</span>
        </p>
      ) : null}

      {state.success && !state.error ? (
        <p
          role="status"
          className="flex items-center gap-1.5 text-xs font-medium text-[#0b5d5c]"
        >
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{state.success}</span>
        </p>
      ) : null}
    </div>
  );
}
