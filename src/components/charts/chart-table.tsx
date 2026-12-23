/**
 * The "table view" every chart ships with: the same numbers as plain text, so
 * nothing depends on hovering, colour or sight.
 */
export function ChartTable({
  caption,
  columns,
  rows,
}: {
  caption: string;
  columns: string[];
  rows: string[][];
}) {
  return (
    <details className="group text-sm">
      <summary className="inline-flex h-11 cursor-pointer items-center font-semibold text-primary-text underline-offset-4 hover:underline">
        View as table
      </summary>
      <div className="max-h-72 overflow-auto rounded-xl border">
        <table className="w-full text-left">
          <caption className="sr-only">{caption}</caption>
          <thead className="sticky top-0 bg-muted text-muted-foreground">
            <tr>
              {columns.map((c) => (
                <th key={c} scope="col" className="px-3 py-2 font-semibold">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i} className="border-t">
                {row.map((cell, j) => (
                  <td key={j} className="px-3 py-2 tabular-nums">
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
