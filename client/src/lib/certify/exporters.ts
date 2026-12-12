import type { CertificateWithStudent } from "@shared/schema";
import { triggerBlobDownload } from "./pdfStamper";

function escapeCsvCell(val: string | number | null | undefined): string {
  const s = val == null ? "" : String(val);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function exportCertificatesToCsv(records: CertificateWithStudent[], filenamePrefix = "vy-certify-records") {
  const headers = [
    "Student ID",
    "Certificate ID",
    "Student Name",
    "Course Name",
    "Program Type",
    "Start Date",
    "Completion Date",
    "Duration",
    "Issue Date",
    "Issued By",
    "Status",
    "PDF Page",
    "Verification URL",
    "Created At",
  ];

  const rows = records.map((r) => [
    r.student.publicStudentId,
    r.certificateId,
    r.student.fullName,
    r.courseName,
    r.programType,
    r.startDate,
    r.completionDate,
    r.durationLabel,
    r.issueDate || "",
    r.issuedBy,
    r.status,
    r.originalPdfPage,
    r.verificationUrl,
    new Date(r.createdAt).toISOString(),
  ]);

  const csvContent =
    "\uFEFF" +
    [headers, ...rows]
      .map((row) => row.map(escapeCsvCell).join(","))
      .join("\r\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const stamp = new Date().toISOString().slice(0, 10);
  triggerBlobDownload(blob, `${filenamePrefix}_${stamp}.csv`);
}

export async function exportCertificatesToExcel(records: CertificateWithStudent[], filenamePrefix = "vy-certify-records") {
  const ExcelJS = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "VY CERTIFY - VY NextGen Technology";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Certificates");
  sheet.columns = [
    { header: "Student ID", key: "studentId", width: 22 },
    { header: "Certificate ID", key: "certificateId", width: 22 },
    { header: "Student Name", key: "studentName", width: 28 },
    { header: "Course Name", key: "courseName", width: 26 },
    { header: "Program Type", key: "programType", width: 22 },
    { header: "Start Date", key: "startDate", width: 14 },
    { header: "Completion Date", key: "completionDate", width: 16 },
    { header: "Duration", key: "duration", width: 12 },
    { header: "Issue Date", key: "issueDate", width: 14 },
    { header: "Issued By", key: "issuedBy", width: 24 },
    { header: "Status", key: "status", width: 12 },
    { header: "PDF Page", key: "page", width: 10 },
    { header: "Verification URL", key: "url", width: 48 },
  ];

  sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  sheet.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF041D57" },
  };

  for (const r of records) {
    sheet.addRow({
      studentId: r.student.publicStudentId,
      certificateId: r.certificateId,
      studentName: r.student.fullName,
      courseName: r.courseName,
      programType: r.programType,
      startDate: r.startDate,
      completionDate: r.completionDate,
      duration: r.durationLabel,
      issueDate: r.issueDate || "",
      issuedBy: r.issuedBy,
      status: r.status,
      page: r.originalPdfPage,
      url: r.verificationUrl,
    });
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const stamp = new Date().toISOString().slice(0, 10);
  triggerBlobDownload(blob, `${filenamePrefix}_${stamp}.xlsx`);
}
