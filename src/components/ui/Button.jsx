import { cn } from "./cn";

// shadcn-style button. variant: primary | secondary | outline | ghost | link
const VARIANTS = {
  primary: "bg-brand-600 text-white hover:bg-brand-700 disabled:bg-zinc-300",
  secondary: "bg-blue-600 text-white hover:bg-blue-700 disabled:bg-zinc-300",
  outline: "border border-zinc-200 bg-white text-zinc-900 hover:bg-zinc-50 disabled:text-zinc-400",
  ghost: "text-zinc-700 hover:bg-zinc-100 disabled:text-zinc-400",
  link: "text-blue-700 underline-offset-4 hover:underline disabled:text-zinc-400 px-0 h-auto",
  success: "border border-green-200 bg-green-50 text-green-700",
};
const SIZES = {
  sm: "h-8 px-3 text-xs",
  md: "h-10 px-4 text-sm",
  lg: "h-11 px-5 text-sm",
  icon: "h-10 w-10",
};

export function Button({ variant = "primary", size = "md", className, type = "button", ...props }) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed",
        VARIANTS[variant],
        variant !== "link" && SIZES[size],
        className
      )}
      {...props}
    />
  );
}
