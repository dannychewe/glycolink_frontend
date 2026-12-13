"use client";

import { cn } from "@/lib/utils/cn";

type DetailModalProps = Readonly<{
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  onClose: () => void;
  footer?: React.ReactNode;
  className?: string;
}>;

export function DetailModal({
  title,
  subtitle,
  children,
  onClose,
  footer,
  className,
}: DetailModalProps) {
  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-950/55 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-modal-title"
      onClick={onClose}
    >
      <div
        className={cn(
          "relative z-10 flex h-[92vh] w-full flex-col overflow-hidden rounded-t-[1.5rem] border border-border bg-white text-text shadow-subtle sm:h-auto sm:max-h-[90vh] sm:max-w-3xl sm:rounded-[1.5rem]",
          className,
        )}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="shrink-0 border-b border-border bg-white px-5 py-4 sm:px-6">
          <h2 id="detail-modal-title" className="break-words text-lg font-semibold leading-snug text-text">
            {title}
          </h2>
          {subtitle ? <p className="mt-1 break-words text-sm text-muted">{subtitle}</p> : null}
        </div>
        <div className="min-h-0 min-w-0 flex-1 overflow-y-auto bg-white px-5 py-5 [overflow-wrap:anywhere] sm:px-6">{children}</div>
        {footer ? <div className="shrink-0 border-t border-border bg-white px-5 py-4 sm:px-6">{footer}</div> : null}
      </div>
    </div>
  );
}
