import { requireAuth, apiError, apiSuccess } from "@/lib/api";

const GNEWS_BASE = "https://gnews.io/api/v4";

export interface AirlineNewsItem {
  title: string;
  description: string;
  url: string;
  image?: string;
  publishedAt: string;
  source: { name: string; url?: string };
}

export async function GET() {
  const { session, error } = await requireAuth();
  if (error) return error;
  if (!session) return apiError("Unauthorized", "UNAUTHORIZED", undefined, 401);

  const apiKey = process.env.GNEWS_API_KEY;
  if (!apiKey?.trim()) {
    return apiSuccess({
      articles: [],
      error: "news_unconfigured",
      message: "Add GNEWS_API_KEY to .env.local to show airline news.",
    });
  }

  try {
    const params = new URLSearchParams({
      q: "airline OR aviation OR flight crew OR cabin crew",
      lang: "en",
      max: "8",
      apikey: apiKey,
    });
    const res = await fetch(`${GNEWS_BASE}/search?${params.toString()}`, {
      next: { revalidate: 3600 },
    });

    if (!res.ok) {
      const text = await res.text();
      console.error("[news/airline] GNews error:", res.status, text);
      return apiSuccess({
        articles: [],
        error: "news_fetch_failed",
        message: "Could not load news. Try again later.",
      });
    }

    const data = (await res.json()) as {
      totalArticles?: number;
      articles?: Array<{
        title?: string;
        description?: string;
        url?: string;
        image?: string;
        publishedAt?: string;
        source?: { name?: string; url?: string };
      }>;
    };

    const articles: AirlineNewsItem[] = (data.articles ?? [])
      .filter((a) => a?.title && a?.url)
      .map((a) => ({
        title: a.title ?? "",
        description: a.description ?? "",
        url: a.url ?? "",
        image: a.image,
        publishedAt: a.publishedAt ?? "",
        source: { name: a.source?.name ?? "Unknown", url: a.source?.url },
      }));

    return apiSuccess({ articles });
  } catch (e) {
    console.error("[news/airline]", e);
    return apiSuccess({
      articles: [],
      error: "news_fetch_failed",
      message: "Could not load news. Try again later.",
    });
  }
}
