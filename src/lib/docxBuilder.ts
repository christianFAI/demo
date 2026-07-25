import { Document, HeadingLevel, Packer, Paragraph } from "docx";
import type { ReportContent } from "./reportContent";

export async function buildReportDocx(content: ReportContent): Promise<Buffer> {
  const children: Paragraph[] = [
    new Paragraph({
      text: content.title,
      heading: HeadingLevel.TITLE,
      spacing: { after: 300 },
    }),
  ];

  for (const section of content.sections) {
    children.push(
      new Paragraph({
        text: section.heading,
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 300, after: 150 },
      }),
      // Split on blank lines so the AI's paragraph breaks actually render as
      // separate paragraphs instead of collapsing into one run-on block.
      ...section.body
        .split(/\n\s*\n/)
        .map((p) => p.trim())
        .filter(Boolean)
        .map(
          (paragraphText) =>
            new Paragraph({
              text: paragraphText,
              spacing: { after: 200 },
            })
        )
    );
  }

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: { font: "Calibri", size: 22 },
        },
      },
    },
    sections: [{ children }],
  });

  return Packer.toBuffer(doc);
}
