import { cn } from "@/lib/utils";
import "./CustomTable.css";

// Bordered table (BEM block: .table). Wide tables scroll sideways on small screens.
// columns: [{ key: "name", header: "Name", width: "31%" }]   (width is optional)
// rows:    [{ id: 1, name: "..." }]
// Optional: highlightRow(row) → true gives that row the blue tint (.table__row--highlight).
// Cells can be text or elements.
export function CustomTable({
    columns = [],
    rows = [],
    emptyMessage = "No data",
    highlightRow,
    className,
}) {
    return (
        <div className={cn("table", className)}>
            <table className="table__grid">
                <thead className="table__head">
                    <tr className="table__head-row">
                        {columns.map((col) => (
                            <th
                                key={col.key}
                                scope="col"
                                className="table__header"
                                style={
                                    col.width ? { width: col.width } : undefined
                                }
                            >
                                {col.header}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {rows.length === 0 ? (
                        <tr className="table__row">
                            <td
                                colSpan={columns.length}
                                className="table__cell table__cell--empty"
                            >
                                {emptyMessage}
                            </td>
                        </tr>
                    ) : (
                        rows.map((row) => (
                            <tr
                                key={row.id}
                                className={cn(
                                    "table__row",
                                    highlightRow?.(row) &&
                                        "table__row--highlight",
                                )}
                            >
                                {columns.map((col) => (
                                    <td key={col.key} className="table__cell">
                                        {row[col.key]}
                                    </td>
                                ))}
                            </tr>
                        ))
                    )}
                </tbody>
            </table>
        </div>
    );
}
