import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Inbox,
  UserCheck,
  Wrench,
} from "lucide-react";
import { cn } from "@/lib/utils";

const STAGES = [
  { id: "submitted", label: "Submitted", icon: Inbox },
  { id: "review", label: "Review", icon: Clock },
  { id: "assigned", label: "Assigned", icon: UserCheck },
  { id: "in-progress", label: "Repair", icon: Wrench },
  { id: "resolved", label: "Resolved", icon: ClipboardCheck },
  { id: "verified", label: "Verified", icon: CheckCircle2 },
] as const;

interface LifecycleStepperProps {
  compact?: boolean;
  activeIndex?: number;
  className?: string;
}

export function LifecycleStepper({
  compact = false,
  activeIndex = -1,
  className,
}: LifecycleStepperProps) {
  return (
    <ol
      className={cn(
        "grid gap-2",
        compact
          ? "grid-cols-3 sm:grid-cols-6"
          : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-6",
        className
      )}
    >
      {STAGES.map(({ id, label, icon: Icon }, index) => {
        const isCurrent = index === activeIndex;
        const isComplete = activeIndex > index;
        const isFinal = index === STAGES.length - 1;

        return (
          <li
            key={id}
            className="group relative flex flex-col items-center gap-2 rounded-[6px] border border-border bg-card px-2 py-3 text-center transition-colors duration-150 hover:border-border-strong"
          >
            <span
              className={cn(
                "flex h-8 w-8 items-center justify-center rounded-full border transition-colors",
                isCurrent
                  ? "border-teal bg-teal text-white"
                  : isComplete
                    ? "border-[#b8d9d8] bg-teal-soft text-[#0b5d5c]"
                    : isFinal
                      ? "border-[#b8d9d8] bg-teal-soft/70 text-[#0b5d5c]"
                      : "border-border bg-secondary text-muted-foreground group-hover:text-primary"
              )}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span className="text-[11px] font-medium leading-tight text-foreground">
              {label}
            </span>
            {!compact ? (
              <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-muted-foreground">
                0{index + 1}
              </span>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
