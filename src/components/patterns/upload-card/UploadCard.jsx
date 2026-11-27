"use client";

import { useRef } from "react";
import { CloudUpload } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import "./UploadCard.css";

// Document upload slot (BEM block: .upload-card). `onFiles` receives the selected FileList.
// A drop zone: click "Choose file" or drag a file onto it. `status` is the small line under the
// button, e.g. "PDF · Maximum 4 MB".
export function UploadCard({
    title = "Choose a file to upload",
    description = "Add a file from your device.",
    status,
    accept,
    multiple = false,
    onFiles,
    className,
}) {
    const inputRef = useRef(null);

    function handleDrop(event) {
        event.preventDefault();
        if (event.dataTransfer.files.length)
            onFiles?.(event.dataTransfer.files);
    }

    return (
        <div
            onDragOver={(event) => event.preventDefault()}
            onDrop={handleDrop}
            className={cn("upload-card", className)}
        >
            <CloudUpload
                className="upload-card__icon"
                strokeWidth={1.5}
                aria-hidden
            />
            <p className="upload-card__title">{title}</p>
            {description && (
                <p className="upload-card__description">{description}</p>
            )}
            <Button
                onClick={() => inputRef.current?.click()}
                className="upload-card__button"
            >
                Choose file
            </Button>
            {status && <p className="upload-card__status">{status}</p>}
            <input
                ref={inputRef}
                type="file"
                hidden
                accept={accept}
                multiple={multiple}
                onChange={(e) => {
                    onFiles?.(e.target.files);
                    e.target.value = ""; // choosing the same file again still fires onChange
                }}
            />
        </div>
    );
}
