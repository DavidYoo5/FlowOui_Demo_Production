import { MessageSquareWarning } from "lucide-react";
import { cn } from "@/lib/utils";
import "./ReviewRequestNote.css";

// What the case team asked the client to change, shown beside the answer it's about
// (BEM block: .request-note). `request` from getReviewRequests (data/intake-data.js).
//   showLabel  also say which answer it's about ("Personal / Middle name"), for lists
export function ReviewRequestNote({ request, showLabel = false, className }) {
    return (
        <div role="note" className={cn("request-note", className)}>
            <MessageSquareWarning aria-hidden className="request-note__icon" />
            <div className="request-note__text">
                <p className="request-note__title">
                    {showLabel ? `${request.label}: ` : ""}Your case team asked
                    for a change
                </p>
                <p className="request-note__message">{request.message}</p>
                {request.createdByName && (
                    <p className="request-note__meta">
                        {request.createdByName}
                    </p>
                )}
            </div>
        </div>
    );
}
