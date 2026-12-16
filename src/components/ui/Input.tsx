import * as React from "react";
import { cn } from "@/lib/utils";

export function Label({
  className,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn(
        "block text-xs font-semibold uppercase tracking-wider text-[#334155]",
        className,
      )}
      {...props}
    />
  );
}

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, hasError = false, ...props }, ref) => {
    return (
      <input
        ref={ref}
        className={cn(
          "flex h-10 w-full rounded-lg border bg-white px-3 py-2 text-sm text-[#0b1220] placeholder:text-[#94a3b8] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857] focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:bg-[#f8fafc] disabled:opacity-60",
          hasError
            ? "border-[#dc2626] focus-visible:ring-[#dc2626]"
            : "border-[#cbd5e1] hover:border-[#94a3b8]",
          className,
        )}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, hasError = false, ...props }, ref) => {
    return (
      <textarea
        ref={ref}
        className={cn(
          "flex min-h-24 w-full rounded-lg border bg-white px-3 py-2.5 text-sm text-[#0b1220] placeholder:text-[#94a3b8] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857] focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:bg-[#f8fafc] disabled:opacity-60",
          hasError
            ? "border-[#dc2626] focus-visible:ring-[#dc2626]"
            : "border-[#cbd5e1] hover:border-[#94a3b8]",
          className,
        )}
        {...props}
      />
    );
  },
);
Textarea.displayName = "Textarea";
