"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import { UserAvatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

async function fetchProfile(): Promise<{ image?: string; name?: string } | null> {
  const res = await fetch("/api/profile");
  if (!res.ok) return null;
  return res.json();
}

export function HeaderAvatar() {
  const { data: session } = useSession();
  const { data: profile } = useQuery({
    queryKey: ["profile"],
    queryFn: fetchProfile,
    staleTime: 60 * 1000,
  });
  const image = profile?.image ?? (session?.user as { image?: string | null })?.image;
  const name = session?.user?.name ?? profile?.name ?? "Account";

  return (
    <Link
      href="/profile"
      className={cn(
        "group flex items-center gap-2 shrink-0 rounded-full transition-all duration-200",
        "hover:bg-muted/80 active:bg-muted",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        "py-1.5 pr-2.5 pl-1.5 md:pl-2 md:pr-3"
      )}
      aria-label="Open profile"
    >
      <span className="relative flex shrink-0">
        <UserAvatar
          src={image}
          name={name}
          size="sm"
          className={cn(
            "ring-2 ring-border transition-shadow duration-200",
            "group-hover:ring-primary/20"
          )}
        />
      </span>
      <span className="hidden sm:flex flex-col items-start min-w-0 max-w-[120px]">
        <span className="text-sm font-medium text-foreground truncate w-full text-left">
          {name}
        </span>
        <span className="text-[11px] text-muted-foreground truncate w-full text-left leading-tight">
          Profile
        </span>
      </span>
      <ChevronRight className="hidden sm:block h-4 w-4 text-muted-foreground shrink-0" aria-hidden />
    </Link>
  );
}
