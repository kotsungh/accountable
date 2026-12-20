import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type Column,
  type ColumnDef,
  type Header,
  type PaginationState,
  type SortingState,
  type Table,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown, Search } from 'lucide-react';
import { useEffect, useId, useMemo, useState, type ReactNode } from 'react';
import { searchRows, type SearchField } from '../lib/search';
import { Button } from './Button';

/** How a column is laid out, given in its `meta`. */
export type ColumnLayout = {
  numeric?: boolean;
  /** The cell that holds the record's name, which opens its page. */
  isName?: boolean;
  width?: string;
  /** A column the table can do without when it's narrow, such as beside the Copilot's panel. */
  optional?: boolean;
};

function layoutOf<Row>(column: Column<Row, unknown>): ColumnLayout {
  return column.columnDef.meta ?? {};
}

export const PAGE_SIZE = 50;

type Props<Row> = {
  data: Row[];
  columns: ColumnDef<Row>[];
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
  const [query, setQuery] = useState('');
  const [sorting, setSorting] = useState<SortingState>(initialSort);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize });
  const rows = useMemo(
    () => (searchFields ? searchRows(data, query, searchFields) : data),
    [data, query, searchFields],
  );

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
    if (pagination.pageIndex >= pageCount)
      setPagination((p) => ({ ...p, pageIndex: pageCount - 1 }));
  }, [pageCount, pagination.pageIndex]);

  const emptyText =
    query.trim() && data.length > 0
      ? `No ${noun} match "${query.trim()}".`
      : (emptyMessage ?? `No ${noun} yet.`);
  const showFooter = rows.length > pageSize || (searchFields !== undefined && rows.length > 0);

  return (
    <div>
      {(searchFields || toolbar) && (
        <div className="table-toolbar">
          {searchFields ? <SearchBox noun={noun} query={query} onChange={setQuery} /> : <span />}
          {toolbar}
        </div>
      )}
      <table className="data-table" aria-label={label}>
        <thead>
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header) => (
                <HeaderCell key={header.id} header={header} />
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row) => (
            <tr key={row.id}>
              {row.getVisibleCells().map((cell) => (
                <td key={cell.id} className={cellClass(layoutOf(cell.column))}>
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </td>
              ))}
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={table.getVisibleLeafColumns().length} className="data-table__empty">
                {emptyText}
              </td>
            </tr>
          )}
        </tbody>
      </table>
      {showFooter && (
        <TableFooter
          table={table}
          total={rows.length}
          pageIndex={pagination.pageIndex}
          pageSize={pageSize}
        />
      )}
    </div>
  );
}

function SearchBox({
  noun,
  query,
  onChange,
}: {
  noun: string;
  query: string;
  onChange: (query: string) => void;
}) {
  const searchId = useId();
  return (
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
        onChange={(event) => onChange(event.target.value)}
        autoComplete="off"
      />
    </div>
  );
}

function ariaSortOf<Row>(column: Column<Row, unknown>) {
  const sorted = column.getIsSorted();
  if (sorted === 'asc') return 'ascending';
  if (sorted === 'desc') return 'descending';
  return column.getCanSort() ? 'none' : undefined;
}

function SortIcon({ sorted }: { sorted: false | 'asc' | 'desc' }) {
  if (sorted === 'asc') return <ArrowUp size={13} aria-hidden="true" />;
  if (sorted === 'desc') return <ArrowDown size={13} aria-hidden="true" />;
  return <ArrowUpDown size={13} aria-hidden="true" opacity={0.45} />;
}

function HeaderCell<Row>({ header }: { header: Header<Row, unknown> }) {
  const column = header.column;
  const layout = layoutOf(column);
  const content = flexRender(column.columnDef.header, header.getContext());
  return (
    <th
      aria-sort={ariaSortOf(column)}
      className={cellClass(layout, false)}
      style={{ width: layout.width }}
    >
      {column.getCanSort() ? (
        <button type="button" onClick={column.getToggleSortingHandler()}>
          {content}
          <SortIcon sorted={column.getIsSorted()} />
        </button>
      ) : (
        content
      )}
    </th>
  );
}

function cellClass(layout: ColumnLayout, isBody = true): string | undefined {
  const classes = [
    layout.numeric && 'is-numeric',
    isBody && layout.isName && 'is-name',
    layout.optional && 'is-optional',
  ].filter(Boolean);
  return classes.join(' ') || undefined;
}

function TableFooter<Row>({
  table,
  total,
  pageIndex,
  pageSize,
}: {
  table: Table<Row>;
  total: number;
  pageIndex: number;
  pageSize: number;
}) {
  const first = total === 0 ? 0 : pageIndex * pageSize + 1;
  const last = Math.min(total, (pageIndex + 1) * pageSize);
  return (
    <div className="table-footer">
      <span aria-live="polite">
        Showing {first === last ? first : `${first}–${last}`} of {total.toLocaleString('en-US')}
      </span>
      {total > pageSize && (
        <div className="table-footer__pages">
          <Button
            size="sm"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
          >
            Previous
          </Button>
          <Button size="sm" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
