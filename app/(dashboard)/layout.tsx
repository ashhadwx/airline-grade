import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import Link from "next/link";
import { DashboardNav } from "@/components/layout/dashboard-nav";
import { NotificationDropdown } from "@/components/layout/notification-dropdown";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { HeaderAvatar } from "@/components/layout/header-avatar";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/auth/login");

  return (
    <div className="min-h-screen flex bg-muted/30">
      <aside className="w-60 border-r bg-card flex flex-col shadow-sm transition-shadow duration-200">
        <div className="p-4 border-b">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 font-semibold text-lg text-foreground transition-opacity hover:opacity-90"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground text-sm font-bold shadow-sm transition-transform hover:scale-105">
              A
            </span>
            Air Hostess
          </Link>
        </div>
        <div className="flex-1 overflow-y-auto p-3">
          <DashboardNav />
        </div>
      </aside>
      <main className="flex-1 flex flex-col min-w-0">
        <header className="h-14 border-b flex items-center justify-between px-4 md:px-6 bg-card/95 backdrop-blur-sm shadow-sm transition-shadow duration-200">
          <span className="text-sm text-muted-foreground truncate">
            {session.user?.name}
            <span className="hidden sm:inline"> · {session.user?.role}</span>
          </span>
          <div className="flex items-center gap-2">
            <NotificationDropdown />
            <HeaderAvatar />
            <SignOutButton />
          </div>
        </header>
        <div className="flex-1 p-4 md:p-6 overflow-auto bg-dashboard-pattern">{children}</div>
      </main>
    </div>
  );
}
