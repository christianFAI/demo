import { logger, schedules } from "@trigger.dev/sdk";
import { searchTopic } from "../lib/firecrawl";
import { synthesizeFindings } from "../lib/anthropic";
import { appendRow } from "../lib/googleSheets";

// Edit this to change what the daily digest covers.
const TOPIC = "benefits of intergrating ai within buisnesses";

export const dailyTopicDigest = schedules.task({
  id: "daily-topic-digest",
  // Runs at 8am UTC every day. To match a specific local "morning", either
  // adjust this cron expression or attach an IMPERATIVE schedule with a
  // timezone via the Trigger.dev dashboard instead of this declarative one.
  cron: "0 8 * * *",
  run: async () => {
    logger.info("Starting daily topic digest", { topic: TOPIC });

    let results;
    try {
      logger.info("Searching Firecrawl", { topic: TOPIC });
      results = await searchTopic(TOPIC);
      logger.info("Firecrawl search complete", { topic: TOPIC, resultCount: results.length });

      if (results.length === 0) {
        logger.warn("No search results found for topic", { topic: TOPIC });
      }
    } catch (error) {
      logger.error("Firecrawl search failed", { topic: TOPIC, error });
      throw error;
    }

    let summary: string;
    try {
      logger.info("Synthesizing findings with Claude", { topic: TOPIC });
      summary = await synthesizeFindings(TOPIC, results);
      logger.info("Synthesis complete", { topic: TOPIC, summaryLength: summary.length });
    } catch (error) {
      logger.error("Anthropic synthesis failed", { topic: TOPIC, error });
      throw error;
    }

    try {
      const timestamp = new Date().toISOString();
      logger.info("Writing row to Google Sheets", { topic: TOPIC, timestamp });
      await appendRow([timestamp, TOPIC, summary]);
      logger.info("Google Sheets write complete", { topic: TOPIC, timestamp });
    } catch (error) {
      logger.error("Google Sheets write failed", { topic: TOPIC, error });
      throw error;
    }

    logger.info("Daily topic digest finished successfully", { topic: TOPIC });

    return { topic: TOPIC, summary };
  },
  onFailure: async ({ error, ctx }) => {
    logger.error("Daily topic digest run failed after all retries", {
      topic: TOPIC,
      runId: ctx.run.id,
      error,
    });
  },
});
