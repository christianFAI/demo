import { logger, schemaTask } from "@trigger.dev/sdk";
import { z } from "zod";
import { generateReportContent, type ReportContent } from "../lib/reportContent";
import { buildReportDocx } from "../lib/docxBuilder";
import { uploadDocx } from "../lib/googleDrive";

const payloadSchema = z.object({
  companyName: z.string().min(1),
  industry: z.string().min(1),
  goal: z.string().min(1),
  challenge: z.string().min(1),
});

function sanitizeFilename(name: string): string {
  return name.replace(/[\\/:*?"<>|]/g, "").trim();
}

export const generateCompanyReport = schemaTask({
  id: "generate-company-report",
  schema: payloadSchema,
  run: async (payload) => {
    const { companyName, industry, goal, challenge } = payload;

    logger.info("Starting company report generation", { companyName, industry });

    let content: ReportContent;
    try {
      logger.info("Generating report content with Claude", { companyName });
      content = await generateReportContent({ companyName, industry, goal, challenge });
      logger.info("Report content generated", {
        companyName,
        title: content.title,
        sectionCount: content.sections.length,
      });
    } catch (error) {
      logger.error("Report content generation failed", { companyName, error });
      throw error;
    }

    let docxBuffer: Buffer;
    try {
      logger.info("Building .docx document", { companyName });
      docxBuffer = await buildReportDocx(content);
      logger.info("Document built", { companyName, sizeBytes: docxBuffer.byteLength });
    } catch (error) {
      logger.error("Document build failed", { companyName, error });
      throw error;
    }

    const filename = `${sanitizeFilename(companyName)} - Report - ${
      new Date().toISOString().split("T")[0]
    }.docx`;

    let uploaded;
    try {
      logger.info("Uploading document to Google Drive", { companyName, filename });
      uploaded = await uploadDocx(docxBuffer, filename);
      logger.info("Google Drive upload complete", {
        companyName,
        fileId: uploaded.id,
        webViewLink: uploaded.webViewLink,
      });
    } catch (error) {
      logger.error("Google Drive upload failed", { companyName, error });
      throw error;
    }

    logger.info("Company report generation finished successfully", { companyName });

    return { fileId: uploaded.id, webViewLink: uploaded.webViewLink, filename };
  },
  onFailure: async ({ error, ctx, payload }) => {
    logger.error("Company report generation failed after all retries", {
      companyName: payload.companyName,
      industry: payload.industry,
      runId: ctx.run.id,
      error,
    });
  },
});
