import { cn } from "./cn";

// Tab-like toggle between a few options. options: [{ value, label }]
export function Segmented({ options, value, onChange, className }) {
  return (
    <div className={cn("inline-flex gap-1 rounded-lg bg-zinc-100 p-1", className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "flex-1 whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
            value === o.value ? "bg-white text-blue-700 shadow-sm" : "text-zinc-500 hover:text-zinc-900"
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
