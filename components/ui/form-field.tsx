import * as React from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils/cn";

export function FormField({
  label,
  htmlFor,
  hint,
  error,
  required = false,
  children,
  className,
}: {
  label: string;
  htmlFor: string;
  hint?: React.ReactNode;
  error?: React.ReactNode;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  const descriptionId = `${htmlFor}-description`;
  const errorId = `${htmlFor}-error`;

  return (
    <div className={cn("space-y-2", className)}>
      <Label htmlFor={htmlFor}>
        {label}
        {required ? <span className="ml-1 text-danger" aria-hidden="true">*</span> : null}
      </Label>
      {React.isValidElement(children)
        ? React.cloneElement(children as React.ReactElement<Record<string, unknown>>, {
            "aria-invalid": Boolean(error),
            "aria-describedby": [hint ? descriptionId : null, error ? errorId : null].filter(Boolean).join(" ") || undefined,
          })
        : children}
      {hint ? <p id={descriptionId} className="text-xs leading-5 text-muted">{hint}</p> : null}
      {error ? <p id={errorId} className="text-xs leading-5 text-danger" role="alert">{error}</p> : null}
    </div>
  );
}
