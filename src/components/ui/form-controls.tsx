import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      "flex h-10 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 transition-colors hover:border-slate-400 focus:border-brand-600 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500 aria-[invalid=true]:border-rose-500",
      className
    )}
    {...props}
  />
));
Input.displayName = "Input";

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      "flex h-10 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 transition-colors hover:border-slate-400 focus:border-brand-600 disabled:cursor-not-allowed disabled:bg-slate-50 aria-[invalid=true]:border-rose-500",
      className
    )}
    {...props}
  >
    {children}
  </select>
));
Select.displayName = "Select";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "flex min-h-[84px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 transition-colors hover:border-slate-400 focus:border-brand-600 disabled:cursor-not-allowed disabled:bg-slate-50 aria-[invalid=true]:border-rose-500",
      className
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";

export function Label({
  className,
  required,
  step,
  children,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement> & {
  required?: boolean;
  step?: number;
}) {
  return (
    <label
      className={cn(
        "flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-1",
        className
      )}
      {...props}
    >
      {typeof step === "number" ? (
        <span className="inline-flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-brand-700 px-1 font-mono text-[10px] font-bold text-white">
          {step}
        </span>
      ) : null}
      <span>
        {children}
        {required ? (
          <span aria-hidden="true" className="text-rose-600 ml-0.5">
            *
          </span>
        ) : null}
      </span>
    </label>
  );
}
