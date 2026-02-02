"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

function getInitials(name: string | null | undefined): string {
  if (!name || !name.trim()) return "?";
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase().slice(0, 2);
  }
  return name.slice(0, 2).toUpperCase();
}

export interface UserAvatarProps extends React.HTMLAttributes<HTMLDivElement> {
  src?: string | null;
  name?: string | null;
  size?: "sm" | "md" | "lg";
}

const sizeClasses = {
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-16 w-16 text-lg",
};

export function UserAvatar({ src, name, size = "md", className, ...props }: UserAvatarProps) {
  const [imgError, setImgError] = React.useState(false);
  const showImg = src && src.trim() && !imgError;
  const initials = getInitials(name);

  return (
    <div
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 text-primary font-medium",
        sizeClasses[size],
        className
      )}
      {...props}
    >
      {showImg ? (
        <img
          src={src}
          alt={name ? `${name} avatar` : "Avatar"}
          className="h-full w-full object-cover"
          onError={() => setImgError(true)}
        />
      ) : (
        <span>{initials}</span>
      )}
    </div>
  );
}
