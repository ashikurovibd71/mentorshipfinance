import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-all duration-150 disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
  {
    variants: {
      variant: {
        default:
          "bg-brand-700 text-white hover:bg-brand-800 active:bg-brand-900 shadow-xs hover:shadow-sm",
        secondary:
          "bg-brand-50 text-brand-800 hover:bg-brand-100 border border-brand-200 hover:border-brand-300",
        outline:
          "border border-slate-300 bg-white text-slate-700 hover:border-brand-400 hover:bg-brand-50/70 hover:text-brand-800",
        ghost:
          "text-slate-700 hover:bg-brand-50 hover:text-brand-800",
        destructive:
          "bg-rose-600 text-white hover:bg-rose-700 shadow-xs hover:shadow-sm",
        success:
          "bg-emerald-600 text-white hover:bg-emerald-700 shadow-xs hover:shadow-sm",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-9 px-3 text-xs",
        lg: "h-11 px-5 text-base",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = "button", ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
);
Button.displayName = "Button";
