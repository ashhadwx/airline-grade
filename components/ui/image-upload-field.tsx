"use client";

import * as React from "react";
import { UserAvatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { Upload, Loader2 } from "lucide-react";

export interface ImageUploadFieldProps {
  value: string;
  onChange: (url: string) => void;
  avatarName?: string | null;
  size?: "sm" | "md" | "lg";
  disabled?: boolean;
  label?: string;
  showUrlInput?: boolean;
  error?: string;
  onUploadError?: (err: Error) => void;
  className?: string;
}

export function ImageUploadField({
  value,
  onChange,
  avatarName,
  size = "md",
  disabled,
  label = "Profile image",
  showUrlInput = true,
  error,
  onUploadError,
  className,
}: ImageUploadFieldProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = React.useState(false);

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

  return (
    <div className={cn("space-y-2", className)}>
      {label && <Label>{label}</Label>}
      <div className="flex items-center gap-3 flex-wrap">
        <UserAvatar
          src={value || undefined}
          name={avatarName}
          size={size}
        />
        <div className="flex flex-col gap-1.5 min-w-0 flex-1">
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="hidden"
            onChange={handleFileChange}
            disabled={disabled}
          />
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled || uploading}
              onClick={() => inputRef.current?.click()}
            >
              {uploading ? (
                <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
              ) : (
                <Upload className="h-4 w-4 mr-1.5" />
              )}
              {uploading ? "Uploading…" : "Upload from device"}
            </Button>
          </div>
          {showUrlInput && (
            <Input
              placeholder="Or paste image URL"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              disabled={disabled}
              className="mt-1"
            />
          )}
        </div>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <p className="text-xs text-muted-foreground">
        JPEG, PNG, WebP or GIF. Max 1GB.
      </p>
    </div>
  );
}
