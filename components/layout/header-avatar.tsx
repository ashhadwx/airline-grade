"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { useQuery } from "@tanstack/react-query";
import { UserAvatar } from "@/components/ui/avatar";

async function fetchProfile() {
  const res = await fetch("/api/profile");
  if (!res.ok) return null;
  return res.json() as Promise<{ image?: string; name?: string } | null>;
}

export function HeaderAvatar() {
  const { data: session } = useSession();
  const { data: profile } = useQuery({
    queryKey: ["profile"],
    queryFn: fetchProfile,
    staleTime: 60 * 1000,
  });
  const image = profile?.image ?? (session?.user as { image?: string | null })?.image;
  const name = session?.user?.name ?? profile?.name ?? undefined;

  return (
    <Link href="/profile" className="flex items-center shrink-0">
      <UserAvatar
        src={image}
        name={name}
        size="sm"
        className="ring-2 ring-background"
      />
    </Link>
  );
}
