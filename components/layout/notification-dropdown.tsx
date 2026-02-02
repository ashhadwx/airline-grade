"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { formatDateTime } from "@/lib/utils";
import Link from "next/link";
import { useState } from "react";

async function fetchNotifications() {
  const res = await fetch("/api/notifications");
  if (!res.ok) throw new Error("Failed to fetch");
  return res.json();
}

async function markRead(id: string) {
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
  const unreadCount = notifications.filter((n: { readAt?: Date }) => !n.readAt).length;

  async function handleRead(id: string) {
    await markRead(id);
    queryClient.invalidateQueries({ queryKey: ["notifications"] });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" className="relative">
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-destructive text-[10px] text-white flex items-center justify-center">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Notifications</DialogTitle>
        </DialogHeader>
        <ScrollArea className="h-[300px]">
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : notifications.length === 0 ? (
            <p className="text-sm text-muted-foreground">No notifications</p>
          ) : (
            <ul className="space-y-2">
              {notifications.map((n: { _id: string; title: string; body: string; readAt?: string; link?: string; createdAt: string }) => (
                <li
                  key={n._id}
                  className={cn(
                    "p-3 rounded-md border text-sm",
                    n.readAt ? "bg-muted/50" : "bg-primary/5"
                  )}
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="font-medium">{n.title}</p>
                      <p className="text-muted-foreground text-xs mt-0.5">{n.body}</p>
                      <p className="text-xs text-muted-foreground mt-1">{formatDateTime(n.createdAt)}</p>
                    </div>
                    {!n.readAt && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRead(n._id)}
                      >
                        Mark read
                      </Button>
                    )}
                  </div>
                  {n.link && (
                    <Link href={n.link} onClick={() => setOpen(false)} className="text-primary text-xs hover:underline mt-1 inline-block">
                      View
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          )}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}

function cn(...classes: (string | boolean | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}
