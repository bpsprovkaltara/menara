import { getTotalPages } from "@/shared/utils/pagination";
import { LinkButton } from "./link-button";

interface ListPaginationProps {
  page: number;
  total: number;
  pageSize: number;
  hrefForPage: (page: number) => string;
  className?: string;
}

export function ListPagination({
  page,
  total,
  pageSize,
  hrefForPage,
  className,
}: ListPaginationProps) {
  const currentPage = Math.max(1, page);
  const totalPages = getTotalPages(total, pageSize);

  if (totalPages <= 1) return null;

  return (
    <nav
      aria-label="Pagination"
      className={
        className ??
        "mt-4 flex items-center justify-between gap-3 text-sm"
      }
    >
      <span className="text-muted-foreground">
        Halaman {currentPage} dari {totalPages}
      </span>
      <div className="flex gap-2">
        {currentPage > 1 && (
          <LinkButton variant="outline" href={hrefForPage(currentPage - 1)}>
            Sebelumnya
          </LinkButton>
        )}
        {currentPage < totalPages && (
          <LinkButton variant="outline" href={hrefForPage(currentPage + 1)}>
            Berikutnya
          </LinkButton>
        )}
      </div>
    </nav>
  );
}
