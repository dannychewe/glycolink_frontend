import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";

export function PaginationControls({
  page,
  pageCount,
  onPageChange,
  className,
}: {
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
  className?: string;
}) {
  const safePageCount = Math.max(pageCount, 1);
  const safePage = Math.min(Math.max(page, 1), safePageCount);

  return (
    <nav aria-label="Pagination" className={cn("flex items-center justify-between gap-3", className)}>
      <span className="text-sm text-muted">Page <span className="font-semibold tabular-nums text-ink">{safePage}</span> of <span className="font-semibold tabular-nums text-ink">{safePageCount}</span></span>
      <div className="flex items-center gap-2">
        <Button type="button" size="sm" variant="secondary" disabled={safePage <= 1} onClick={() => onPageChange(safePage - 1)}>
          <ChevronLeft className="size-4" aria-hidden="true" />Previous
        </Button>
        <Button type="button" size="sm" variant="secondary" disabled={safePage >= safePageCount} onClick={() => onPageChange(safePage + 1)}>
          Next<ChevronRight className="size-4" aria-hidden="true" />
        </Button>
      </div>
    </nav>
  );
}
