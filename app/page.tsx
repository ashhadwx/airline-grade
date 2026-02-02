import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import {
  Calendar,
  Users,
  Shield,
  BarChart3,
  Plane,
  Cloud,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";
import { PlatformMockup } from "@/components/landing/platform-mockup";

export default async function HomePage() {
  const session = await getServerSession(authOptions);

  return (
    <div className="min-h-screen flex flex-col bg-white text-foreground">
      {/* Sky gradient + subtle clouds */}
      <div className="fixed inset-0 -z-20 landing-sky" aria-hidden />
      <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none" aria-hidden>
        <div className="absolute top-[15%] left-[5%] w-64 h-32 opacity-[0.12] animate-landing-cloud-drift" style={{ animationDelay: "0s" }}>
          <Cloud className="w-full h-full text-[hsl(199,89%,48%)]" strokeWidth={1} />
        </div>
        <div className="absolute top-[25%] right-[10%] w-48 h-24 opacity-[0.08] animate-landing-cloud-drift-slow" style={{ animationDelay: "1.5s" }}>
          <Cloud className="w-full h-full text-[hsl(199,89%,48%)]" strokeWidth={1} />
        </div>
        <div className="absolute bottom-[20%] left-[15%] w-40 h-20 opacity-[0.06] animate-float" style={{ animationDelay: "0.8s" }}>
          <Cloud className="w-full h-full text-[hsl(199,89%,48%)]" strokeWidth={1} />
        </div>
        <svg
          className="absolute bottom-[12%] right-[8%] w-72 h-32 opacity-[0.07]"
          viewBox="0 0 280 80"
          fill="none"
          stroke="hsl(199, 89%, 48%)"
          strokeWidth="1.5"
          strokeLinecap="round"
        >
          <path d="M0 40 Q70 20 140 40 T280 40" className="animate-landing-path-draw" />
          <path d="M0 55 Q80 35 160 55 T280 55" strokeDasharray="6 4" className="opacity-0 animate-fade-in animate-fill-forwards" style={{ animationDelay: "2.2s", animationDuration: "0.6s" }} />
        </svg>
        <div className="absolute top-[50%] left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 opacity-[0.04] animate-landing-plane-float">
          <Plane className="w-full h-full text-[hsl(199,89%,48%)]" strokeWidth={0.8} />
        </div>
      </div>

      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-white/20 bg-white/80 backdrop-blur-md shadow-sm opacity-0 animate-fade-in-down animate-fill-forwards" style={{ animationDelay: "50ms", animationDuration: "0.5s" }}>
        <div className="container mx-auto flex h-16 md:h-18 items-center justify-between px-4 md:px-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 font-semibold text-xl text-foreground transition-all duration-300 hover:opacity-90 hover:scale-[1.02]"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[hsl(199,89%,48%)] text-white shadow-md transition-transform duration-300 hover:rotate-12 hover:scale-110">
              <Plane className="h-5 w-5" strokeWidth={2.5} />
            </span>
            <span className="tracking-tight">Air Hostess</span>
          </Link>
          <nav className="flex items-center gap-2 md:gap-4">
            {session ? (
              <>
                <Button asChild variant="ghost" size="sm" className="text-foreground/80 hover:text-foreground transition-all duration-200 hover:scale-105 active:scale-95">
                  <Link href="/dashboard">Dashboard</Link>
                </Button>
                <Button asChild size="sm" className="bg-[hsl(199,89%,48%)] hover:bg-[hsl(199,89%,42%)] text-white shadow-md transition-all duration-200 hover:scale-105 active:scale-95 hover:shadow-lg">
                  <Link href="/roster">View Roster</Link>
                </Button>
              </>
            ) : (
              <>
                <Button asChild variant="ghost" size="sm" className="text-foreground/80 hover:text-foreground transition-all duration-200 hover:scale-105 active:scale-95">
                  <Link href="/auth/login">Sign in</Link>
                </Button>
                <Button asChild size="sm" className="bg-[hsl(199,89%,48%)] hover:bg-[hsl(199,89%,42%)] text-white shadow-md transition-all duration-200 hover:scale-105 active:scale-95 hover:shadow-lg">
                  <Link href="/auth/register">Get started</Link>
                </Button>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="relative px-4 py-16 md:py-24 lg:py-28">
          <div className="container mx-auto max-w-5xl text-center">
            <div
              className="inline-flex items-center gap-2 rounded-full border border-[hsl(199,89%,48%)/20] bg-[hsl(199,89%,48%)/08] px-4 py-1.5 text-sm text-[hsl(199,89%,38%)] mb-8 opacity-0 animate-fade-in-up animate-fill-forwards animate-landing-badge-pulse"
              style={{ animationDelay: "80ms" }}
            >
              <Plane className="h-4 w-4 animate-float" style={{ animationDuration: "2.5s" }} />
              <span>Crew scheduling for modern airlines</span>
            </div>
            <h1
              className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl md:text-6xl lg:text-7xl max-w-4xl mx-auto leading-[1.1] opacity-0 animate-fade-in-up animate-fill-forwards"
              style={{ animationDelay: "160ms" }}
            >
              One platform for your crew.
              <br />
              <span className="text-[hsl(199,89%,38%)] animate-landing-headline-glow">One view of the sky.</span>
            </h1>
            <p
              className="mt-6 text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed opacity-0 animate-landing-tagline-fade animate-fill-forwards"
              style={{ animationDelay: "280ms" }}
            >
              Rosters, leave requests, swap requests, and reports—all in one place. Built for airline operations teams and crew.
            </p>
            {session ? (
              <div
                className="mt-10 flex flex-wrap gap-4 justify-center opacity-0 animate-fade-in-up animate-fill-forwards"
                style={{ animationDelay: "320ms" }}
              >
                <Button
                  asChild
                  size="lg"
                  className="landing-btn-shine bg-[hsl(199,89%,48%)] hover:bg-[hsl(199,89%,42%)] text-white shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-[1.03] active:scale-[0.98] h-12 px-8 text-base"
                >
                  <Link href="/dashboard" className="gap-2 group">
                    Go to Dashboard
                    <ArrowRight className="h-5 w-5 transition-transform duration-300 group-hover:translate-x-1" />
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="border-2 h-12 px-8 text-base hover:bg-muted/50 transition-all duration-300 hover:scale-[1.02] active:scale-[0.98]"
                >
                  <Link href="/roster">View Roster</Link>
                </Button>
              </div>
            ) : (
              <div
                className="mt-10 flex flex-wrap gap-4 justify-center opacity-0 animate-fade-in-up animate-fill-forwards"
                style={{ animationDelay: "320ms" }}
              >
                <Button
                  asChild
                  size="lg"
                  className="landing-btn-shine bg-[hsl(199,89%,48%)] hover:bg-[hsl(199,89%,42%)] text-white shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-[1.03] active:scale-[0.98] h-12 px-8 text-base"
                >
                  <Link href="/auth/register" className="gap-2 group">
                    Get started free
                    <ArrowRight className="h-5 w-5 transition-transform duration-300 group-hover:translate-x-1" />
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="border-2 h-12 px-8 text-base hover:bg-muted/50 transition-all duration-300 hover:scale-[1.02] active:scale-[0.98]"
                >
                  <Link href="/auth/login">Sign in</Link>
                </Button>
              </div>
            )}
          </div>
        </section>

        {/* Image strip - airline / crew */}
        <section className="border-y border-border/50 bg-muted/20 py-8 md:py-10 overflow-hidden">
          <div className="container mx-auto px-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
              {[
                { src: "https://images.unsplash.com/photo-1436491865332-7a61a109cc05?w=400&q=80", alt: "Airplane wing in flight" },
                { src: "https://images.unsplash.com/photo-1540962351504-03099e0a754b?w=400&q=80", alt: "Crew at airport" },
                { src: "https://images.unsplash.com/photo-1506929562872-bb421503ef21?w=400&q=80", alt: "Beach and travel" },
                { src: "https://images.unsplash.com/photo-1569154941061-e231b4725ef1?w=400&q=80", alt: "Airplane window view" },
              ].map(({ src, alt }, i) => (
                <div
                  key={alt}
                  className="relative aspect-video rounded-xl overflow-hidden border border-border/60 shadow-md opacity-0 animate-landing-image-reveal animate-fill-forwards group"
                  style={{ animationDelay: `${550 + i * 80}ms`, animationDuration: "0.7s" }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={src}
                    alt={alt}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Trust strip */}
        <section className="border-y border-border/50 bg-muted/30 py-6 md:py-8 overflow-hidden">
          <div className="container mx-auto px-4 flex flex-wrap items-center justify-center gap-8 md:gap-12 text-sm text-muted-foreground">
            {[
              "Simplify rostering",
              "Reduce admin",
              "Stay compliant",
              "One source of truth",
            ].map((label, i) => (
              <span
                key={label}
                className="flex items-center gap-2 font-medium text-foreground/90 opacity-0 animate-fade-in-up animate-fill-forwards transition-transform duration-300 hover:scale-105"
                style={{ animationDelay: `${500 + i * 100}ms`, animationDuration: "0.5s" }}
              >
                <CheckCircle2 className="h-5 w-5 text-[hsl(199,89%,48%)] shrink-0 animate-scale-in" style={{ animationDelay: `${520 + i * 100}ms`, animationDuration: "0.4s" }} />
                {label}
              </span>
            ))}
          </div>
        </section>

        {/* Platform preview / See it in action */}
        <section className="px-4 py-16 md:py-20 overflow-hidden">
          <div className="container mx-auto max-w-4xl">
            <h2
              className="text-center text-2xl font-bold text-foreground md:text-3xl mb-2 opacity-0 animate-fade-in-up animate-fill-forwards"
              style={{ animationDelay: "100ms", animationDuration: "0.6s" }}
            >
              See it in action
            </h2>
            <p
              className="text-center text-muted-foreground max-w-lg mx-auto mb-10 opacity-0 animate-fade-in-up animate-fill-forwards"
              style={{ animationDelay: "200ms", animationDuration: "0.6s" }}
            >
              Your roster, leave requests, and crew—all in one place.
            </p>
            <div
              className="relative landing-mockup-shine opacity-0 animate-landing-image-reveal animate-fill-forwards max-w-2xl mx-auto"
              style={{ animationDelay: "350ms", animationDuration: "0.9s" }}
            >
              <PlatformMockup />
            </div>
          </div>
        </section>

        {/* Features */}
        <section className="relative px-4 py-16 md:py-24 overflow-hidden">
          {/* Decorative blob */}
          <div
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[400px] rounded-full bg-[hsl(199,89%,48%)]/08 blur-3xl pointer-events-none animate-landing-blob-pulse"
            aria-hidden
          />
          <div className="container relative mx-auto max-w-5xl opacity-0 animate-landing-section-reveal animate-fill-forwards" style={{ animationDelay: "100ms" }}>
            <h2
              className="text-center text-2xl font-bold text-foreground md:text-3xl mb-4 opacity-0 animate-fade-in-up animate-fill-forwards"
              style={{ animationDelay: "250ms", animationDuration: "0.6s" }}
            >
              Everything your crew team needs
            </h2>
            <span className="landing-section-underline opacity-0 animate-landing-underline-draw animate-fill-forwards block" style={{ animationDelay: "450ms" }} />
            <p
              className="text-center text-muted-foreground max-w-xl mx-auto mb-12 mt-6 opacity-0 animate-fade-in-up animate-fill-forwards"
              style={{ animationDelay: "380ms", animationDuration: "0.6s" }}
            >
              From roster view to leave approvals and hours reports—all in one secure platform.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[
                {
                  icon: Calendar,
                  title: "Roster view",
                  desc: "Week and month views. See who’s flying, who’s off, and who’s on standby.",
                  color: "bg-[hsl(199,89%,48%)]/10 text-[hsl(199,89%,38%)]",
                },
                {
                  icon: Users,
                  title: "Crew management",
                  desc: "Import crew, assign roles, and manage bases. One place for your entire team.",
                  color: "bg-[hsl(199,89%,48%)]/10 text-[hsl(199,89%,38%)]",
                },
                {
                  icon: Shield,
                  title: "Leave & swaps",
                  desc: "Request and approve leave and swap requests with full audit trail.",
                  color: "bg-[hsl(199,89%,48%)]/10 text-[hsl(199,89%,38%)]",
                },
                {
                  icon: BarChart3,
                  title: "Reports",
                  desc: "Hours summary, duty counts, and roster export. Stay within limits.",
                  color: "bg-[hsl(199,89%,48%)]/10 text-[hsl(199,89%,38%)]",
                },
              ].map(({ icon: Icon, title, desc, color }, i) => (
                <div
                  key={title}
                  className="group rounded-2xl border border-border/80 bg-card p-6 shadow-sm hover:shadow-xl hover:border-[hsl(199,89%,48%)]/25 transition-all duration-300 hover:-translate-y-2 opacity-0 animate-fade-in-up animate-fill-forwards"
                  style={{ animationDelay: `${450 + i * 100}ms`, animationDuration: "0.55s" }}
                >
                  <div
                    className={`inline-flex h-12 w-12 items-center justify-center rounded-xl ${color} mb-4 transition-all duration-300 group-hover:scale-110 group-hover:rotate-3`}
                  >
                    <Icon className="h-6 w-6 transition-transform duration-300 group-hover:scale-110" strokeWidth={2} />
                  </div>
                  <h3 className="font-semibold text-foreground mb-2 transition-colors duration-200 group-hover:text-[hsl(199,89%,38%)]">{title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA strip */}
        <section className="px-4 py-16 md:py-20">
          <div className="container mx-auto max-w-3xl text-center">
            <div
              className="rounded-3xl border border-[hsl(199,89%,48%)]/20 bg-gradient-to-br from-[hsl(199,89%,48%)/08] to-[hsl(199,89%,48%)/04] p-8 md:p-12 opacity-0 animate-landing-scale-in shadow-lg hover:shadow-xl transition-shadow duration-500"
              style={{ animationDelay: "300ms" }}
            >
              <h2 className="text-2xl font-bold text-foreground md:text-3xl">
                Ready to simplify crew scheduling?
              </h2>
              <p className="mt-3 text-muted-foreground">
                Join your team on Air Hostess and keep everyone on the same page.
              </p>
              {!session && (
                <div className="mt-6 flex flex-wrap gap-4 justify-center">
                  <Button
                    asChild
                    size="lg"
                    className="landing-btn-shine bg-[hsl(199,89%,48%)] hover:bg-[hsl(199,89%,42%)] text-white shadow-md transition-all duration-300 hover:scale-105 active:scale-[0.98]"
                  >
                    <Link href="/auth/register">Create account</Link>
                  </Button>
                  <Button
                    asChild
                    variant="outline"
                    size="lg"
                    className="transition-all duration-300 hover:scale-105 active:scale-[0.98]"
                  >
                    <Link href="/auth/login">Sign in</Link>
                  </Button>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="border-t border-border/50 bg-muted/20 py-8 md:py-10 opacity-0 animate-fade-in animate-fill-forwards" style={{ animationDelay: "400ms", animationDuration: "0.6s" }}>
          <div className="container mx-auto px-4 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2 font-semibold text-foreground transition-transform duration-300 hover:scale-105">
              <Plane className="h-5 w-5 text-[hsl(199,89%,48%)] transition-transform duration-300 hover:rotate-12" />
              Air Hostess
            </div>
            <nav className="flex items-center gap-6 text-sm text-muted-foreground">
              {[
                { href: "/auth/login", label: "Sign in" },
                { href: "/auth/register", label: "Register" },
                ...(session ? [{ href: "/dashboard", label: "Dashboard" }] : []),
              ].map(({ href, label }, i) => (
                <Link
                  key={href}
                  href={href}
                  className="hover:text-foreground transition-all duration-200 hover:translate-x-0.5 opacity-0 animate-landing-nav-link animate-fill-forwards hover:underline underline-offset-2"
                  style={{ animationDelay: `${450 + i * 80}ms`, animationDuration: "0.4s" }}
                >
                  {label}
                </Link>
              ))}
            </nav>
          </div>
          <p className="container mx-auto px-4 mt-4 text-center text-xs text-muted-foreground opacity-0 animate-fade-in animate-fill-forwards" style={{ animationDelay: "700ms", animationDuration: "0.5s" }}>
            Crew scheduling and leave management for airlines.
          </p>
        </footer>
      </main>
    </div>
  );
}
