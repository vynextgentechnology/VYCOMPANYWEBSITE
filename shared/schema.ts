import { pgTable, text, serial, timestamp, integer, boolean, jsonb, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const contactMessages = pgTable("contact_messages", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  phone: text("phone").notNull(),
  message: text("message").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const websiteOrders = pgTable("website_orders", {
  id: serial("id").primaryKey(),
  businessName: text("business_name").notNull(),
  clientName: text("client_name").notNull(),
  email: text("email").notNull(),
  phone: text("phone").notNull(),
  websiteType: text("website_type").notNull(),
  requiredPages: text("required_pages"),
  referenceWebsite: text("reference_website"),
  additionalRequirements: text("additional_requirements"),
  district: text("district"),
  taluk: text("taluk"),
  villageArea: text("village_area"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const jobApplications = pgTable("job_applications", {
  id: serial("id").primaryKey(),
  fullName: text("full_name").notNull(),
  email: text("email").notNull(),
  phone: text("phone").notNull(),
  position: text("position").notNull(),
  experience: text("experience").notNull(),
  portfolioUrl: text("portfolio_url"),
  resumeUrl: text("resume_url"),
  coverNote: text("cover_note"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertContactMessageSchema = createInsertSchema(contactMessages).omit({
  id: true,
  createdAt: true
});

export const insertWebsiteOrderSchema = createInsertSchema(websiteOrders).omit({
  id: true,
  createdAt: true
});

export const insertJobApplicationSchema = createInsertSchema(jobApplications).omit({
  id: true,
  createdAt: true
});

export type InsertContactMessage = z.infer<typeof insertContactMessageSchema>;
export type ContactMessage = typeof contactMessages.$inferSelect;

export type InsertWebsiteOrder = z.infer<typeof insertWebsiteOrderSchema>;
export type WebsiteOrder = typeof websiteOrders.$inferSelect;

export type InsertJobApplication = z.infer<typeof insertJobApplicationSchema>;
export type JobApplication = typeof jobApplications.$inferSelect;

// ============================================================================
// VY CERTIFY — Certificate Verification & QR Stamping Schema
// ============================================================================

export const qrPlacementSchema = z.object({
  x: z.number().min(0),
  y: z.number().min(0),
  size: z.number().min(20).max(300),
  fontSize: z.number().min(5).max(24).default(8),
  align: z.enum(["left", "center", "right"]).default("center"),
  showCaption: z.boolean().default(false),
  captionText: z.string().max(40).default("Scan to Verify"),
  pageWidth: z.number().positive().optional(),
  pageHeight: z.number().positive().optional(),
});

export type QrPlacementConfig = z.infer<typeof qrPlacementSchema>;

export const students = pgTable(
  "students",
  {
    id: serial("id").primaryKey(),
    publicStudentId: text("public_student_id").notNull(),
    fullName: text("full_name").notNull(),
    normalizedName: text("normalized_name").notNull(),
    publicVerificationConsent: boolean("public_verification_consent").notNull().default(true),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("students_public_student_id_idx").on(table.publicStudentId),
    uniqueIndex("students_normalized_name_idx").on(table.normalizedName),
  ]
);

export const certificates = pgTable(
  "certificates",
  {
    id: serial("id").primaryKey(),
    studentId: integer("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    certificateId: text("certificate_id").notNull(),
    verificationToken: text("verification_token").notNull(),
    courseName: text("course_name").notNull(),
    programType: text("program_type").notNull(),
    startDate: text("start_date").notNull(),
    completionDate: text("completion_date").notNull(),
    durationDays: integer("duration_days").notNull(),
    durationLabel: text("duration_label").notNull(),
    issueDate: text("issue_date"),
    issuedBy: text("issued_by").notNull().default("VY NEXTGEN TECHNOLOGY"),
    verificationUrl: text("verification_url").notNull(),
    status: text("status").notNull().default("VALID"), // VALID | REVOKED
    originalPdfPage: integer("original_pdf_page").notNull(),
    sourceFileFingerprint: text("source_file_fingerprint").notNull(),
    qrPlacementConfig: jsonb("qr_placement_config").$type<QrPlacementConfig>(),
    createdBy: text("created_by").notNull().default("admin"),
    revocationReason: text("revocation_reason"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("certificates_certificate_id_idx").on(table.certificateId),
    uniqueIndex("certificates_verification_token_idx").on(table.verificationToken),
  ]
);

export const certificateAuditLogs = pgTable("certificate_audit_logs", {
  id: serial("id").primaryKey(),
  actor: text("actor").notNull(),
  action: text("action").notNull(),
  targetType: text("target_type").notNull(),
  targetId: text("target_id"),
  details: text("details"),
  ipAddress: text("ip_address"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type Student = typeof students.$inferSelect;
export type InsertStudent = typeof students.$inferInsert;

export type Certificate = typeof certificates.$inferSelect;
export type InsertCertificate = typeof certificates.$inferInsert;

export type CertificateAuditLog = typeof certificateAuditLogs.$inferSelect;
export type InsertCertificateAuditLog = typeof certificateAuditLogs.$inferInsert;

export interface CertificateWithStudent extends Certificate {
  student: Student;
}

export interface PublicVerificationCertificate {
  certificateId: string;
  studentName: string;
  publicStudentId: string;
  courseName: string;
  programType: string;
  startDate: string;
  completionDate: string;
  durationDays: number;
  durationLabel: string;
  issueDate: string | null;
  issuedBy: string;
  status: "VALID" | "REVOKED";
  revocationReason: string | null;
  officialWebsite: string;
}

