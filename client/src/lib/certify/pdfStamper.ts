import type { PDFPage, PDFFont } from "pdf-lib";
import type { QrPlacementConfig } from "@shared/schema";

export interface StampableRecord {
  pageNumber: number;
  studentName: string;
  publicStudentId: string;
  certificateId: string;
  verificationUrl: string;
  placement: QrPlacementConfig;
}

export async function generateQrDataUrl(verificationUrl: string, widthPx = 512): Promise<string> {
  const QRCode = (await import("qrcode")).default;
  return QRCode.toDataURL(verificationUrl, {
    width: widthPx,
    margin: 2,
    errorCorrectionLevel: "M",
    color: {
      dark: "#000000",
      light: "#FFFFFF",
    },
  });
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(",")[1];
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function stampOnPage(
  page: PDFPage,
  qrImage: any,
  font: PDFFont,
  record: StampableRecord,
  rgbFn: (r: number, g: number, b: number) => any
) {
  const { placement, publicStudentId } = record;
  const { width: pageWidth, height: pageHeight } = page.getSize();
  const rotation = page.getRotation().angle;

  // Determine effective visual width/height accounting for 90/270 degree page rotation
  const isSwapped = rotation === 90 || rotation === 270;
  const visualWidth = isSwapped ? pageHeight : pageWidth;
  const visualHeight = isSwapped ? pageWidth : pageHeight;

  const qrSize = Math.max(20, Math.min(placement.size, Math.min(visualWidth, visualHeight) * 0.5));
  const qrX = Math.max(0, Math.min(placement.x, visualWidth - qrSize));
  const qrY = Math.max(20, Math.min(placement.y, visualHeight - qrSize));

  // White backing behind QR + quiet zone so it scans reliably on any background
  page.drawRectangle({
    x: qrX,
    y: qrY,
    width: qrSize,
    height: qrSize,
    color: rgbFn(1, 1, 1),
  });

  page.drawImage(qrImage, {
    x: qrX,
    y: qrY,
    width: qrSize,
    height: qrSize,
  });

  const fontSize = placement.fontSize || 8;
  const idText = publicStudentId;
  const textWidth = font.widthOfTextAtSize(idText, fontSize);

  let textX = qrX + (qrSize - textWidth) / 2;
  if (placement.align === "left") {
    textX = qrX;
  } else if (placement.align === "right") {
    textX = qrX + qrSize - textWidth;
  }

  const textY = Math.max(6, qrY - fontSize - 4);

  page.drawText(idText, {
    x: textX,
    y: textY,
    size: fontSize,
    font,
    color: rgbFn(0.05, 0.1, 0.22),
  });

  if (placement.showCaption) {
    const caption = (placement.captionText || "Scan to Verify").trim();
    if (caption) {
      const captionSize = Math.max(5.5, fontSize - 1.2);
      const capWidth = font.widthOfTextAtSize(caption, captionSize);
      let capX = qrX + (qrSize - capWidth) / 2;
      if (placement.align === "left") capX = qrX;
      else if (placement.align === "right") capX = qrX + qrSize - capWidth;

      const capY = Math.max(2, textY - captionSize - 2.5);
      page.drawText(caption, {
        x: capX,
        y: capY,
        size: captionSize,
        font,
        color: rgbFn(0.25, 0.32, 0.45),
      });
    }
  }
}

/**
 * Directly modifies the uploaded PDF using pdf-lib, stamping only the QR code
 * and Student ID onto the corresponding pages while preserving all original
 * dimensions, vectors, fonts, backgrounds, logos, signatures, and seals.
 */
export async function stampCompletePdf(
  originalPdfBytes: ArrayBuffer,
  records: StampableRecord[]
): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const pdfDoc = await PDFDocument.load(originalPdfBytes.slice(0));
  const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const pages = pdfDoc.getPages();

  for (const record of records) {
    const pageIndex = record.pageNumber - 1;
    if (pageIndex < 0 || pageIndex >= pages.length) continue;

    const qrDataUrl = await generateQrDataUrl(record.verificationUrl, 512);
    const qrImage = await pdfDoc.embedPng(dataUrlToUint8Array(qrDataUrl));
    stampOnPage(pages[pageIndex], qrImage, font, record, rgb);
  }

  return pdfDoc.save();
}

/**
 * Extracts a single page from the original PDF (preserving exact vector/font content)
 * and stamps only that student's QR code and Student ID onto it.
 */
export async function createSingleStampedPdf(
  originalPdfBytes: ArrayBuffer,
  record: StampableRecord
): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const srcDoc = await PDFDocument.load(originalPdfBytes.slice(0));
  const outDoc = await PDFDocument.create();
  const pageIndex = record.pageNumber - 1;
  const [copiedPage] = await outDoc.copyPages(srcDoc, [pageIndex]);
  outDoc.addPage(copiedPage);

  const font = await outDoc.embedFont(StandardFonts.HelveticaBold);
  const qrDataUrl = await generateQrDataUrl(record.verificationUrl, 512);
  const qrImage = await outDoc.embedPng(dataUrlToUint8Array(qrDataUrl));

  stampOnPage(outDoc.getPages()[0], qrImage, font, record, rgb);
  return outDoc.save();
}

export function makeSafeFilename(
  studentName: string,
  studentId: string,
  certificateId: string,
  ext: string
): string {
  const safeName = studentName
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "") || "Student";
  return `${safeName}_${studentId}_${certificateId}.${ext}`;
}

export async function buildZipOfIndividualPdfs(
  originalPdfBytes: ArrayBuffer,
  records: StampableRecord[],
  onProgress?: (done: number, total: number) => void
): Promise<Blob> {
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();

  for (let i = 0; i < records.length; i++) {
    const rec = records[i];
    const singleBytes = await createSingleStampedPdf(originalPdfBytes, rec);
    const filename = makeSafeFilename(
      rec.studentName,
      rec.publicStudentId,
      rec.certificateId,
      "pdf"
    );
    zip.file(filename, singleBytes);
    onProgress?.(i + 1, records.length);
  }

  return zip.generateAsync({ type: "blob" });
}

export function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
