import type { Express, Request } from "express";
import { z } from "zod";
import QRCode from "qrcode";
import { storage } from "../storage";
import { qrPlacementSchema, type CertificateWithStudent, type PublicVerificationCertificate } from "../../shared/schema";
import {
  clearAdminSessionCookie,
  getAuthenticatedAdmin,
  isAdminConfigured,
  isSupabaseAuthConfigured,
  loginRateLimiter,
  requireAdmin,
  setAdminSessionCookie,
  verifyAdminCredentials,
  verifyRateLimiter,
} from "./auth";

const OFFICIAL_WEBSITE = "https://vynextgentechnology.in";

function getClientIp(req: Request): string {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.length > 0) {
    return fwd.split(",")[0].trim();
  }
  return req.ip || "unknown";
}

function getVerificationBaseUrl(): string {
  return (process.env.SITE_BASE_URL || OFFICIAL_WEBSITE).replace(/\/+$/, "");
}

function toPublicCertificate(item: CertificateWithStudent): PublicVerificationCertificate {
  return {
    certificateId: item.certificateId,
    studentName: item.student.fullName,
    publicStudentId: item.student.publicStudentId,
    courseName: item.courseName,
    programType: item.programType,
    startDate: item.startDate,
    completionDate: item.completionDate,
    durationDays: item.durationDays,
    durationLabel: item.durationLabel,
    issueDate: item.issueDate ?? null,
    issuedBy: item.issuedBy,
    status: item.status === "REVOKED" ? "REVOKED" : "VALID",
    revocationReason: item.status === "REVOKED" ? item.revocationReason ?? "Revoked by administrator" : null,
    officialWebsite: OFFICIAL_WEBSITE,
  };
}

const issueItemSchema = z.object({
  fullName: z.string().min(2).max(160),
  courseName: z.string().min(2).max(160),
  programType: z.string().min(2).max(120).default("Internship Training"),
  startDate: z.string().min(4).max(40),
  completionDate: z.string().min(4).max(40),
  durationDays: z.number().int().min(1).max(3650),
  durationLabel: z.string().min(1).max(60),
  issueDate: z.string().max(40).nullable().optional(),
  issuedBy: z.string().max(160).optional(),
  originalPdfPage: z.number().int().min(1),
  sourceFileFingerprint: z.string().min(16).max(128),
  qrPlacementConfig: qrPlacementSchema.optional(),
  publicVerificationConsent: z.boolean().optional().default(true),
});

const issueBatchSchema = z.object({
  items: z.array(issueItemSchema).min(1).max(200),
});

const updateCertSchema = z.object({
  publicStudentId: z.string().min(2).max(64).optional(),
  certificateId: z.string().min(2).max(64).optional(),
  fullName: z.string().min(2).max(160).optional(),
  courseName: z.string().min(2).max(160).optional(),
  programType: z.string().min(2).max(120).optional(),
  startDate: z.string().min(4).max(40).optional(),
  completionDate: z.string().min(4).max(40).optional(),
  durationDays: z.number().int().min(1).max(3650).optional(),
  durationLabel: z.string().min(1).max(60).optional(),
  issueDate: z.string().max(40).nullable().optional(),
  publicVerificationConsent: z.boolean().optional(),
  qrPlacementConfig: qrPlacementSchema.optional(),
});

export function registerCertifyRoutes(app: Express) {
  // --------------------------------------------------------------------------
  // Admin Authentication
  // --------------------------------------------------------------------------
  app.get("/api/admin/session", async (req, res) => {
    const username = await getAuthenticatedAdmin(req);
    res.json({
      authenticated: Boolean(username),
      username: username ?? undefined,
      configured: isAdminConfigured(),
      authMode: isSupabaseAuthConfigured() ? "supabase" : "local",
    });
  });

  app.post("/api/admin/login", loginRateLimiter, async (req, res) => {
    if (!isAdminConfigured()) {
      return res.status(503).json({
        message: "Admin credentials are not configured on the server. Set ADMIN_PASSWORD in .env.",
      });
    }

    const parsed = z
      .object({
        username: z.string().min(1).max(100),
        password: z.string().min(1).max(200),
      })
      .safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({ message: "Username and password are required." });
    }

    const { username, password } = parsed.data;
    const valid = verifyAdminCredentials(username, password);
    const ip = getClientIp(req);

    if (!valid) {
      await storage.createAuditLog({
        actor: username,
        action: "ADMIN_LOGIN_FAILED",
        targetType: "AUTH",
        details: JSON.stringify({ reason: "Invalid credentials" }),
        ipAddress: ip,
      });
      return res.status(401).json({ message: "Invalid administrator username or password." });
    }

    setAdminSessionCookie(res, username.trim());
    await storage.createAuditLog({
      actor: username.trim(),
      action: "ADMIN_LOGIN",
      targetType: "AUTH",
      ipAddress: ip,
    });

    res.json({ authenticated: true, username: username.trim() });
  });

  app.post("/api/admin/logout", (req, res) => {
    clearAdminSessionCookie(res);
    res.json({ ok: true });
  });

  // --------------------------------------------------------------------------
  // Admin Certificate Issuance & Management
  // --------------------------------------------------------------------------
  app.post("/api/admin/certificates/check-fingerprint", requireAdmin, async (req, res) => {
    const parsed = z.object({ fingerprint: z.string().min(16).max(128) }).safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: "Invalid file fingerprint." });
    }
    const existing = await storage.findCertificatesByFingerprint(parsed.data.fingerprint);
    res.json({
      duplicate: existing.length > 0,
      count: existing.length,
      certificates: existing,
    });
  });

  app.post("/api/admin/certificates/issue", requireAdmin, async (req, res) => {
    const parsed = issueBatchSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        message: parsed.error.errors[0]?.message || "Invalid certificate payload.",
      });
    }

    const actor = (req as any).adminUser as string;
    const baseUrl = getVerificationBaseUrl();

    try {
      const issued = await storage.issueCertificatesBatch(parsed.data.items, actor, baseUrl);
      await storage.createAuditLog({
        actor,
        action: issued.length > 1 ? "ISSUE_BATCH" : "ISSUE_SINGLE",
        targetType: "BATCH",
        targetId: issued[0]?.sourceFileFingerprint,
        details: JSON.stringify({
          count: issued.length,
          certificateIds: issued.map((c) => c.certificateId),
          studentIds: issued.map((c) => c.student.publicStudentId),
        }),
        ipAddress: getClientIp(req),
      });
      res.status(201).json({ certificates: issued });
    } catch (err: any) {
      console.error("[VY CERTIFY] Issue batch failed:", err);
      res.status(500).json({ message: "Failed to issue certificates." });
    }
  });

  app.get("/api/admin/certificates", requireAdmin, async (req, res) => {
    const search = typeof req.query.search === "string" ? req.query.search : undefined;
    const course = typeof req.query.course === "string" ? req.query.course : undefined;
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    const date = typeof req.query.date === "string" ? req.query.date : undefined;

    const list = await storage.listCertificates({ search, course, status, date });
    res.json({ certificates: list });
  });

  app.patch("/api/admin/certificates/:id", requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: "Invalid certificate ID." });
    }

    const parsed = updateCertSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        message: parsed.error.errors[0]?.message || "Invalid update payload.",
      });
    }

    try {
      const updated = await storage.updateCertificate(id, parsed.data);
      if (!updated) {
        return res.status(404).json({ message: "Certificate not found." });
      }

      const actor = (req as any).adminUser as string;
      await storage.createAuditLog({
        actor,
        action: "UPDATE_RECORD",
        targetType: "CERTIFICATE",
        targetId: updated.certificateId,
        details: JSON.stringify(parsed.data),
        ipAddress: getClientIp(req),
      });

      res.json({ certificate: updated });
    } catch (err: any) {
      if (err?.message?.includes("already exists")) {
        return res.status(409).json({ message: err.message });
      }
      console.error("[VY CERTIFY] Update certificate failed:", err);
      res.status(500).json({ message: "Failed to update certificate." });
    }
  });

  app.post("/api/admin/certificates/:id/revoke", requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: "Invalid certificate ID." });
    }

    const parsed = z.object({ reason: z.string().min(2).max(500) }).safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: "A revocation reason is required." });
    }

    const updated = await storage.revokeCertificate(id, parsed.data.reason);
    if (!updated) {
      return res.status(404).json({ message: "Certificate not found." });
    }

    const actor = (req as any).adminUser as string;
    await storage.createAuditLog({
      actor,
      action: "REVOKE",
      targetType: "CERTIFICATE",
      targetId: updated.certificateId,
      details: JSON.stringify({ reason: parsed.data.reason }),
      ipAddress: getClientIp(req),
    });

    res.json({ certificate: updated });
  });

  app.post("/api/admin/certificates/:id/restore", requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: "Invalid certificate ID." });
    }

    const updated = await storage.restoreCertificate(id);
    if (!updated) {
      return res.status(404).json({ message: "Certificate not found." });
    }

    const actor = (req as any).adminUser as string;
    await storage.createAuditLog({
      actor,
      action: "RESTORE",
      targetType: "CERTIFICATE",
      targetId: updated.certificateId,
      ipAddress: getClientIp(req),
    });

    res.json({ certificate: updated });
  });

  app.delete("/api/admin/certificates/:id", requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: "Invalid certificate ID." });
    }

    try {
      const deleted = await storage.deleteCertificate(id);
      if (!deleted) {
        return res.status(404).json({ message: "Certificate not found." });
      }

      const actor = (req as any).adminUser as string;
      await storage.createAuditLog({
        actor,
        action: "DELETE",
        targetType: "CERTIFICATE",
        targetId: deleted.certificateId,
        details: JSON.stringify({
          studentName: deleted.student.fullName,
          publicStudentId: deleted.student.publicStudentId,
        }),
        ipAddress: getClientIp(req),
      });

      res.json({ deleted: true, certificate: deleted });
    } catch (err) {
      console.error("[VY CERTIFY] Delete certificate failed:", err);
      res.status(500).json({ message: "Failed to delete certificate." });
    }
  });

  app.delete("/api/admin/certificates", requireAdmin, async (req, res) => {
    try {
      const result = await storage.deleteAllCertificates();
      const actor = (req as any).adminUser as string;
      await storage.createAuditLog({
        actor,
        action: "DELETE_ALL",
        targetType: "BATCH",
        details: JSON.stringify(result),
        ipAddress: getClientIp(req),
      });
      res.json(result);
    } catch (err) {
      console.error("[VY CERTIFY] Delete all certificates failed:", err);
      res.status(500).json({ message: "Failed to remove all issued certificates." });
    }
  });

  app.get("/api/admin/certificates/:id/qr", requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: "Invalid certificate ID." });
    }

    const cert = await storage.getCertificateById(id);
    if (!cert) {
      return res.status(404).json({ message: "Certificate not found." });
    }

    const pngBuffer = await QRCode.toBuffer(cert.verificationUrl, {
      type: "png",
      width: 1024,
      margin: 4,
      errorCorrectionLevel: "M",
      color: {
        dark: "#000000",
        light: "#FFFFFF",
      },
    });

    const safeName = cert.student.fullName.replace(/[^a-z0-9]+/gi, "_");
    res.setHeader("Content-Type", "image/png");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${safeName}_${cert.student.publicStudentId}_QR.png"`
    );
    res.send(pngBuffer);
  });

  app.get("/api/admin/audit-logs", requireAdmin, async (req, res) => {
    const limit = Math.min(Number(req.query.limit) || 100, 500);
    const logs = await storage.listAuditLogs(limit);
    res.json({ logs });
  });

  app.post("/api/admin/audit-logs", requireAdmin, async (req, res) => {
    const parsed = z
      .object({
        action: z.enum(["EXPORT_RECORDS", "REPROCESS_PDF"]),
        targetType: z.string().max(40).default("CERTIFICATE"),
        targetId: z.string().max(128).optional(),
        details: z.string().max(1000).optional(),
      })
      .safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({ message: "Invalid audit log payload." });
    }

    const actor = (req as any).adminUser as string;
    const log = await storage.createAuditLog({
      actor,
      action: parsed.data.action,
      targetType: parsed.data.targetType,
      targetId: parsed.data.targetId,
      details: parsed.data.details,
      ipAddress: getClientIp(req),
    });
    res.status(201).json({ log });
  });

  // --------------------------------------------------------------------------
  // Public Certificate Verification Endpoints (Rate-Limited, Privacy-Safe)
  // --------------------------------------------------------------------------
  app.get("/api/verify/token/:token", verifyRateLimiter, async (req, res) => {
    const token = String(req.params.token || "").trim();
    if (!/^[A-Za-z0-9_-]{16,128}$/.test(token)) {
      return res.status(404).json({ state: "NOT_FOUND", message: "Certificate not found." });
    }

    try {
      const cert = await storage.getCertificateByToken(token);
      if (!cert || !cert.student.publicVerificationConsent) {
        return res.status(404).json({ state: "NOT_FOUND", message: "Certificate not found." });
      }

      const publicCert = toPublicCertificate(cert);
      return res.json({
        state: publicCert.status,
        certificate: publicCert,
      });
    } catch (err) {
      console.error("[VY CERTIFY] Token verification error:", err);
      return res.status(500).json({
        state: "ERROR",
        message: "Verification temporarily unavailable.",
      });
    }
  });

  app.get("/api/verify/student/:studentId", verifyRateLimiter, async (req, res) => {
    const studentId = String(req.params.studentId || "").trim();
    if (!/^VY-STU-\d{4}-\d{4,10}$/i.test(studentId)) {
      return res.status(404).json({
        state: "NOT_FOUND",
        message: "No certificate found for this Student ID.",
      });
    }

    try {
      const certs = await storage.getCertificatesByPublicStudentId(studentId);
      const visible = certs.filter((c) => c.student.publicVerificationConsent);
      if (visible.length === 0) {
        return res.status(404).json({
          state: "NOT_FOUND",
          message: "No certificate found for this Student ID.",
        });
      }

      return res.json({
        state: "FOUND",
        certificates: visible.map(toPublicCertificate),
      });
    } catch (err) {
      console.error("[VY CERTIFY] Student ID verification error:", err);
      return res.status(500).json({
        state: "ERROR",
        message: "Verification temporarily unavailable.",
      });
    }
  });
}
