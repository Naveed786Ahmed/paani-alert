import { cn } from "@/lib/utils";

interface BrandMarkProps {
  className?: string;
  tone?: "dark" | "light";
}

/**
 * Architectural water-level emblem: clean droplet silhouette intersected
 * by calibrated weir lines representing monitored water infrastructure.
 */
export function BrandMark({ className, tone = "dark" }: BrandMarkProps) {
  const frameClass =
    tone === "dark"
      ? "bg-primary text-primary-foreground"
      : "bg-teal/20 text-white ring-1 ring-white/20";

  return (
    <span
      className={cn(
        "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[5px]",
        frameClass,
        className
      )}
      aria-hidden="true"
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M12 2.75C12 2.75 5.5 9.65 5.5 14.35C5.5 17.94 8.41 20.85 12 20.85C15.59 20.85 18.5 17.94 18.5 14.35C18.5 9.65 12 2.75 12 2.75Z"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <path
          d="M6.3 14.2H17.7"
          stroke="#49b6b5"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
        <path
          d="M8.6 17.35H15.4"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeLinecap="round"
          strokeOpacity="0.65"
        />
      </svg>
    </span>
  );
}
