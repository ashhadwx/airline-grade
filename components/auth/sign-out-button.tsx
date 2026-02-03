"use client";

import { signOut } from "next-auth/react";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function SignOutButton() {
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={() => signOut({ callbackUrl: "/", redirect: true })}
      aria-label="Sign out"
      className={cn(
        "text-muted-foreground hover:text-foreground hover:bg-muted/80",
        "h-9 px-2 sm:px-3"
      )}
    >
      <LogOut className="h-4 w-4 sm:mr-1.5" />
      <span className="hidden sm:inline">Sign out</span>
    </Button>
  );
}
