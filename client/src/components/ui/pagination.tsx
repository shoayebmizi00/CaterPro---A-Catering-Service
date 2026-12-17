import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "./button";

export function Pagination({
  currentPage,
  totalPages,
  onPageChange,
  label = "Results pages",
}: {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  label?: string;
}) {
  const safeTotal = Math.max(1, totalPages);
  const safeCurrent = Math.min(Math.max(1, currentPage), safeTotal);

  return (
    <nav aria-label={label} className="flex items-center justify-between gap-3">
      <Button
        variant="outline"
        size="sm"
        onClick={() => onPageChange(safeCurrent - 1)}
        disabled={safeCurrent <= 1}
      >
        <ChevronLeft aria-hidden="true" />
        <span className="hidden sm:inline">Previous</span>
      </Button>
      <p className="text-muted-foreground text-sm" aria-live="polite">
        Page <span className="text-foreground font-medium">{safeCurrent}</span>{" "}
        of <span className="text-foreground font-medium">{safeTotal}</span>
      </p>
      <Button
        variant="outline"
        size="sm"
        onClick={() => onPageChange(safeCurrent + 1)}
        disabled={safeCurrent >= safeTotal}
      >
        <span className="hidden sm:inline">Next</span>
        <ChevronRight aria-hidden="true" />
      </Button>
    </nav>
  );
}
