import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface Column<T> {
  key: string;
  header: string;
  align?: "left" | "right" | "center";
  className?: string;
  render: (row: T) => ReactNode;
}

export interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  keyExtractor: (row: T) => string;
  emptyMessage?: string;
}

export function DataTable<T>({
  columns,
  data,
  keyExtractor,
  emptyMessage = "No records found.",
}: DataTableProps<T>) {
  if (data.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface/60 px-6 py-12 text-center">
        <p className="text-sm text-muted-foreground">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <>
      {/* Mobile App Card List */}
      <div className="space-y-3 md:hidden">
        {data.map((row) => {
          const id = keyExtractor(row);
          const actionCol = columns.find(
            (c) => c.key === "actions" || c.key === "action"
          );
          const dataCols = columns.filter(
            (c) => c.key !== "actions" && c.key !== "action"
          );

          return (
            <div
              key={id}
              className="overflow-hidden rounded-2xl border border-border bg-surface/95 p-4 shadow-sm space-y-3"
            >
              <div className="space-y-2.5">
                {dataCols.map((col, idx) => (
                  <div
                    key={col.key}
                    className={cn(
                      "flex items-start justify-between gap-3",
                      idx === 0
                        ? "border-b border-border/60 pb-2.5"
                        : "text-xs"
                    )}
                  >
                    {idx > 0 && (
                      <span className="shrink-0 pt-0.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                        {col.header}
                      </span>
                    )}
                    <div
                      className={cn(
                        "min-w-0 break-words",
                        idx === 0 ? "w-full" : "text-right"
                      )}
                    >
                      {col.render(row)}
                    </div>
                  </div>
                ))}
              </div>

              {actionCol && (
                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border/60 pt-3">
                  {actionCol.render(row)}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Desktop & Tablet Table */}
      <div className="hidden md:block overflow-x-auto rounded-xl border border-border bg-surface/95">
        <table className="w-full min-w-[640px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-border bg-surface-elevated/70">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={cn(
                    "px-4 py-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground",
                    col.align === "right" && "text-right",
                    col.align === "center" && "text-center",
                    col.className
                  )}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {data.map((row) => (
              <tr
                key={keyExtractor(row)}
                className="transition-colors hover:bg-muted/40"
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={cn(
                      "px-4 py-3.5 text-foreground",
                      col.align === "right" && "text-right",
                      col.align === "center" && "text-center",
                      col.className
                    )}
                  >
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
