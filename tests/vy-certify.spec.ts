import { test, expect } from "@playwright/test";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

test.use({ baseURL: process.env.VY_TEST_URL || "http://localhost:5002" });

const SAMPLE_STUDENTS = [
  { page: 1, name: "SHRI PRAJITH S", course: "Data Science" },
  { page: 2, name: "YUVAN SHANKAR RAJA R", course: "Web Development" },
  { page: 3, name: "VALIULLAH J", course: "UI/UX Development" },
  { page: 4, name: "SANTHOSH S", course: "Full Stack Development" },
  { page: 5, name: "YESWANTH S M", course: "Full Stack Development" },
  { page: 6, name: "NARENDHRA PRASHATH VS", course: "Python Programming" },
];

async function buildSampleSixPagePdf(): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontReg = await doc.embedFont(StandardFonts.Helvetica);

  for (const s of SAMPLE_STUDENTS) {
    const page = doc.addPage([842, 595]); // A4 Landscape
    page.drawText("VY NEXTGEN TECHNOLOGY", {
      x: 240,
      y: 520,
      size: 22,
      font: fontBold,
      color: rgb(0.02, 0.11, 0.34),
    });
    page.drawText("INTERNSHIP CERTIFICATE", {
      x: 280,
      y: 470,
      size: 16,
      font: fontBold,
      color: rgb(0.7, 0.55, 0.15),
    });
    page.drawText("This is to certify that", {
      x: 340,
      y: 420,
      size: 13,
      font: fontReg,
    });
    page.drawText(s.name, {
      x: 280,
      y: 380,
      size: 20,
      font: fontBold,
    });
    page.drawText(
      `has successfully completed Internship Training in ${s.course}`,
      {
        x: 190,
        y: 330,
        size: 13,
        font: fontReg,
      }
    );
    page.drawText("from 01/06/2026 to 30/06/2026", {
      x: 310,
      y: 300,
      size: 13,
      font: fontReg,
    });
    page.drawText("Founder & CEO", {
      x: 620,
      y: 120,
      size: 11,
      font: fontBold,
    });
    page.drawText("vynextgentechnology.in | Karur, Tamil Nadu", {
      x: 280,
      y: 36,
      size: 10,
      font: fontReg,
    });
  }

  const bytes = await doc.save();
  return Buffer.from(bytes);
}

test.describe("VY CERTIFY End-to-End Flow", () => {
  test("6-page PDF extraction, issuance, stamping, verification, and revocation", async ({
    page,
  }) => {
    const adminPassword = process.env.ADMIN_PASSWORD || "VyCertifyTest!2026";
    const pdfBuffer = await buildSampleSixPagePdf();

    // 1. Existing website home page still loads
    await page.goto("/");
    await expect(page).toHaveTitle(/VY NextGen/i);

    // 2. Navigate to /admin/certificates and sign in
    await page.goto("/admin/certificates");
    await page.locator('input[type="password"]').fill(adminPassword);
    await page.getByRole("button", { name: /Sign In to Dashboard/i }).click();
    await expect(
      page.getByText("Certificate QR Integration & Management")
    ).toBeVisible();

    // 3. Upload 6-page sample PDF
    const fileInput = page.locator('input[type="file"][accept*="pdf"]');
    await fileInput.setInputFiles({
      name: "VY NEXTGEN CERTIFICATE (1).pdf",
      mimeType: "application/pdf",
      buffer: pdfBuffer,
    });

    await expect(
      page.getByText("Student Details Review (6 pages)")
    ).toBeVisible({ timeout: 15000 });

    // Verify all 6 students and courses were extracted accurately and issueDate is blank
    for (const s of SAMPLE_STUDENTS) {
      await expect(page.locator(`input[value="${s.name}"]`)).toBeVisible();
      await expect(
        page.locator(`input[value="${s.course}"]`).first()
      ).toBeVisible();
    }
    await expect(page.getByText("30 days").first()).toBeVisible();

    // 4. Confirm & Generate QR Codes
    await page
      .getByRole("button", { name: /Confirm & Generate QR Codes/i })
      .click();
    await expect(
      page.getByRole("button", { name: /Download Complete Stamped PDF/i })
    ).toBeVisible({ timeout: 15000 });

    // Grab the first Student ID generated (VY-STU-...)
    const firstStudentId = await page
      .locator("td", { hasText: /^VY-STU-\d{4}-\d{6}$/ })
      .first()
      .innerText();
    expect(firstStudentId).toMatch(/^VY-STU-\d{4}-\d{6}$/);

    // 5. Verify Download Complete Stamped PDF triggers a valid PDF download
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page
        .getByRole("button", { name: /Download Complete Stamped PDF/i })
        .click(),
    ]);
    expect(download.suggestedFilename()).toContain("_VY_CERTIFY_Stamped.pdf");

    // 6. Public Verification via Student ID on /verify
    await page.goto("/verify");
    await page.getByPlaceholder("VY-STU-2026-000001").fill(firstStudentId);
    await page.getByRole("button", { name: /^Verify$/i }).click();
    await expect(page.getByText("VALID — Certificate Verified")).toBeVisible();
    await expect(page.getByText("SHRI PRAJITH S")).toBeVisible();
    await expect(page.getByText("Data Science")).toBeVisible();
    await expect(page.getByText("30 days")).toBeVisible();

    // 7. Revoke the first certificate in Admin Dashboard and verify REVOKED status
    await page.goto("/admin/certificates");
    await page
      .getByRole("button", { name: /Manage Issued Certificates/i })
      .click();
    await expect(page.getByText(firstStudentId)).toBeVisible();

    const row = page.locator("tr", { hasText: firstStudentId }).first();
    const verifyHref = await row
      .getByRole("link", { name: "Verify" })
      .getAttribute("href");
    expect(verifyHref).toMatch(/^\/verify\/[A-Za-z0-9_-]+$/);

    await row.getByRole("button", { name: "Revoke" }).click();
    await page
      .getByPlaceholder(/Issued in error/i)
      .fill("Automated E2E revocation test");
    await page.getByRole("button", { name: /Confirm Revocation/i }).click();
    await expect(row.getByText("REVOKED")).toBeVisible();

    // Direct token URL must now show REVOKED
    await page.goto(verifyHref!);
    await expect(page.getByText("REVOKED — Certificate Revoked")).toBeVisible();
    await expect(
      page.getByText("Automated E2E revocation test")
    ).toBeVisible();
  });
});
