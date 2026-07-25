import Anthropic from "@anthropic-ai/sdk";
import { env } from "../env";
import type { FirecrawlSearchResult } from "./firecrawl";

const anthropic = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });

export async function synthesizeFindings(
  topic: string,
  results: FirecrawlSearchResult[]
): Promise<string> {
  const sourcesBlock =
    results.length > 0
      ? results
          .map((r, i) => `${i + 1}. ${r.title}\n${r.url}\n${r.description}`)
          .join("\n\n")
      : "No search results were found for this topic today.";

  const message = await anthropic.messages.create({
    model: "claude-sonnet-4-5",
    max_tokens: 512,
    messages: [
      {
        role: "user",
        content: `Synthesize the following search results about "${topic}" into a intresting detailed digest (5-15 sentences) covering the most notable findings. Write plain prose, no headers or bullet points.\n\n${sourcesBlock}`,
      },
    ],
  });

  const textBlock = message.content.find((block) => block.type === "text");
  if (!textBlock || textBlock.type !== "text") {
    throw new Error("Anthropic response contained no text content");
  }

  return textBlock.text.trim();
}
