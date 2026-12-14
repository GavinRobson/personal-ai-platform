import {
  Calendar,
  ChartNoAxesColumn,
  Clock,
  CloudSun,
  Gamepad2,
  House,
  LayoutGrid,
  Music,
  Settings,
  Timer,
} from "lucide-react";

import type { NavigationIcon as NavigationIconName } from "@personal-ai/contracts";

const icons = {
  house: House,
  clock: Clock,
  timer: Timer,
  calendar: Calendar,
  gamepad: Gamepad2,
  music: Music,
  weather: CloudSun,
  settings: Settings,
  chart: ChartNoAxesColumn,
  grid: LayoutGrid,
};

interface NavigationIconProps {
  name: NavigationIconName;
}

export function NavigationIcon({ name }: NavigationIconProps) {
  const Icon = icons[name];

  return (
    <Icon className="navigation-icon" aria-hidden="true" strokeWidth={1.8} />
  );
}
