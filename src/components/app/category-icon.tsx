import {
  Droplet,
  Filter,
  FlaskConical,
  MoreHorizontal,
  Sparkles,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { ComplaintCategory } from "@/lib/domain/constants";

export const CATEGORY_ICONS: Record<ComplaintCategory, LucideIcon> = {
  water_supply: Droplet,
  leakage_tap: Wrench,
  pump_electrical: Zap,
  filtration: Filter,
  water_quality: FlaskConical,
  sanitation: Sparkles,
  other: MoreHorizontal,
};

export function CategoryIcon({
  category,
  className,
}: {
  category: ComplaintCategory;
  className?: string;
}) {
  const Icon = CATEGORY_ICONS[category] ?? MoreHorizontal;
  return <Icon className={className} aria-hidden="true" />;
}
