"use client";

import { useQuery } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { Newspaper, ExternalLink, Plane } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

async function fetchAirlineNews() {
  const res = await fetch("/api/news/airline");
  if (!res.ok) throw new Error("Failed to fetch news");
  const data = await res.json();
  return data as {
    articles: Array<{
      title: string;
      description: string;
      url: string;
      image?: string;
      publishedAt: string;
      source: { name: string; url?: string };
    }>;
    error?: string;
    message?: string;
  };
}

export function DashboardAirlineNews() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["airline-news"],
    queryFn: fetchAirlineNews,
    staleTime: 1000 * 60 * 60,
  });

  const articles = data?.articles ?? [];
  const notConfigured = data?.error === "news_unconfigured";
  const fetchFailed = data?.error === "news_fetch_failed" || error;

  if (isLoading) {
    return (
      <div className="rounded-xl border bg-card p-5">
        <h2 className="text-lg font-semibold tracking-tight flex items-center gap-2">
          <Newspaper className="h-5 w-5 text-primary" />
          Airline & aviation news
        </h2>
        <p className="text-sm text-muted-foreground mt-0.5">Latest industry headlines</p>
        <div className="mt-4 space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-20 w-full rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  if (notConfigured) {
    return (
      <div className="rounded-xl border bg-card p-5">
        <h2 className="text-lg font-semibold tracking-tight flex items-center gap-2">
          <Newspaper className="h-5 w-5 text-primary" />
          Airline & aviation news
        </h2>
        <p className="text-sm text-muted-foreground mt-0.5">Latest industry headlines</p>
        <div className="mt-4 rounded-lg border border-dashed bg-muted/30 p-6 text-center">
          <Plane className="mx-auto h-10 w-10 text-muted-foreground/60" />
          <p className="text-sm font-medium text-muted-foreground mt-2">News not configured</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Add GNEWS_API_KEY in .env.local to show airline news
          </p>
        </div>
      </div>
    );
  }

  if (fetchFailed || articles.length === 0) {
    return (
      <div className="rounded-xl border bg-card p-5">
        <h2 className="text-lg font-semibold tracking-tight flex items-center gap-2">
          <Newspaper className="h-5 w-5 text-primary" />
          Airline & aviation news
        </h2>
        <p className="text-sm text-muted-foreground mt-0.5">Latest industry headlines</p>
        <div className="mt-4 rounded-lg border border-dashed bg-muted/30 p-6 text-center">
          <Newspaper className="mx-auto h-10 w-10 text-muted-foreground/60" />
          <p className="text-sm font-medium text-muted-foreground mt-2">
            {fetchFailed ? "Could not load news" : "No articles found"}
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">Try again later</p>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border bg-card p-5">
      <h2 className="text-lg font-semibold tracking-tight flex items-center gap-2">
        <Newspaper className="h-5 w-5 text-primary" />
        Airline & aviation news
      </h2>
      <p className="text-sm text-muted-foreground mt-0.5">Latest industry headlines</p>
      <ul className="mt-4 space-y-3">
        {articles.map((article, i) => (
          <li key={`${article.url}-${i}`}>
            <a
              href={article.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex gap-3 rounded-lg border p-3 transition-all duration-200 hover:bg-muted/50 hover:border-primary/30 hover:shadow-sm hover:-translate-y-0.5"
            >
              {article.image && (
                <img
                  src={article.image}
                  alt=""
                  className="h-14 w-20 shrink-0 rounded-md object-cover"
                />
              )}
              <div className="min-w-0 flex-1">
                <p className="font-medium text-foreground line-clamp-2">{article.title}</p>
                {article.description && (
                  <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                    {article.description}
                  </p>
                )}
                <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                  <span>{article.source.name}</span>
                  <span>·</span>
                  <span>
                    {article.publishedAt
                      ? formatDistanceToNow(new Date(article.publishedAt), { addSuffix: true })
                      : ""}
                  </span>
                </p>
              </div>
              <ExternalLink className="h-4 w-4 shrink-0 text-muted-foreground mt-1" />
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
