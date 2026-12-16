import * as React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "neutral" | "emerald" | "amber" | "slate";
}

const badgeVariants: Record<NonNullable<BadgeProps["variant"]>, string> = {
  neutral: "bg-[#f1f5f9] text-[#334155] border-[#e2e8f0]",
  emerald: "bg-[#ecfdf5] text-[#065f46] border-[#a7f3d0]",
  amber: "bg-[#fffbeb] text-[#92400e] border-[#fde68a]",
  slate: "bg-[#0b1220] text-white border-[#0b1220]",
};

export function Badge({
  className,
  variant = "neutral",
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-tight",
        badgeVariants[variant],
        className,
      )}
      {...props}
    />
  );
}
