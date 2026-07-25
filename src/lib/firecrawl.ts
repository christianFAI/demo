import { env } from "../env";

export interface FirecrawlSearchResult {
  title: string;
  url: string;
  description: string;
}

export async function searchTopic(topic: string): Promise<FirecrawlSearchResult[]> {
  const response = await fetch("https://api.firecrawl.dev/v1/search", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${env.FIRECRAWL_API_KEY}`,
    },
    body: JSON.stringify({
      query: topic,
      limit: 5,
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Firecrawl search failed with status ${response.status}: ${body}`);
  }

  const data = (await response.json()) as {
    data?: { title?: string; url?: string; description?: string }[];
  };

  return (data.data ?? []).map((result) => ({
    title: result.title ?? "",
    url: result.url ?? "",
    description: result.description ?? "",
  }));
}
