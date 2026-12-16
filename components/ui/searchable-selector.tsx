"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type SearchableSelectorOption = {
  value: string;
  label: string;
  description?: string | null;
  badge?: string | null;
};

export function SearchableSelector({
  id,
  label,
  value,
  options,
  placeholder,
  emptyLabel = "No matching options",
  disabled,
  onChange,
  onSearchChange,
  hideLabel = false,
  className,
}: Readonly<{
  id: string;
  label: string;
  value: string;
  options: readonly SearchableSelectorOption[];
  placeholder?: string;
  emptyLabel?: string;
  disabled?: boolean;
  onChange: (value: string) => void;
  onSearchChange?: (value: string) => void;
  hideLabel?: boolean;
  className?: string;
}>) {
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [lastSelected, setLastSelected] = useState<SearchableSelectorOption | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const selected = options.find((option) => option.value === value)
    ?? (lastSelected?.value === value ? lastSelected : null);
  const filteredOptions = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return options;
    return options.filter((option) =>
      [option.label, option.description, option.badge, option.value]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(term),
    );
  }, [options, search]);

  useEffect(() => {
    if (!open) return;
    searchRef.current?.focus();
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "ArrowDown" && document.activeElement === searchRef.current) {
        event.preventDefault();
        rootRef.current?.querySelector<HTMLButtonElement>("[role=option]")?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function updateSearch(next: string) {
    setSearch(next);
    onSearchChange?.(next);
  }

  function choose(option: SearchableSelectorOption) {
    setLastSelected(option);
    onChange(option.value);
    updateSearch("");
    setOpen(false);
  }

  return (
    <div className={cn("space-y-2", className)} ref={rootRef} onKeyDownCapture={(event) => {
      if (event.key === "Escape" && open) {
        event.stopPropagation();
        setOpen(false);
        return;
      }
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      const optionButtons = Array.from(rootRef.current?.querySelectorAll<HTMLButtonElement>("[role=option]") ?? []);
      if (document.activeElement === searchRef.current && event.key === "ArrowDown") {
        event.preventDefault();
        optionButtons[0]?.focus();
        return;
      }
      const currentIndex = optionButtons.indexOf(document.activeElement as HTMLButtonElement);
      if (currentIndex < 0) return;
      event.preventDefault();
      if (event.key === "ArrowUp" && currentIndex === 0) searchRef.current?.focus();
      else optionButtons[Math.max(0, Math.min(optionButtons.length - 1, currentIndex + (event.key === "ArrowDown" ? 1 : -1)))]?.focus();
    }}>
      <Label htmlFor={`${id}-trigger`} className={hideLabel ? "sr-only" : undefined}>{label}</Label>
      <div className="relative">
        <button
          id={`${id}-trigger`}
          type="button"
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={`${id}-options`}
          onClick={() => setOpen((current) => !current)}
          className="flex h-11 w-full items-center justify-between gap-3 rounded-xl border border-border bg-white px-3 text-left text-sm text-text outline-none transition hover:border-primary/40 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span className={cn("truncate", !selected && "text-muted")}>{selected?.label ?? placeholder ?? "Select an option"}</span>
          <ChevronDown className={cn("size-4 shrink-0 text-muted transition-transform", open && "rotate-180")} aria-hidden="true" />
        </button>

        {open ? (
          <div className="absolute left-0 right-0 top-[calc(100%+0.4rem)] z-50 overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200">
            <div className="border-b border-slate-100 p-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
                <Input
                  ref={searchRef}
                  value={search}
                  onChange={(event) => updateSearch(event.target.value)}
                  placeholder="Search options"
                  className="pl-9"
                  aria-label={`Search ${label.toLowerCase()}`}
                />
              </div>
            </div>
            <div id={`${id}-options`} role="listbox" aria-label={label} className="max-h-60 overflow-y-auto p-1">
              {filteredOptions.length === 0 ? (
                <p className="px-3 py-3 text-sm text-muted">{emptyLabel}</p>
              ) : filteredOptions.map((option) => {
                const isSelected = option.value === value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    disabled={disabled}
                    onClick={() => choose(option)}
                    className={cn(
                      "flex w-full items-start justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50",
                      isSelected ? "bg-primary/[0.06] text-primary-700" : "text-text",
                    )}
                  >
                    <span className="min-w-0">
                      <span className="block break-words font-medium">{option.label}</span>
                      {option.description ? <span className="block break-words text-xs text-muted">{option.description}</span> : null}
                    </span>
                    <span className="flex shrink-0 items-center gap-2 text-xs text-muted">
                      {option.badge}
                      {isSelected ? <Check className="size-4 text-primary" aria-hidden="true" /> : null}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
