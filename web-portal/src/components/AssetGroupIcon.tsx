import {
  Armchair,
  BookOpen,
  Cpu,
  Scissors,
  Sparkles,
  Tent,
  Utensils,
  Warehouse,
  Wrench,
} from "lucide-react";
import type { AssetGroupIconKey } from "../features/assets/assetCatalog";

const ICON_MAP = {
  cpu: Cpu,
  sparkles: Sparkles,
  book: BookOpen,
  armchair: Armchair,
  tent: Tent,
  utensils: Utensils,
  warehouse: Warehouse,
  wrench: Wrench,
  scissors: Scissors,
} as const;

export function AssetGroupIcon({
  iconKey,
  className = "h-5 w-5",
}: {
  iconKey: AssetGroupIconKey;
  className?: string;
}) {
  const Icon = ICON_MAP[iconKey] ?? Cpu;
  return <Icon className={className} aria-hidden="true" />;
}
