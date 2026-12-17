/** A way to read one searchable column from a row. */
export type SearchField<Row> = (row: Row) => string | number | null | undefined;

/**
 * Table search: ignores case and matches any part of the chosen columns.
 * An empty search returns every row.
 */
export function searchRows<Row>(rows: Row[], query: string, fields: SearchField<Row>[]): Row[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return rows;
  return rows.filter((row) =>
    fields.some((field) => {
      const value = field(row);
      return value !== null && value !== undefined && String(value).toLowerCase().includes(needle);
    }),
  );
}
