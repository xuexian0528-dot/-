import { jsPDF } from "jspdf";
import html2canvas from "html2canvas";
import html2pdf from "html2pdf.js";
import { Document, Packer, Paragraph, TextRun, ImageRun, HeadingLevel, AlignmentType } from "docx";
import { saveAs } from "file-saver";
import { ProcessedTranscript } from "../types";

export async function exportToPDF(elementId: string, filename: string = "transcript.pdf") {
  const element = document.getElementById(elementId);
  if (!element) {
    console.error("Export element not found:", elementId);
    return;
  }

  // Configuration for html2pdf
  const opt = {
    margin: [15, 15, 15, 15] as [number, number, number, number],
    filename: filename,
    image: { type: 'jpeg' as const, quality: 0.98 },
    html2canvas: { 
      scale: 2, 
      useCORS: true,
      letterRendering: true,
      logging: false
    },
    jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' as const },
    pagebreak: { mode: ['avoid-all', 'css', 'legacy'] }
  };

  try {
    // We use a clone to avoid messing with the UI during export
    // and to ensure the scrollable content is fully captured
    await html2pdf().set(opt).from(element).save();
    console.log("PDF export successful");
  } catch (error) {
    console.error("PDF export failed:", error);
  }
}

export async function exportToWord(data: ProcessedTranscript, filename: string = "transcript.docx") {
  const children: any[] = [
    new Paragraph({
      text: "会议纪要 (TranscriptFix AI 修正版)",
      heading: HeadingLevel.HEADING_1,
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 },
    }),
  ];

  for (let i = 0; i < data.correctedSegments.length; i++) {
    const seg = data.correctedSegments[i];
    
    // Speaker Name
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: seg.speaker,
            bold: true,
            size: 24,
          }),
        ],
        spacing: { before: 200, after: 100 },
      })
    );

    // Text Content
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: seg.text,
            size: 22,
          }),
        ],
        spacing: { after: 200 },
      })
    );

    // Images for this segment
    const segmentImages = data.images.filter(img => img.suggestedPosition === i);
    for (const img of segmentImages) {
      try {
        // Convert base64 to array buffer for docx
        const base64Data = img.url.split(",")[1];
        const binaryString = window.atob(base64Data);
        const len = binaryString.length;
        const bytes = new Uint8Array(len);
        for (let j = 0; j < len; j++) {
          bytes[j] = binaryString.charCodeAt(j);
        }

        children.push(
          new Paragraph({
            children: [
              new ImageRun({
                data: bytes,
                transformation: {
                  width: 500,
                  height: 300,
                },
                type: "png", // Added type to satisfy IImageOptions
              }),
            ],
            alignment: AlignmentType.CENTER,
            spacing: { before: 200, after: 200 },
          })
        );
        
        children.push(
          new Paragraph({
            children: [
              new TextRun({
                text: `[图: ${img.description}]`,
                italics: true,
                size: 18,
                color: "666666",
              }),
            ],
            alignment: AlignmentType.CENTER,
            spacing: { after: 200 },
          })
        );
      } catch (e) {
        console.error("Failed to add image to Word", e);
      }
    }
  }

  const doc = new Document({
    sections: [{
      properties: {},
      children: children,
    }],
  });

  const blob = await Packer.toBlob(doc);
  saveAs(blob, filename);
}
