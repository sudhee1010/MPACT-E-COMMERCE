import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/**
 * Reusable dark-themed pagination bar for MPACT Admin Panel tables and grids.
 * Supports smart ellipsis page numbers, item range indicator, and optional page-size selector.
 */
export function AdminPagination({
  currentPage = 1,
  totalItems = 0,
  itemsPerPage = 10,
  onPageChange,
  onItemsPerPageChange,
  pageSizeOptions = [10, 20, 50],
  itemLabel = "items",
}) {
  const safeTotal = Math.max(Number(totalItems) || 0, 0);
  const safePerPage = Math.max(Number(itemsPerPage) || 10, 1);
  const totalPages = Math.max(Math.ceil(safeTotal / safePerPage), 1);
  const safePage = Math.min(Math.max(Number(currentPage) || 1, 1), totalPages);

  if (safeTotal === 0) return null;

  const startIndex = (safePage - 1) * safePerPage + 1;
  const endIndex = Math.min(safePage * safePerPage, safeTotal);

  const buildPageNumbers = () => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    const pages = [1];
    const left = Math.max(2, safePage - 1);
    const right = Math.min(totalPages - 1, safePage + 1);

    if (left > 2) pages.push("left-ellipsis");
    for (let p = left; p <= right; p += 1) {
      pages.push(p);
    }
    if (right < totalPages - 1) pages.push("right-ellipsis");
    pages.push(totalPages);

    return pages;
  };

  const pageNumbers = buildPageNumbers();

  const handlePageChange = (nextPage) => {
    const clamped = Math.min(Math.max(nextPage, 1), totalPages);
    if (clamped !== safePage && typeof onPageChange === "function") {
      onPageChange(clamped);
    }
  };

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 mt-4 border-t border-gray-800 text-sm text-gray-300">
      {/* Left: Range + optional page size selector */}
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-xs sm:text-sm text-gray-400">
          Showing{" "}
          <span className="text-white font-semibold">
            {startIndex}–{endIndex}
          </span>{" "}
          of <span className="text-white font-semibold">{safeTotal}</span>{" "}
          {itemLabel}
        </span>

        {typeof onItemsPerPageChange === "function" &&
          pageSizeOptions?.length > 0 && (
            <div className="flex items-center gap-1.5 text-xs text-gray-400">
              <span>Per page:</span>
              <select
                value={safePerPage}
                onChange={(e) => {
                  const nextSize = Number(e.target.value) || 10;
                  onItemsPerPageChange(nextSize);
                  if (typeof onPageChange === "function") {
                    onPageChange(1);
                  }
                }}
                className="bg-[#0f0f0f] border border-gray-700 text-white rounded-lg px-2 py-1 text-xs focus:border-yellow-400 focus:outline-none cursor-pointer"
              >
                {pageSizeOptions.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </div>
          )}
      </div>

      {/* Right: Page controls */}
      {totalPages > 1 && (
        <div className="flex items-center gap-1.5 flex-wrap justify-center">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => handlePageChange(safePage - 1)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0f0f0f] border border-gray-700 text-gray-200 hover:border-yellow-400 hover:text-yellow-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-xs font-medium cursor-pointer"
          >
            <ChevronLeft size={14} />
            Prev
          </button>

          {pageNumbers.map((item, idx) =>
            typeof item === "string" ? (
              <span
                key={`${item}-${idx}`}
                className="px-2 py-1 text-gray-500 text-xs select-none"
              >
                …
              </span>
            ) : (
              <button
                key={item}
                type="button"
                onClick={() => handlePageChange(item)}
                className={`min-w-[32px] px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                  item === safePage
                    ? "bg-yellow-400 text-black border-yellow-400"
                    : "bg-[#0f0f0f] text-gray-300 border-gray-700 hover:border-yellow-400 hover:text-yellow-400"
                }`}
              >
                {item}
              </button>
            )
          )}

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => handlePageChange(safePage + 1)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0f0f0f] border border-gray-700 text-gray-200 hover:border-yellow-400 hover:text-yellow-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-xs font-medium cursor-pointer"
          >
            Next
            <ChevronRight size={14} />
          </button>
        </div>
      )}
    </div>
  );
}

export default AdminPagination;
