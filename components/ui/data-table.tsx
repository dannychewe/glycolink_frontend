import * as React from "react";
import { cn } from "@/lib/utils/cn";

export type DataTableColumn<Row> = {
  key: string;
  header: React.ReactNode;
  render: (row: Row) => React.ReactNode;
  className?: string;
  headerClassName?: string;
};

/** Semantic, horizontally scrollable table for structured worklists. */
export function DataTable<Row>({
  rows,
  columns,
  getRowKey,
  label,
  className,
  tableClassName,
}: {
  rows: Row[];
  columns: DataTableColumn<Row>[];
  getRowKey: (row: Row) => React.Key;
  label: string;
  className?: string;
  tableClassName?: string;
}) {
  return (
    <div className={cn("w-full overflow-x-auto", className)}>
      <table className={cn("w-full min-w-[28rem] border-collapse text-left", tableClassName)} aria-label={label}>
        <thead className="bg-primary/[0.045] text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
          <tr>
            {columns.map((column) => (
              <th key={column.key} scope="col" className={cn("px-4 py-3 first:pl-0 last:pr-0", column.headerClassName)}>
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border/80">
          {rows.map((row) => (
            <tr key={getRowKey(row)} className="transition-colors hover:bg-primary/[0.025]">
              {columns.map((column) => (
                <td key={column.key} className={cn("px-4 py-3.5 align-middle first:pl-0 last:pr-0", column.className)}>
                  {column.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
