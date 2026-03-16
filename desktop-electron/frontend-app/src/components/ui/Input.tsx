import { forwardRef } from "react";
import { cn } from "@/utils/cn";

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, className, ...props }, ref) => (
    <div className="flex flex-col gap-1.5">
      {label && <label className="k-label">{label}</label>}
      <input ref={ref}
        className={cn("k-input", error && "error", className)}
        {...props} />
      {error && <p className="text-xs font-medium" style={{ color: "var(--danger)" }}>{error}</p>}
      {hint && !error && <p className="text-xs" style={{ color: "var(--t3)" }}>{hint}</p>}
    </div>
  )
);

Input.displayName = "Input";
