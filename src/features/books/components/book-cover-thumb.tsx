"use client";

import * as React from "react";
import { BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";

type CoverSize = "sm" | "md" | "lg";

interface BookCoverThumbProps {
  src: string | null | undefined;
  title: string;
  fallbackColor: string;
  size?: CoverSize;
  showFallback?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<CoverSize, string> = {
  sm: "h-14 w-9 rounded-md",
  md: "h-24 w-16 rounded-lg",
  lg: "h-32 w-22 rounded-xl",
};

const ICON_SIZES: Record<CoverSize, string> = {
  sm: "size-4",
  md: "size-5",
  lg: "size-6",
};

export function BookCoverThumb({
  src,
  title,
  fallbackColor,
  size = "md",
  showFallback = true,
  className,
}: BookCoverThumbProps) {
  const [failedSrc, setFailedSrc] = React.useState<string | null>(null);
  const canShowImage = Boolean(src) && failedSrc !== src;

  if (canShowImage && src) {
    return (
      <div
        className={cn(
          "relative shrink-0 overflow-hidden border border-border/80 bg-surface-subtle shadow-xs",
          SIZE_CLASSES[size],
          className,
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={`Capa de ${title}`}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(src)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  if (!showFallback) {
    return null;
  }

  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center border border-black/10 text-white shadow-xs",
        SIZE_CLASSES[size],
        className,
      )}
      style={{ backgroundColor: fallbackColor }}
      aria-hidden="true"
    >
      <BookOpen className={cn("opacity-85 drop-shadow-xs", ICON_SIZES[size])} />
    </div>
  );
}
