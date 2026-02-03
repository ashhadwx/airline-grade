"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Check, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { formatRelativeTime } from "@/lib/utils";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { useState } from "react";

interface NotificationItem {
  _id: string;
  title: string;
  body: string;
  readAt?: string | null;
  link?: string | null;
  createdAt: string;
}

async function fetchNotifications(): Promise<NotificationItem[]> {
  const res = await fetch("/api/notifications");
  if (!res.ok) throw new Error("Failed to fetch");
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

async function markRead(id: string): Promise<void> {
  await fetch(`/api/notifications/${id}/read`, { method: "POST" });
}

export function NotificationDropdown() {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const { data: notifications = [], isLoading } = useQuery({
    queryKey: ["notifications"],
    queryFn: fetchNotifications,
    enabled: open,
  });
  const unreadCount = notifications.filter((n) => !n.readAt).length;

  async function handleRead(id: string) {
    await markRead(id);
    queryClient.invalidateQueries({ queryKey: ["notifications"] });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={unreadCount > 0 ? `${unreadCount} unread notifications` : "Notifications"}
          className="relative h-9 w-9 text-muted-foreground hover:text-foreground hover:bg-muted/80"
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span
              className={cn(
                "absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full",
                "bg-primary text-primary-foreground text-[10px] font-semibold",
                "flex items-center justify-center ring-2 ring-card"
              )}
            >
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md p-0 gap-0 overflow-hidden sm:rounded-xl">
        <DialogHeader className="px-4 pt-4 pb-3 pr-12 border-b border-border/80 space-y-0">
          <div className="flex items-center justify-between gap-3">
            <DialogTitle className="text-lg font-semibold">Notifications</DialogTitle>
            {unreadCount > 0 && (
              <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
                {unreadCount} new
              </span>
            )}
          </div>
        </DialogHeader>

        <ScrollArea className="h-[min(70vh,360px)]">
          {isLoading ? (
            <div className="p-4 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="rounded-lg border border-border/80 p-3 space-y-2 animate-pulse">
                  <div className="h-4 bg-muted rounded w-3/4" />
                  <div className="h-3 bg-muted rounded w-full" />
                  <div className="h-3 bg-muted rounded w-1/3" />
                </div>
              ))}
            </div>
          ) : notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 px-6 text-center">
              <div className="rounded-full bg-muted/80 p-4 mb-3">
                <Bell className="h-8 w-8 text-muted-foreground" strokeWidth={1.5} />
              </div>
              <p className="font-medium text-foreground">No notifications yet</p>
              <p className="text-sm text-muted-foreground mt-1 max-w-[240px]">
                When you get updates about swaps, roster, or leaves, they’ll show up here.
              </p>
            </div>
          ) : (
            <ul className="p-2 space-y-1">
              {notifications.map((n) => (
                <li
                  key={n._id}
                  className={cn(
                    "rounded-lg transition-colors",
                    !n.readAt && "bg-primary/[0.06]"
                  )}
                >
                  <div
                    className={cn(
                      "relative flex gap-3 p-3 rounded-lg border border-transparent",
                      !n.readAt && "border-l-2 border-l-primary pl-[10px]"
                    )}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <p className={cn(
                          "text-sm leading-snug",
                          !n.readAt ? "font-medium text-foreground" : "text-muted-foreground"
                        )}>
                          {n.title}
                        </p>
                        {!n.readAt && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 shrink-0 text-muted-foreground hover:text-primary hover:bg-primary/10"
                            onClick={() => handleRead(n._id)}
                            aria-label="Mark as read"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                        {n.body}
                      </p>
                      <div className="flex items-center gap-2 mt-2">
                        <span className="text-[11px] text-muted-foreground">
                          {formatRelativeTime(n.createdAt)}
                        </span>
                        {n.link && (
                          <Link
                            href={n.link}
                            onClick={() => setOpen(false)}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                          >
                            View
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
