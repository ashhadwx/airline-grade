"use client";

import * as React from "react";
import { UserAvatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { Upload, Loader2, Link2, X } from "lucide-react";

export interface ImageUploadFieldProps {
  value: string;
  onChange: (url: string) => void;
  avatarName?: string | null;
  size?: "sm" | "md" | "lg";
  disabled?: boolean;
  /** Main label; omit when a section heading (e.g. "Profile photo") is used above. */
  label?: string;
  /** ID of the element that labels this field (e.g. section heading), for accessibility when label is hidden. */
  ariaLabelledBy?: string;
  showUrlInput?: boolean;
  error?: string;
  onUploadError?: (err: Error) => void;
  className?: string;
}

const avatarSizeClasses = {
  sm: "h-16 w-16",
  md: "h-20 w-20",
  lg: "h-24 w-24",
};

export function ImageUploadField({
  value,
  onChange,
  avatarName,
  size = "md",
  disabled,
  label = "Profile image",
  ariaLabelledBy,
  showUrlInput = true,
  error,
  onUploadError,
  className,
}: ImageUploadFieldProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const errorId = React.useId();
  const [uploading, setUploading] = React.useState(false);
  const [dragOver, setDragOver] = React.useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    e.target.value = "";
    try {
      const formData = new FormData();
      formData.set("image", file);
      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data?.error?.message ?? "Upload failed");
      }
      const data = await res.json();
      const url = data?.url ?? data?.data?.url;
      if (url) onChange(url);
    } catch (err) {
      onUploadError?.(err instanceof Error ? err : new Error("Upload failed"));
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (disabled || uploading) return;
    const file = e.dataTransfer.files?.[0];
    if (!file?.type.startsWith("image/")) return;
    const dt = new DataTransfer();
    dt.items.add(file);
    const input = inputRef.current;
    if (input) {
      input.files = dt.files;
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (disabled || uploading) return;
    setDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
  };

  const triggerUpload = () => inputRef.current?.click();

  return (
    <div
      className={cn("space-y-3", !label && "pt-0", className)}
      aria-labelledby={!label && ariaLabelledBy ? ariaLabelledBy : undefined}
    >
      {label && <Label className="text-sm font-medium">{label}</Label>}

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="sr-only"
        onChange={handleFileChange}
        disabled={disabled}
        aria-label="Upload image file"
      />

      <div className="flex flex-col sm:flex-row gap-4">
        {/* Avatar preview */}
        <div className="flex flex-col items-center sm:items-start gap-2 shrink-0">
          <div
            className={cn(
              "relative rounded-full ring-2 ring-border bg-muted/30 overflow-hidden transition-shadow",
              error && "ring-destructive/50",
              avatarSizeClasses[size]
            )}
          >
            <UserAvatar
              src={value || undefined}
              name={avatarName}
              size={size}
              className={cn("h-full w-full rounded-full", avatarSizeClasses[size])}
            />
            {value && !disabled && (
              <button
                type="button"
                onClick={() => onChange("")}
                className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50 opacity-0 hover:opacity-100 focus:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 transition-opacity"
                aria-label="Remove photo"
              >
                <X className="h-6 w-6 text-white" />
              </button>
            )}
          </div>
          {value && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-muted-foreground hover:text-foreground h-8 text-xs"
              onClick={() => onChange("")}
              disabled={disabled}
            >
              Remove
            </Button>
          )}
        </div>

        {/* Upload zone + URL */}
        <div className="flex-1 min-w-0 space-y-3">
          <div
            role="button"
            tabIndex={0}
            onClick={disabled || uploading ? undefined : triggerUpload}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                if (!disabled && !uploading) triggerUpload();
              }
            }}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            aria-busy={uploading}
            aria-labelledby={ariaLabelledBy || undefined}
            aria-label={!ariaLabelledBy ? "Upload or drop image" : undefined}
            className={cn(
              "rounded-lg border-2 border-dashed transition-colors flex flex-col items-center justify-center min-h-[120px] px-4 py-4 cursor-pointer",
              "focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              dragOver && "border-primary bg-primary/5",
              !dragOver && !error && "border-border bg-muted/20 hover:border-muted-foreground/30 hover:bg-muted/30",
              error && "border-destructive/50 bg-destructive/5",
              (disabled || uploading) && "pointer-events-none opacity-60"
            )}
          >
            {uploading ? (
              <>
                <Loader2 className="h-8 w-8 text-muted-foreground animate-spin mb-2" />
                <span className="text-sm font-medium text-muted-foreground">Uploading…</span>
              </>
            ) : (
              <>
                <Upload className="h-8 w-8 text-muted-foreground mb-2" />
                <span className="text-sm font-medium text-foreground">
                  Drop an image here or click to upload
                </span>
                <span className="text-xs text-muted-foreground mt-0.5">
                  JPEG, PNG, WebP or GIF · Max 1GB
                </span>
              </>
            )}
          </div>

          {showUrlInput && (
            <div className="relative">
              <Link2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              <Input
                placeholder="Or paste image URL"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                disabled={disabled}
                className={cn(
                  "pl-9 h-10",
                  error && "border-destructive focus-visible:ring-destructive"
                )}
                aria-invalid={!!error}
                aria-describedby={error ? errorId : undefined}
              />
            </div>
          )}
        </div>
      </div>

      {error && (
        <p id={errorId} className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
