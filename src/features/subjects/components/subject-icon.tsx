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
import { cn } from "@/lib/utils";

interface SubjectIconProps {
  icon: string;
  color: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_MAP = {
  sm: { box: "size-7 rounded-lg", glyph: "size-3.5" },
  md: { box: "size-10 rounded-xl", glyph: "size-5" },
  lg: { box: "size-12 rounded-2xl", glyph: "size-6" },
} as const;

function renderSubjectGlyph(icon: string, className: string) {
  switch (icon) {
    case "calculator":
      return <Calculator className={className} />;
    case "code":
      return <Code className={className} />;
    case "flask-conical":
      return <FlaskConical className={className} />;
    case "globe":
      return <Globe className={className} />;
    case "landmark":
      return <Landmark className={className} />;
    case "languages":
      return <Languages className={className} />;
    case "brain":
      return <Brain className={className} />;
    case "cpu":
      return <Cpu className={className} />;
    case "pen-tool":
      return <PenTool className={className} />;
    case "scale":
      return <Scale className={className} />;
    case "stethoscope":
      return <Stethoscope className={className} />;
    case "music":
      return <Music className={className} />;
    case "briefcase":
      return <Briefcase className={className} />;
    case "book-open":
    default:
      return <BookOpen className={className} />;
  }
}

export function SubjectIcon({
  icon,
  color,
  size = "md",
  className,
}: SubjectIconProps) {
  const dimensions = SIZE_MAP[size];

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center border border-black/5",
        dimensions.box,
        className,
      )}
      style={{
        backgroundColor: `${color}1F`,
        color,
      }}
      aria-hidden="true"
    >
      {renderSubjectGlyph(icon, dimensions.glyph)}
    </span>
  );
}
