import Anthropic from "@anthropic-ai/sdk";
import { logger } from "@trigger.dev/sdk";
import { env } from "../env";

const anthropic = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });

export interface ReportPayload {
  companyName: string;
  industry: string;
  goal: string;
  challenge: string;
}

export interface ReportContent {
  title: string;
  sections: { heading: string; body: string }[];
}

export async function generateReportContent(payload: ReportPayload): Promise<ReportContent> {
  const message = await anthropic.messages.create({
    model: "claude-sonnet-4-5",
    max_tokens: 2048,
    messages: [
      {
        role: "user",
        content: `Write a short business strategy report for the following company. Respond with ONLY valid JSON (no markdown fences, no commentary) matching this shape:
{"title": string, "sections": [{"heading": string, "body": string}]}

Include sections for Executive Summary, Situation Analysis, and Recommendations.

Each section's "body" should be 2-4 short paragraphs of plain prose (no markdown, no bullet characters), separated by a blank line (\\n\\n) between paragraphs.

Company: ${payload.companyName}
Industry: ${payload.industry}
Goal: ${payload.goal}
Challenge: ${payload.challenge}`,
      },
    ],
  });

  const textBlock = message.content.find((block) => block.type === "text");
  if (!textBlock || textBlock.type !== "text") {
    throw new Error("Anthropic response contained no text content");
  }

  try {
    // Claude sometimes wraps JSON in markdown fences despite instructions
    // not to; strip them and grab the outermost {...} before parsing.
    const stripped = textBlock.text
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/```\s*$/, "");
    const jsonStart = stripped.indexOf("{");
    const jsonEnd = stripped.lastIndexOf("}");
    const jsonText =
      jsonStart !== -1 && jsonEnd !== -1 ? stripped.slice(jsonStart, jsonEnd + 1) : stripped;

    const parsed = JSON.parse(jsonText) as ReportContent;
    if (!parsed.title || !Array.isArray(parsed.sections) || parsed.sections.length === 0) {
      throw new Error("Parsed JSON missing expected fields");
    }
    return parsed;
  } catch (parseError) {
    // Fall back to a single-section report rather than failing the run
    // over an otherwise-usable response that didn't come back as strict JSON.
    logger.warn("Failed to parse structured report JSON, falling back to raw text", {
      companyName: payload.companyName,
      parseError,
      rawTextPreview: textBlock.text.slice(0, 300),
    });
    return {
      title: `${payload.companyName} - Report`,
      sections: [{ heading: "Report", body: textBlock.text.trim() }],
    };
  }
}
