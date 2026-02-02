"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { Building2, Plus } from "lucide-react";
import { ROLES } from "@/lib/constants";
import { Button } from "@/components/ui/button";

async function fetchOrganizations() {
  const res = await fetch("/api/organizations");
  if (!res.ok) throw new Error("Failed to fetch organizations");
  return res.json() as Promise<{ _id: string; name: string; code: string }[]>;
}

export function DashboardOrgSelector() {
  const { data: session } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlOrgId = searchParams.get("orgId");
  // Default to user's organization if no URL param is set
  const currentOrgId = urlOrgId || session?.user?.orgId || "";

  const { data: orgs } = useQuery({
    queryKey: ["organizations"],
    queryFn: fetchOrganizations,
    enabled: session?.user?.role === ROLES.SUPER_ADMIN,
  });

  if (session?.user?.role !== ROLES.SUPER_ADMIN) return null;

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.target.value;
    const url = new URL(window.location.href);
    if (value) {
      url.searchParams.set("orgId", value);
    } else {
      url.searchParams.delete("orgId");
    }
    router.push(url.pathname + url.search);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Building2 className="h-4 w-4 text-muted-foreground shrink-0" />
      {orgs && orgs.length > 0 ? (
        <>
          <select
            value={currentOrgId ?? ""}
            onChange={handleChange}
            className="flex h-9 rounded-md border border-input bg-background px-3 py-1.5 text-sm"
            aria-label="Select organization"
          >
            <option value="">All / My org</option>
            {orgs.map((org) => (
              <option key={org._id} value={org._id}>
                {org.name} ({org.code})
              </option>
            ))}
          </select>
          <Button variant="outline" size="sm" asChild className="gap-1">
            <Link href="/organizations/new">
              <Plus className="h-4 w-4" />
              New organization
            </Link>
          </Button>
        </>
      ) : (
        <Button size="sm" asChild className="gap-1">
          <Link href="/organizations/new">
            <Plus className="h-4 w-4" />
            Create organization
          </Link>
        </Button>
      )}
    </div>
  );
}
