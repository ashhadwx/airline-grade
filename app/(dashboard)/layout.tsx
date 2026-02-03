import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import Link from "next/link";
import { DashboardNav } from "@/components/layout/dashboard-nav";
import { NotificationDropdown } from "@/components/layout/notification-dropdown";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { HeaderAvatar } from "@/components/layout/header-avatar";

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/auth/login");
  const greeting = getGreeting();

  return (
    <div className="h-screen flex overflow-hidden bg-muted/40">
      {/* Sidebar: fixed height, only nav scrolls inside */}
      <aside className="w-64 h-screen shrink-0 flex flex-col border-r border-border/80 bg-card shadow-sm overflow-hidden">
        <div className="shrink-0 p-4 border-b border-border/80">
          <Link
            href="/dashboard"
            className="flex items-center gap-3 rounded-xl p-2 -m-2 transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground text-base font-bold shadow-md ring-2 ring-primary/20">
              A
            </span>
            <div className="min-w-0">
              <span className="font-semibold text-foreground text-lg leading-tight block">
                Air Hostess
              </span>
              <span className="text-xs text-muted-foreground leading-tight block mt-0.5">
                Crew & roster
              </span>
            </div>
          </Link>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto p-3">
          <DashboardNav />
        </div>
      </aside>

      {/* Main: header fixed, only content area scrolls */}
      <main className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
        <header className="h-14 shrink-0 border-b border-border/80 flex items-center justify-between gap-4 px-4 md:px-6 bg-card/90 backdrop-blur-md shadow-sm">
          <p className="text-sm text-muted-foreground">
            {greeting}
          </p>

          <div className="flex items-center gap-1 shrink-0">
            <div className="h-6 w-px bg-border hidden sm:block" aria-hidden />
            <NotificationDropdown />
            <HeaderAvatar />
            <SignOutButton />
          </div>
        </header>

        <div className="flex-1 min-h-0 p-4 md:p-6 overflow-y-auto overflow-x-hidden bg-dashboard-pattern">
          {children}
        </div>
      </main>
    </div>
  );
}
