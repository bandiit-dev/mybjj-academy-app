"use client";

import { useState } from "react";

export function useListPagination(total: number, pageSize: number) {
  const [requestedPage, setPage] = useState(0);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(requestedPage, pageCount - 1);
  const start = page * pageSize;
  return { page, pageCount, start, setPage };
}

export function ListPagination({
  label,
  pagination,
}: {
  label: string;
  pagination: ReturnType<typeof useListPagination>;
}) {
  const { page, pageCount, setPage } = pagination;
  if (pageCount <= 1) return null;

  return (
    <footer className="students-pagination">
      <span aria-live="polite">
        Página {page + 1} de {pageCount}
      </span>
      <nav aria-label={label}>
        <button
          type="button"
          disabled={page === 0}
          onClick={() => setPage(page - 1)}
        >
          Anterior
        </button>
        <button
          type="button"
          disabled={page === pageCount - 1}
          onClick={() => setPage(page + 1)}
        >
          Próxima
        </button>
      </nav>
    </footer>
  );
}
