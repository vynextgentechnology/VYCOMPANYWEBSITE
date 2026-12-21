import type { QrPlacementConfig } from "@shared/schema";

export interface ExtractedCertificateRow {
  pageNumber: number;
  pageWidth: number;
  pageHeight: number;
  rotation: number;
  fullName: string;
  courseName: string;
  programType: string;
  startDate: string;
  completionDate: string;
  durationDays: number;
  durationLabel: string;
  issueDate: string; // Blank unless explicitly present in PDF
  issuedBy: string;
  rawText: string;
  needsOcr: boolean;
  extractionConfidence: "high" | "medium" | "low";
  publicStudentId?: string;
  certificateId?: string;
  verificationToken?: string;
  verificationUrl?: string;
  status: "Pending Review" | "Issued" | "Needs Review";
  placement?: QrPlacementConfig;
}

export async function computePdfFingerprint(bytes: ArrayBuffer): Promise<string> {
  const hashBuffer = await crypto.subtle.digest("SHA-256", bytes);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

const MONTH_NAMES_PATTERN =
  "(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)";

const DATE_VALUE_PATTERN =
  `(?:\\d{1,2}[\\/\\-]\\d{1,2}[\\/\\-]\\d{4}|\\d{4}[\\/\\-]\\d{1,2}[\\/\\-]\\d{1,2}|\\d{1,2}(?:st|nd|rd|th)?\\s+${MONTH_NAMES_PATTERN}\\s*,?\\s*\\d{4}|${MONTH_NAMES_PATTERN}\\s+\\d{1,2}(?:st|nd|rd|th)?\\s*,?\\s*\\d{4})`;

const MONTH_MAP: Record<string, number> = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11,
};

/**
 * Parses DD/MM/YYYY, DD-MM-YYYY, YYYY-MM-DD, or "27 November 2026" into a UTC Date.
 */
export function parseFlexibleDateUtc(dateStr: string): Date | null {
  const clean = dateStr.trim().replace(/(\d)(st|nd|rd|th)\b/gi, "$1");
  if (!clean) return null;

  // DD/MM/YYYY or DD-MM-YYYY
  let m = clean.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (m) {
    const day = parseInt(m[1], 10);
    const month = parseInt(m[2], 10);
    const year = parseInt(m[3], 10);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return new Date(Date.UTC(year, month - 1, day));
    }
  }

  // YYYY-MM-DD
  m = clean.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
  if (m) {
    const year = parseInt(m[1], 10);
    const month = parseInt(m[2], 10);
    const day = parseInt(m[3], 10);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return new Date(Date.UTC(year, month - 1, day));
    }
  }

  // "27 November 2026" or "27 Nov, 2026"
  m = clean.match(/^(\d{1,2})\s+([A-Za-z]+)\s*,?\s*(\d{4})$/);
  if (m) {
    const day = parseInt(m[1], 10);
    const month = MONTH_MAP[m[2].toLowerCase()];
    const year = parseInt(m[3], 10);
    if (month !== undefined && day >= 1 && day <= 31) {
      return new Date(Date.UTC(year, month, day));
    }
  }

  // "November 27, 2026"
  m = clean.match(/^([A-Za-z]+)\s+(\d{1,2})\s*,?\s*(\d{4})$/);
  if (m) {
    const month = MONTH_MAP[m[1].toLowerCase()];
    const day = parseInt(m[2], 10);
    const year = parseInt(m[3], 10);
    if (month !== undefined && day >= 1 && day <= 31) {
      return new Date(Date.UTC(year, month, day));
    }
  }

  const parsed = Date.parse(clean);
  if (!Number.isNaN(parsed)) {
    const d = new Date(parsed);
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  }

  return null;
}

/**
 * Inclusive-date duration calculation:
 * e.g. 01/06/2026 to 30/06/2026 => 30 days.
 */
export function calculateInclusiveDuration(
  startDateStr: string,
  completionDateStr: string
): { days: number; label: string } {
  const start = parseFlexibleDateUtc(startDateStr);
  const end = parseFlexibleDateUtc(completionDateStr);
  if (!start || !end) {
    return { days: 0, label: "" };
  }
  const diffMs = end.getTime() - start.getTime();
  if (diffMs < 0) {
    return { days: 0, label: "" };
  }
  const days = Math.round(diffMs / (1000 * 60 * 60 * 24)) + 1;
  return {
    days,
    label: days === 1 ? "1 day" : `${days} days`,
  };
}

function cleanLine(s: string): string {
  return s
    .replace(/\uFB01/g, "fi")
    .replace(/\uFB02/g, "fl")
    .replace(/\u00A0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isLikelyHeaderOrFooter(line: string): boolean {
  const lower = line.toLowerCase().trim();
  return (
    lower === "certificate" ||
    lower === "of internship" ||
    lower.includes("vy nextgen") ||
    lower.includes("certificate of") ||
    lower.includes("internship certificate") ||
    lower.includes("msme") ||
    lower.includes("udyam") ||
    lower.includes("founder") ||
    lower.includes("ceo") ||
    lower.includes("www.") ||
    lower.includes("http") ||
    lower.includes("@") ||
    lower.includes("karur") ||
    lower.includes("tamil nadu") ||
    lower.includes("this is to certify") ||
    lower.includes("certify that") ||
    lower.includes("has successfully") ||
    lower.includes("successfully completed") ||
    lower.includes("proudly presented") ||
    lower.includes("presented to") ||
    lower.includes("awarded to") ||
    lower.includes("bearing register") ||
    lower.includes("register no") ||
    lower.includes("certificate id") ||
    lower.includes("date of issue") ||
    lower.includes("scan to verify") ||
    lower.includes("we appreciate") ||
    lower.includes("future endeavors")
  );
}

function sanitizeNameCandidate(candidate: string): string {
  let cleaned = candidate
    .replace(/^[^A-Za-z]+|[^A-Za-z.\s']+$/g, "")
    .replace(/\s+/g, " ")
    .trim();

  // Collapse exact duplicated phrases (e.g. from faux-bold PDF layers: "VAISNAVA S VAISNAVA S")
  const words = cleaned.split(" ");
  if (words.length >= 2 && words.length % 2 === 0) {
    const half = words.length / 2;
    const firstHalf = words.slice(0, half).join(" ");
    const secondHalf = words.slice(half).join(" ");
    if (firstHalf.toLowerCase() === secondHalf.toLowerCase()) {
      cleaned = firstHalf;
    }
  }

  return cleaned;
}

function isValidNameCandidate(candidate: string): boolean {
  const cleaned = sanitizeNameCandidate(candidate);
  if (!cleaned || cleaned.length < 2 || cleaned.length > 70) return false;
  if (isLikelyHeaderOrFooter(cleaned)) return false;
  return /^[A-Za-z][A-Za-z.\s']{1,70}$/.test(cleaned);
}

/**
 * Extracts student name, course, program type, dates, and issuer from a page's text.
 * Never invents missing information (e.g. leaves issueDate blank if absent).
 */
export function parseCertificateText(rawText: string): {
  fullName: string;
  courseName: string;
  programType: string;
  startDate: string;
  completionDate: string;
  issueDate: string;
  issuedBy: string;
  confidence: "high" | "medium" | "low";
} {
  const lines = rawText
    .split(/\r?\n/)
    .map(cleanLine)
    .filter(Boolean);
  const joined = lines.join("\n");
  const singleSpace = lines.join(" ");

  // 1. Issued By
  let issuedBy = "";
  if (/VY\s+NEXTGEN\s+TECHNOLOG(?:Y|IES)/i.test(singleSpace)) {
    issuedBy = singleSpace.match(/VY\s+NEXTGEN\s+TECHNOLOG(?:Y|IES)/i)![0].toUpperCase();
  }

  // 2. Program Type
  let programType = "";
  if (/internship\s+training/i.test(singleSpace)) {
    programType = "Internship Training";
  } else if (/internship/i.test(singleSpace)) {
    programType = "Internship Training";
  } else if (/workshop/i.test(singleSpace)) {
    programType = "Workshop";
  } else if (/bootcamp/i.test(singleSpace)) {
    programType = "Bootcamp";
  }

  // 3. Student Name
  let fullName = "";
  const explicitNameMatch = joined.match(
    /(?:Student\s*Name|Candidate\s*Name|Name)\s*[:\-]\s*([A-Za-z][A-Za-z.\s]{1,80})/i
  );
  if (explicitNameMatch && isValidNameCandidate(explicitNameMatch[1])) {
    fullName = sanitizeNameCandidate(explicitNameMatch[1]);
  } else {
    // Look for the line right after "certify that" / "presented to" / "awarded to"
    for (let i = 0; i < lines.length; i++) {
      if (/(?:certify\s+that|presented\s+to|awarded\s+to)/i.test(lines[i])) {
        // Check remainder of same line first
        const sameLineAfter = lines[i]
          .replace(/.*?(?:certify\s+that|presented\s+to|awarded\s+to)\s*[:\-]?\s*/i, "")
          .replace(/\s+(?:bearing\s+register|has\s+successfully).*$/i, "")
          .trim();
        if (isValidNameCandidate(sameLineAfter)) {
          fullName = sanitizeNameCandidate(sameLineAfter);
          break;
        }
        // Otherwise look at the next non-empty line(s)
        for (let j = i + 1; j < Math.min(i + 5, lines.length); j++) {
          const candidate = lines[j];
          if (/(?:bearing\s+register|has\s+successfully)/i.test(candidate)) {
            break;
          }
          if (isValidNameCandidate(candidate)) {
            fullName = sanitizeNameCandidate(candidate);
            break;
          }
        }
        if (fullName) break;
      }
    }

    // Fallback: text/line immediately preceding "(He/She) has successfully completed" or "Bearing Register No."
    if (!fullName) {
      for (let i = 0; i < lines.length; i++) {
        if (/(?:bearing\s+register|(?:He\/She\s+|She\s+|He\s+)?has\s+successfully\s+completed)/i.test(lines[i])) {
          const beforeOnSameLine = lines[i]
            .replace(/\s*(?:bearing\s+register|(?:He\/She\s+|She\s+|He\s+)?has\s+successfully\s+completed).*$/i, "")
            .trim();
          if (isValidNameCandidate(beforeOnSameLine)) {
            fullName = sanitizeNameCandidate(beforeOnSameLine);
            break;
          }
          for (let j = i - 1; j >= Math.max(0, i - 3); j--) {
            const prevLine = lines[j];
            if (isValidNameCandidate(prevLine)) {
              fullName = sanitizeNameCandidate(prevLine);
              break;
            }
          }
          if (fullName) break;
        }
      }
    }
  }

  // 4. Course Name
  let courseName = "";
  const explicitCourseMatch = joined.match(
    /(?:Course\s*Name|Course|Domain|Track|Program\s*Name)\s*[:\-]\s*([^\n\r]{2,100})/i
  );
  if (explicitCourseMatch) {
    courseName = cleanLine(explicitCourseMatch[1]).replace(/\s+(?:from|during|between)\s+.*$/i, "").trim();
  } else {
    // Common certificate phrasing: "completed [an] Internship [Training] in "Course" from <date> to <date>"
    const phraseMatch = singleSpace.match(
      /(?:internship(?:\s+training)?|training|course|program)\s+(?:in|on)\s+["'“”]?([A-Za-z0-9/&+\-.\s]{2,100}?)["'“”]?(?=\s+(?:from|between|starting|during|conducted|at|with|on\s+\d)\b|[.,;\n]|$)/i
    );
    if (phraseMatch) {
      courseName = cleanLine(phraseMatch[1]).replace(/^["'“”]+|["'“”]+$/g, "").trim();
    }
  }

  // 5. Dates (Start Date & Completion Date)
  let startDate = "";
  let completionDate = "";

  const startLabel = singleSpace.match(
    new RegExp(`(?:Start\\s*Date|From)\\s*[:\\-]?\\s*(${DATE_VALUE_PATTERN})`, "i")
  );
  const endLabel = singleSpace.match(
    new RegExp(`(?:Completion\\s*Date|End\\s*Date|To)\\s*[:\\-]?\\s*(${DATE_VALUE_PATTERN})`, "i")
  );

  if (startLabel) startDate = startLabel[1].trim();
  if (endLabel) completionDate = endLabel[1].trim();

  if (!startDate || !completionDate) {
    const allDates = singleSpace.match(new RegExp(`\\b${DATE_VALUE_PATTERN}\\b`, "gi"));
    if (allDates && allDates.length >= 2) {
      if (!startDate) startDate = allDates[0].trim();
      if (!completionDate) completionDate = allDates[1].trim();
    } else if (allDates && allDates.length === 1 && !startDate) {
      startDate = allDates[0].trim();
    }
  }

  // 6. Issue Date — ONLY extract if explicitly labeled; NEVER invent
  let issueDate = "";
  const issueLabel = singleSpace.match(
    new RegExp(`(?:Issue\\s*Date|Date\\s*of\\s*Issue|Issued\\s*On)\\s*[:\\-]\\s*(${DATE_VALUE_PATTERN})`, "i")
  );
  if (issueLabel) {
    issueDate = issueLabel[1].trim();
  }

  const hits = [fullName, courseName, startDate, completionDate].filter(Boolean).length;
  const confidence: "high" | "medium" | "low" =
    hits >= 4 ? "high" : hits >= 2 ? "medium" : "low";

  return {
    fullName,
    courseName,
    programType,
    startDate,
    completionDate,
    issueDate,
    issuedBy,
    confidence,
  };
}

let pdfjsLoaded = false;

async function getPdfJs() {
  const pdfjs = await import("pdfjs-dist");
  if (!pdfjsLoaded) {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/build/pdf.worker.min.mjs",
      import.meta.url
    ).toString();
    pdfjsLoaded = true;
  }
  return pdfjs;
}

export function getDefaultQrPlacement(pageWidth: number, pageHeight: number): QrPlacementConfig {
  // 25mm x 25mm => ~70.87 pt
  const mmToPt = 72 / 25.4;
  const defaultSize = Math.round(25 * mmToPt); // ~71 pt
  // Lower-left blank area above company contact info and below internship description
  const x = Math.round(Math.max(36, pageWidth * 0.065));
  const y = Math.round(Math.max(68, pageHeight * 0.13));
  return {
    x,
    y,
    size: defaultSize,
    fontSize: 8,
    align: "center",
    showCaption: false,
    captionText: "Scan to Verify",
    pageWidth,
    pageHeight,
  };
}

export async function extractCertificatesFromPdf(
  pdfBytes: ArrayBuffer,
  onProgress?: (current: number, total: number) => void
): Promise<ExtractedCertificateRow[]> {
  const pdfjs = await getPdfJs();
  const loadingTask = pdfjs.getDocument({ data: pdfBytes.slice(0) });
  const pdfDoc = await loadingTask.promise;
  const totalPages = pdfDoc.numPages;
  const rows: ExtractedCertificateRow[] = [];

  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    const page = await pdfDoc.getPage(pageNum);
    const viewport = page.getViewport({ scale: 1 });
    const textContent = await page.getTextContent();

    // Group text items by vertical line (y coordinate within 3pt tolerance)
    const lineBuckets: Array<{ y: number; items: Array<{ x: number; str: string }> }> = [];
    for (const item of textContent.items as any[]) {
      if (!item.str || !item.str.trim()) continue;
      const x = item.transform?.[4] ?? 0;
      const y = item.transform?.[5] ?? 0;
      let bucket = lineBuckets.find((b) => Math.abs(b.y - y) <= 3.5);
      if (!bucket) {
        bucket = { y, items: [] };
        lineBuckets.push(bucket);
      }
      bucket.items.push({ x, str: item.str });
    }

    // Sort top-to-bottom (higher y first in PDF coordinates), then left-to-right
    // Deduplicate overlapping faux-bold/shadow text items at nearly the same (x, y)
    lineBuckets.sort((a, b) => b.y - a.y);
    const rawText = lineBuckets
      .map((b) => {
        const sorted = [...b.items].sort((a, b2) => a.x - b2.x);
        const deduped: Array<{ x: number; str: string }> = [];
        for (const item of sorted) {
          const prev = deduped[deduped.length - 1];
          if (
            prev &&
            prev.str.trim() === item.str.trim() &&
            Math.abs(item.x - prev.x) <= 5
          ) {
            continue;
          }
          deduped.push(item);
        }
        return deduped.map((i) => i.str).join(" ");
      })
      .join("\n");

    const needsOcr = rawText.replace(/\s+/g, "").length < 25;
    const parsed = parseCertificateText(rawText);
    const duration = calculateInclusiveDuration(parsed.startDate, parsed.completionDate);

    rows.push({
      pageNumber: pageNum,
      pageWidth: Math.round(viewport.width),
      pageHeight: Math.round(viewport.height),
      rotation: page.rotate || 0,
      fullName: parsed.fullName,
      courseName: parsed.courseName,
      programType: parsed.programType || "Internship Training",
      startDate: parsed.startDate,
      completionDate: parsed.completionDate,
      durationDays: duration.days,
      durationLabel: duration.label,
      issueDate: parsed.issueDate,
      issuedBy: parsed.issuedBy || "VY NEXTGEN TECHNOLOGY",
      rawText,
      needsOcr,
      extractionConfidence: needsOcr ? "low" : parsed.confidence,
      status: parsed.fullName && parsed.courseName ? "Pending Review" : "Needs Review",
      placement: getDefaultQrPlacement(viewport.width, viewport.height),
    });

    onProgress?.(pageNum, totalPages);
  }

  return rows;
}

export async function renderPdfPageToDataUrl(
  pdfBytes: ArrayBuffer,
  pageNumber: number,
  scale = 1.5
): Promise<{ dataUrl: string; width: number; height: number; pdfWidth: number; pdfHeight: number }> {
  const pdfjs = await getPdfJs();
  const loadingTask = pdfjs.getDocument({ data: pdfBytes.slice(0) });
  const pdfDoc = await loadingTask.promise;
  const page = await pdfDoc.getPage(pageNumber);
  const baseViewport = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale });

  const canvas = document.createElement("canvas");
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  const ctx = canvas.getContext("2d")!;
  await page.render({ canvasContext: ctx, viewport, canvas } as any).promise;

  return {
    dataUrl: canvas.toDataURL("image/png"),
    width: canvas.width,
    height: canvas.height,
    pdfWidth: baseViewport.width,
    pdfHeight: baseViewport.height,
  };
}

/**
 * Optional local OCR fallback using Tesseract.js when PDF text extraction fails.
 */
export async function runOcrOnPdfPage(
  pdfBytes: ArrayBuffer,
  pageNumber: number
): Promise<ReturnType<typeof parseCertificateText> & { rawText: string }> {
  const rendered = await renderPdfPageToDataUrl(pdfBytes, pageNumber, 2.0);
  const Tesseract = await import("tesseract.js");
  const result = await Tesseract.recognize(rendered.dataUrl, "eng");
  const rawText = result.data.text || "";
  const parsed = parseCertificateText(rawText);
  return { ...parsed, rawText };
}
