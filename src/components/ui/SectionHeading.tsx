import * as React from "react";
import { cn } from "@/lib/utils";

interface SectionHeadingProps {
  eyebrow: string;
  title: string;
  description?: string;
  align?: "left" | "center";
  className?: string;
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "left",
  className,
}: SectionHeadingProps) {
  return (
    <div
      className={cn(
        "max-w-2xl space-y-2.5",
        align === "center" && "mx-auto text-center",
        className,
      )}
    >
      <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#047857]">
        {eyebrow}
      </p>
      <h2 className="text-2xl font-bold tracking-tight text-[#0b1220] sm:text-3xl">
        {title}
      </h2>
      {description ? (
        <p className="text-base leading-relaxed text-[#475569]">
          {description}
        </p>
      ) : null}
    </div>
  );
}
