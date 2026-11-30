import { cn } from "@/lib/utils";
import "./CustomList.css";

// Vertical list (BEM block: .list). Pass `items` + `renderItem`, or plain <li> children.
// Note: renderItem is a function, so only pass it from a server component
// rendering this directly, or from a client component.
export function CustomList({
    items,
    renderItem,
    children,
    emptyMessage = "Nothing here yet",
    className,
}) {
    if (items && items.length === 0)
        return <p className="list-empty">{emptyMessage}</p>;
    return (
        <ul className={cn("list", className)}>
            {items
                ? items.map((item, i) => (
                      <li key={item.id ?? i}>{renderItem(item)}</li>
                  ))
                : children}
        </ul>
    );
}
