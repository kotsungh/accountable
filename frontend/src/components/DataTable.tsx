import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type PaginationState,
  type SortingState,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown, Search } from 'lucide-react';
import { useEffect, useId, useMemo, useState, type ReactNode } from 'react';
import { searchRows, type SearchField } from '../lib/search';
import { Button } from './Button';

declare module '@tanstack/react-table' {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData, TValue> {
    numeric?: boolean;
    /** The cell that holds the record's name, which opens its page. */
    isName?: boolean;
    width?: string;
  }
}

export const PAGE_SIZE = 50;

type Props<Row> = {
  data: Row[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  columns: ColumnDef<Row, any>[];
  /** The plural noun for messages: "No contacts match …". */
  noun: string;
  getRowId: (row: Row) => string;
  /** The columns the search box covers. Leave out for a table with no search box. */
  searchFields?: SearchField<Row>[];
  initialSort?: SortingState;
  pageSize?: number;
  /** Shown beside the search box, such as a filter. */
  toolbar?: ReactNode;
  /** Shown when there are no rows at all. */
  emptyMessage?: string;
  /** A label for the table, for screen readers. */
  label: string;
};

/** A table with a search box, headings that sort, and 50 rows a page. Search, sort and paging happen in the browser. */
export function DataTable<Row>({
  data,
  columns,
  noun,
  getRowId,
  searchFields,
  initialSort = [{ id: 'name', desc: false }],
  pageSize = PAGE_SIZE,
  toolbar,
  emptyMessage,
  label,
}: Props<Row>) {
  const searchId = useId();
  const [query, setQuery] = useState('');
  const [sorting, setSorting] = useState<SortingState>(initialSort);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize });
  const rows = useMemo(() => (searchFields ? searchRows(data, query, searchFields) : data), [data, query, searchFields]);

  const table = useReactTable({
    data: rows,
    columns,
    getRowId,
    state: { sorting, pagination },
    onSortingChange: (updater) => {
      setSorting(updater);
      setPagination((p) => ({ ...p, pageIndex: 0 }));
    },
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    enableSortingRemoval: false,
    sortDescFirst: false,
    autoResetPageIndex: false,
  });

  // Back to the first page when the search changes, and never past the last page.
  useEffect(() => setPagination((p) => ({ ...p, pageIndex: 0 })), [query]);
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  useEffect(() => {
    if (pagination.pageIndex >= pageCount) setPagination((p) => ({ ...p, pageIndex: pageCount - 1 }));
  }, [pageCount, pagination.pageIndex]);

  const first = rows.length === 0 ? 0 : pagination.pageIndex * pageSize + 1;
  const last = Math.min(rows.length, (pagination.pageIndex + 1) * pageSize);
  const visibleColumns = table.getVisibleLeafColumns().length;

  return (
    <div>
      {(searchFields || toolbar) && (
        <div className="table-toolbar">
          {searchFields ? (
            <div className="search">
              <Search size={16} aria-hidden="true" />
              <label htmlFor={searchId} className="visually-hidden">
                Search {noun}
              </label>
              <input
                id={searchId}
                type="search"
                placeholder={`Search ${noun}`}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                autoComplete="off"
              />
            </div>
          ) : (
            <span />
          )}
          {toolbar}
        </div>
      )}
      <table className="data-table" aria-label={label}>
        <thead>
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header) => {
                const column = header.column;
                const sorted = column.getIsSorted();
                const ariaSort = sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : column.getCanSort() ? 'none' : undefined;
                const content = flexRender(column.columnDef.header, header.getContext());
                return (
                  <th
                    key={header.id}
                    aria-sort={ariaSort}
                    className={column.columnDef.meta?.numeric ? 'is-numeric' : undefined}
                    style={{ width: column.columnDef.meta?.width }}
                  >
                    {column.getCanSort() ? (
                      <button type="button" onClick={column.getToggleSortingHandler()}>
                        {content}
                        {sorted === 'asc' ? (
                          <ArrowUp size={13} aria-hidden="true" />
                        ) : sorted === 'desc' ? (
                          <ArrowDown size={13} aria-hidden="true" />
                        ) : (
                          <ArrowUpDown size={13} aria-hidden="true" opacity={0.45} />
                        )}
                      </button>
                    ) : (
                      content
                    )}
                  </th>
                );
              })}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row) => (
            <tr key={row.id}>
              {row.getVisibleCells().map((cell) => {
                const meta = cell.column.columnDef.meta;
                return (
                  <td key={cell.id} className={[meta?.numeric && 'is-numeric', meta?.isName && 'is-name'].filter(Boolean).join(' ') || undefined}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                );
              })}
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={visibleColumns} className="data-table__empty">
                {query.trim() && data.length > 0 ? `No ${noun} match "${query.trim()}".` : (emptyMessage ?? `No ${noun} yet.`)}
              </td>
            </tr>
          )}
        </tbody>
      </table>
      {rows.length > pageSize || (searchFields && rows.length > 0) ? (
        <div className="table-footer">
          <span aria-live="polite">
            Showing {first === last ? first : `${first}–${last}`} of {rows.length.toLocaleString('en-US')}
          </span>
          {rows.length > pageSize && (
            <div className="table-footer__pages">
              <Button size="sm" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()}>
                Previous
              </Button>
              <Button size="sm" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>
                Next
              </Button>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
