import type { LucideIcon } from "lucide-react";
import {
  BookOpen,
  Brain,
  Briefcase,
  Calculator,
  Code,
  Cpu,
  FlaskConical,
  Globe,
  Landmark,
  Languages,
  Music,
  PenTool,
  Scale,
  Stethoscope,
} from "lucide-react";

export interface SubjectColorOption {
  hex: string;
  label: string;
}

export const SUBJECT_COLORS: readonly SubjectColorOption[] = [
  { hex: "#E5533D", label: "Tomate" },
  { hex: "#2F9E7A", label: "Esmeralda" },
  { hex: "#4F6BED", label: "Azul caderno" },
  { hex: "#D9822B", label: "Âmbar" },
  { hex: "#8B5CF6", label: "Violeta" },
  { hex: "#0E8A9E", label: "Petróleo" },
  { hex: "#D94D7A", label: "Framboesa" },
  { hex: "#6B8E23", label: "Oliva" },
  { hex: "#475569", label: "Ardósia" },
  { hex: "#C25E3E", label: "Terracota" },
] as const;

export interface SubjectIconOption {
  name: string;
  label: string;
  icon: LucideIcon;
}

export const SUBJECT_ICONS: readonly SubjectIconOption[] = [
  { name: "book-open", label: "Livro", icon: BookOpen },
  { name: "calculator", label: "Matemática", icon: Calculator },
  { name: "code", label: "Programação", icon: Code },
  { name: "flask-conical", label: "Ciências", icon: FlaskConical },
  { name: "globe", label: "Geografia", icon: Globe },
  { name: "landmark", label: "História", icon: Landmark },
  { name: "languages", label: "Idiomas", icon: Languages },
  { name: "brain", label: "Cognição", icon: Brain },
  { name: "cpu", label: "Tecnologia", icon: Cpu },
  { name: "pen-tool", label: "Escrita", icon: PenTool },
  { name: "scale", label: "Direito", icon: Scale },
  { name: "stethoscope", label: "Saúde", icon: Stethoscope },
  { name: "music", label: "Música", icon: Music },
  { name: "briefcase", label: "Carreira", icon: Briefcase },
] as const;

const ICON_MAP = new Map<string, LucideIcon>(
  SUBJECT_ICONS.map((entry) => [entry.name, entry.icon]),
);

export function getSubjectIconComponent(name: string): LucideIcon {
  return ICON_MAP.get(name) ?? BookOpen;
}
