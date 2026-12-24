import type { LucideIcon } from "lucide-react";
import {
  BookOpen,
  CheckSquare,
  LayoutDashboard,
  NotebookPen,
  Settings,
  Timer,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  isPrimaryAction?: boolean;
}

export const PRIMARY_NAV_ITEMS: readonly NavItem[] = [
  {
    label: "Início",
    href: "/",
    icon: LayoutDashboard,
  },
  {
    label: "Tarefas",
    href: "/tarefas",
    icon: CheckSquare,
  },
  {
    label: "Foco",
    href: "/foco",
    icon: Timer,
    isPrimaryAction: true,
  },
  {
    label: "Matérias",
    href: "/materias",
    icon: BookOpen,
  },
  {
    label: "Diário",
    href: "/diario",
    icon: NotebookPen,
  },
] as const;

export const SETTINGS_NAV_ITEM: NavItem = {
  label: "Configurações",
  href: "/configuracoes",
  icon: Settings,
};

export function isRouteActive(pathname: string, href: string): boolean {
  if (href === "/") {
    return pathname === "/";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}
