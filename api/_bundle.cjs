"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc2) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc2 = __getOwnPropDesc(from, key)) || desc2.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// server/vercel.ts
var vercel_exports = {};
__export(vercel_exports, {
  default: () => handler
});
module.exports = __toCommonJS(vercel_exports);
var import_express = __toESM(require("express"), 1);

// server/storage.ts
var import_crypto = __toESM(require("crypto"), 1);
var import_fs = __toESM(require("fs"), 1);
var import_path = __toESM(require("path"), 1);

// server/db.ts
var import_node_postgres = require("drizzle-orm/node-postgres");
var import_pg = __toESM(require("pg"), 1);

// shared/schema.ts
var schema_exports = {};
__export(schema_exports, {
  certificateAuditLogs: () => certificateAuditLogs,
  certificates: () => certificates,
  contactMessages: () => contactMessages,
  insertContactMessageSchema: () => insertContactMessageSchema,
  insertJobApplicationSchema: () => insertJobApplicationSchema,
  insertWebsiteOrderSchema: () => insertWebsiteOrderSchema,
  jobApplications: () => jobApplications,
  qrPlacementSchema: () => qrPlacementSchema,
  students: () => students,
  websiteOrders: () => websiteOrders
});
var import_pg_core = require("drizzle-orm/pg-core");
var import_drizzle_zod = require("drizzle-zod");
var import_zod = require("zod");
var contactMessages = (0, import_pg_core.pgTable)("contact_messages", {
  id: (0, import_pg_core.serial)("id").primaryKey(),
  name: (0, import_pg_core.text)("name").notNull(),
  email: (0, import_pg_core.text)("email").notNull(),
  phone: (0, import_pg_core.text)("phone").notNull(),
  message: (0, import_pg_core.text)("message").notNull(),
  createdAt: (0, import_pg_core.timestamp)("created_at").defaultNow()
});
var websiteOrders = (0, import_pg_core.pgTable)("website_orders", {
  id: (0, import_pg_core.serial)("id").primaryKey(),
  businessName: (0, import_pg_core.text)("business_name").notNull(),
  clientName: (0, import_pg_core.text)("client_name").notNull(),
  email: (0, import_pg_core.text)("email").notNull(),
  phone: (0, import_pg_core.text)("phone").notNull(),
  websiteType: (0, import_pg_core.text)("website_type").notNull(),
  requiredPages: (0, import_pg_core.text)("required_pages"),
  referenceWebsite: (0, import_pg_core.text)("reference_website"),
  additionalRequirements: (0, import_pg_core.text)("additional_requirements"),
  district: (0, import_pg_core.text)("district"),
  taluk: (0, import_pg_core.text)("taluk"),
  villageArea: (0, import_pg_core.text)("village_area"),
  createdAt: (0, import_pg_core.timestamp)("created_at").defaultNow()
});
var jobApplications = (0, import_pg_core.pgTable)("job_applications", {
  id: (0, import_pg_core.serial)("id").primaryKey(),
  fullName: (0, import_pg_core.text)("full_name").notNull(),
  email: (0, import_pg_core.text)("email").notNull(),
  phone: (0, import_pg_core.text)("phone").notNull(),
  position: (0, import_pg_core.text)("position").notNull(),
  experience: (0, import_pg_core.text)("experience").notNull(),
  portfolioUrl: (0, import_pg_core.text)("portfolio_url"),
  resumeUrl: (0, import_pg_core.text)("resume_url"),
  coverNote: (0, import_pg_core.text)("cover_note"),
  createdAt: (0, import_pg_core.timestamp)("created_at").defaultNow()
});
var insertContactMessageSchema = (0, import_drizzle_zod.createInsertSchema)(contactMessages).omit({
  id: true,
  createdAt: true
});
var insertWebsiteOrderSchema = (0, import_drizzle_zod.createInsertSchema)(websiteOrders).omit({
  id: true,
  createdAt: true
});
var insertJobApplicationSchema = (0, import_drizzle_zod.createInsertSchema)(jobApplications).omit({
  id: true,
  createdAt: true
});
var qrPlacementSchema = import_zod.z.object({
  x: import_zod.z.number().min(0),
  y: import_zod.z.number().min(0),
  size: import_zod.z.number().min(20).max(300),
  fontSize: import_zod.z.number().min(5).max(24).default(8),
  align: import_zod.z.enum(["left", "center", "right"]).default("center"),
  showCaption: import_zod.z.boolean().default(false),
  captionText: import_zod.z.string().max(40).default("Scan to Verify"),
  pageWidth: import_zod.z.number().positive().optional(),
  pageHeight: import_zod.z.number().positive().optional()
});
var students = (0, import_pg_core.pgTable)(
  "students",
  {
    id: (0, import_pg_core.serial)("id").primaryKey(),
    publicStudentId: (0, import_pg_core.text)("public_student_id").notNull(),
    fullName: (0, import_pg_core.text)("full_name").notNull(),
    normalizedName: (0, import_pg_core.text)("normalized_name").notNull(),
    publicVerificationConsent: (0, import_pg_core.boolean)("public_verification_consent").notNull().default(true),
    createdAt: (0, import_pg_core.timestamp)("created_at").defaultNow().notNull(),
    updatedAt: (0, import_pg_core.timestamp)("updated_at").defaultNow().notNull()
  },
  (table) => [
    (0, import_pg_core.uniqueIndex)("students_public_student_id_idx").on(table.publicStudentId),
    (0, import_pg_core.uniqueIndex)("students_normalized_name_idx").on(table.normalizedName)
  ]
);
var certificates = (0, import_pg_core.pgTable)(
  "certificates",
  {
    id: (0, import_pg_core.serial)("id").primaryKey(),
    studentId: (0, import_pg_core.integer)("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
    certificateId: (0, import_pg_core.text)("certificate_id").notNull(),
    verificationToken: (0, import_pg_core.text)("verification_token").notNull(),
    courseName: (0, import_pg_core.text)("course_name").notNull(),
    programType: (0, import_pg_core.text)("program_type").notNull(),
    startDate: (0, import_pg_core.text)("start_date").notNull(),
    completionDate: (0, import_pg_core.text)("completion_date").notNull(),
    durationDays: (0, import_pg_core.integer)("duration_days").notNull(),
    durationLabel: (0, import_pg_core.text)("duration_label").notNull(),
    issueDate: (0, import_pg_core.text)("issue_date"),
    issuedBy: (0, import_pg_core.text)("issued_by").notNull().default("VY NEXTGEN TECHNOLOGY"),
    verificationUrl: (0, import_pg_core.text)("verification_url").notNull(),
    status: (0, import_pg_core.text)("status").notNull().default("VALID"),
    // VALID | REVOKED
    originalPdfPage: (0, import_pg_core.integer)("original_pdf_page").notNull(),
    sourceFileFingerprint: (0, import_pg_core.text)("source_file_fingerprint").notNull(),
    qrPlacementConfig: (0, import_pg_core.jsonb)("qr_placement_config").$type(),
    createdBy: (0, import_pg_core.text)("created_by").notNull().default("admin"),
    revocationReason: (0, import_pg_core.text)("revocation_reason"),
    createdAt: (0, import_pg_core.timestamp)("created_at").defaultNow().notNull(),
    updatedAt: (0, import_pg_core.timestamp)("updated_at").defaultNow().notNull()
  },
  (table) => [
    (0, import_pg_core.uniqueIndex)("certificates_certificate_id_idx").on(table.certificateId),
    (0, import_pg_core.uniqueIndex)("certificates_verification_token_idx").on(table.verificationToken)
  ]
);
var certificateAuditLogs = (0, import_pg_core.pgTable)("certificate_audit_logs", {
  id: (0, import_pg_core.serial)("id").primaryKey(),
  actor: (0, import_pg_core.text)("actor").notNull(),
  action: (0, import_pg_core.text)("action").notNull(),
  targetType: (0, import_pg_core.text)("target_type").notNull(),
  targetId: (0, import_pg_core.text)("target_id"),
  details: (0, import_pg_core.text)("details"),
  ipAddress: (0, import_pg_core.text)("ip_address"),
  createdAt: (0, import_pg_core.timestamp)("created_at").defaultNow().notNull()
});

// server/db.ts
var { Pool } = import_pg.default;
var pool = process.env.DATABASE_URL ? new Pool({ connectionString: process.env.DATABASE_URL }) : null;
var db = pool ? (0, import_node_postgres.drizzle)(pool, { schema: schema_exports }) : null;

// server/storage.ts
var import_drizzle_orm = require("drizzle-orm");
function normalizeStudentName(name) {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}
function generateVerificationToken() {
  return import_crypto.default.randomBytes(24).toString("base64url");
}
function formatSeqId(prefix, year, seq) {
  return `${prefix}-${year}-${String(seq).padStart(6, "0")}`;
}
function extractIdYear(idValue, fallbackDate) {
  const match = idValue.match(/^VY-(?:STU|CERT)-(\d{4})-/i);
  if (match) {
    const parsed = Number(match[1]);
    if (Number.isInteger(parsed) && parsed >= 2e3 && parsed <= 2100) {
      return parsed;
    }
  }
  return new Date(fallbackDate).getFullYear();
}
var DatabaseStorage = class {
  async createContactMessage(message) {
    if (!db) throw new Error("Database not connected");
    const [newMessage] = await db.insert(contactMessages).values(message).returning();
    return newMessage;
  }
  async createWebsiteOrder(order) {
    if (!db) throw new Error("Database not connected");
    const [newOrder] = await db.insert(websiteOrders).values(order).returning();
    return newOrder;
  }
  async createJobApplication(application) {
    if (!db) throw new Error("Database not connected");
    const [newApp] = await db.insert(jobApplications).values(application).returning();
    return newApp;
  }
  async findOrCreateStudent(fullName, consent = true) {
    if (!db) throw new Error("Database not connected");
    const cleanName = fullName.trim().replace(/\s+/g, " ");
    const normalized = normalizeStudentName(cleanName);
    const existing = await db.select().from(students).where((0, import_drizzle_orm.eq)(students.normalizedName, normalized)).limit(1);
    if (existing.length > 0) {
      return { student: existing[0], isNew: false };
    }
    const year = (/* @__PURE__ */ new Date()).getFullYear();
    const [{ count }] = await db.select({ count: import_drizzle_orm.sql`count(*)::int` }).from(students);
    let seq = (count ?? 0) + 1;
    let publicStudentId = formatSeqId("VY-STU", year, seq);
    for (let attempt = 0; attempt < 20; attempt++) {
      const check = await db.select({ id: students.id }).from(students).where((0, import_drizzle_orm.eq)(students.publicStudentId, publicStudentId)).limit(1);
      if (check.length === 0) break;
      seq += 1;
      publicStudentId = formatSeqId("VY-STU", year, seq);
    }
    const [created] = await db.insert(students).values({
      publicStudentId,
      fullName: cleanName,
      normalizedName: normalized,
      publicVerificationConsent: consent
    }).returning();
    return { student: created, isNew: true };
  }
  async issueCertificatesBatch(items, actor, baseUrl) {
    if (!db) throw new Error("Database not connected");
    const year = (/* @__PURE__ */ new Date()).getFullYear();
    const [{ count }] = await db.select({ count: import_drizzle_orm.sql`count(*)::int` }).from(certificates);
    let certSeq = (count ?? 0) + 1;
    const results = [];
    const cleanBaseUrl = baseUrl.replace(/\/+$/, "");
    for (const item of items) {
      const { student } = await this.findOrCreateStudent(
        item.fullName,
        item.publicVerificationConsent ?? true
      );
      let certificateId = formatSeqId("VY-CERT", year, certSeq);
      for (let attempt = 0; attempt < 20; attempt++) {
        const check = await db.select({ id: certificates.id }).from(certificates).where((0, import_drizzle_orm.eq)(certificates.certificateId, certificateId)).limit(1);
        if (check.length === 0) break;
        certSeq += 1;
        certificateId = formatSeqId("VY-CERT", year, certSeq);
      }
      certSeq += 1;
      const verificationToken = generateVerificationToken();
      const verificationUrl = `${cleanBaseUrl}/verify/${verificationToken}`;
      const [createdCert] = await db.insert(certificates).values({
        studentId: student.id,
        certificateId,
        verificationToken,
        courseName: item.courseName.trim(),
        programType: item.programType.trim() || "Internship Training",
        startDate: item.startDate.trim(),
        completionDate: item.completionDate.trim(),
        durationDays: item.durationDays,
        durationLabel: item.durationLabel,
        issueDate: item.issueDate ? item.issueDate.trim() : null,
        issuedBy: (item.issuedBy || "VY NEXTGEN TECHNOLOGY").trim(),
        verificationUrl,
        status: "VALID",
        originalPdfPage: item.originalPdfPage,
        sourceFileFingerprint: item.sourceFileFingerprint,
        qrPlacementConfig: item.qrPlacementConfig ?? null,
        createdBy: actor
      }).returning();
      results.push({ ...createdCert, student });
    }
    return results;
  }
  async findCertificatesByFingerprint(fingerprint) {
    if (!db) throw new Error("Database not connected");
    const rows = await db.select({ cert: certificates, student: students }).from(certificates).innerJoin(students, (0, import_drizzle_orm.eq)(certificates.studentId, students.id)).where((0, import_drizzle_orm.eq)(certificates.sourceFileFingerprint, fingerprint)).orderBy(certificates.originalPdfPage);
    return rows.map((r) => ({ ...r.cert, student: r.student }));
  }
  async listCertificates(filters) {
    if (!db) throw new Error("Database not connected");
    const conditions = [];
    if (filters?.status && filters.status !== "ALL") {
      conditions.push((0, import_drizzle_orm.eq)(certificates.status, filters.status));
    }
    if (filters?.course && filters.course !== "ALL") {
      conditions.push((0, import_drizzle_orm.ilike)(certificates.courseName, `%${filters.course}%`));
    }
    if (filters?.date) {
      conditions.push(
        (0, import_drizzle_orm.or)(
          (0, import_drizzle_orm.ilike)(certificates.startDate, `%${filters.date}%`),
          (0, import_drizzle_orm.ilike)(certificates.completionDate, `%${filters.date}%`),
          (0, import_drizzle_orm.ilike)(certificates.issueDate, `%${filters.date}%`)
        )
      );
    }
    if (filters?.search) {
      const q = `%${filters.search.trim()}%`;
      conditions.push(
        (0, import_drizzle_orm.or)(
          (0, import_drizzle_orm.ilike)(students.fullName, q),
          (0, import_drizzle_orm.ilike)(students.publicStudentId, q),
          (0, import_drizzle_orm.ilike)(certificates.certificateId, q),
          (0, import_drizzle_orm.ilike)(certificates.courseName, q)
        )
      );
    }
    const rows = await db.select({ cert: certificates, student: students }).from(certificates).innerJoin(students, (0, import_drizzle_orm.eq)(certificates.studentId, students.id)).where(conditions.length > 0 ? (0, import_drizzle_orm.and)(...conditions) : void 0).orderBy((0, import_drizzle_orm.desc)(certificates.createdAt), (0, import_drizzle_orm.desc)(certificates.id));
    return rows.map((r) => ({ ...r.cert, student: r.student }));
  }
  async getCertificateById(id) {
    if (!db) throw new Error("Database not connected");
    const rows = await db.select({ cert: certificates, student: students }).from(certificates).innerJoin(students, (0, import_drizzle_orm.eq)(certificates.studentId, students.id)).where((0, import_drizzle_orm.eq)(certificates.id, id)).limit(1);
    if (rows.length === 0) return void 0;
    return { ...rows[0].cert, student: rows[0].student };
  }
  async getCertificateByToken(token) {
    if (!db) throw new Error("Database not connected");
    const rows = await db.select({ cert: certificates, student: students }).from(certificates).innerJoin(students, (0, import_drizzle_orm.eq)(certificates.studentId, students.id)).where((0, import_drizzle_orm.eq)(certificates.verificationToken, token)).limit(1);
    if (rows.length === 0) return void 0;
    return { ...rows[0].cert, student: rows[0].student };
  }
  async getCertificatesByPublicStudentId(publicStudentId) {
    if (!db) throw new Error("Database not connected");
    const rows = await db.select({ cert: certificates, student: students }).from(certificates).innerJoin(students, (0, import_drizzle_orm.eq)(certificates.studentId, students.id)).where(
      (0, import_drizzle_orm.ilike)(students.publicStudentId, publicStudentId.trim())
    ).orderBy((0, import_drizzle_orm.desc)(certificates.createdAt), (0, import_drizzle_orm.desc)(certificates.id));
    return rows.map((r) => ({ ...r.cert, student: r.student }));
  }
  async updateCertificate(id, updates) {
    if (!db) throw new Error("Database not connected");
    const existing = await this.getCertificateById(id);
    if (!existing) return void 0;
    if (updates.fullName !== void 0 || updates.publicVerificationConsent !== void 0 || updates.publicStudentId !== void 0) {
      const studentPatch = {
        updatedAt: /* @__PURE__ */ new Date()
      };
      if (updates.publicStudentId !== void 0) {
        const nextStudentId = updates.publicStudentId.trim();
        const conflict = await db.select({ id: students.id }).from(students).where(
          (0, import_drizzle_orm.and)(
            (0, import_drizzle_orm.eq)(students.publicStudentId, nextStudentId),
            (0, import_drizzle_orm.ne)(students.id, existing.studentId)
          )
        ).limit(1);
        if (conflict.length > 0) {
          throw new Error(`Student ID "${nextStudentId}" already exists.`);
        }
        studentPatch.publicStudentId = nextStudentId;
      }
      if (updates.fullName !== void 0) {
        const clean = updates.fullName.trim().replace(/\s+/g, " ");
        studentPatch.fullName = clean;
        studentPatch.normalizedName = normalizeStudentName(clean);
      }
      if (updates.publicVerificationConsent !== void 0) {
        studentPatch.publicVerificationConsent = updates.publicVerificationConsent;
      }
      await db.update(students).set(studentPatch).where((0, import_drizzle_orm.eq)(students.id, existing.studentId));
    }
    const certPatch = {
      updatedAt: /* @__PURE__ */ new Date()
    };
    if (updates.certificateId !== void 0) {
      const nextCertId = updates.certificateId.trim();
      const conflict = await db.select({ id: certificates.id }).from(certificates).where(
        (0, import_drizzle_orm.and)(
          (0, import_drizzle_orm.eq)(certificates.certificateId, nextCertId),
          (0, import_drizzle_orm.ne)(certificates.id, id)
        )
      ).limit(1);
      if (conflict.length > 0) {
        throw new Error(`Certificate ID "${nextCertId}" already exists.`);
      }
      certPatch.certificateId = nextCertId;
    }
    if (updates.courseName !== void 0)
      certPatch.courseName = updates.courseName.trim();
    if (updates.programType !== void 0)
      certPatch.programType = updates.programType.trim();
    if (updates.startDate !== void 0)
      certPatch.startDate = updates.startDate.trim();
    if (updates.completionDate !== void 0)
      certPatch.completionDate = updates.completionDate.trim();
    if (updates.durationDays !== void 0)
      certPatch.durationDays = updates.durationDays;
    if (updates.durationLabel !== void 0)
      certPatch.durationLabel = updates.durationLabel;
    if (updates.issueDate !== void 0)
      certPatch.issueDate = updates.issueDate ? updates.issueDate.trim() : null;
    if (updates.qrPlacementConfig !== void 0)
      certPatch.qrPlacementConfig = updates.qrPlacementConfig;
    await db.update(certificates).set(certPatch).where((0, import_drizzle_orm.eq)(certificates.id, id));
    return this.getCertificateById(id);
  }
  async revokeCertificate(id, reason) {
    if (!db) throw new Error("Database not connected");
    await db.update(certificates).set({
      status: "REVOKED",
      revocationReason: reason.trim() || "Revoked by administrator",
      updatedAt: /* @__PURE__ */ new Date()
    }).where((0, import_drizzle_orm.eq)(certificates.id, id));
    return this.getCertificateById(id);
  }
  async restoreCertificate(id) {
    if (!db) throw new Error("Database not connected");
    await db.update(certificates).set({
      status: "VALID",
      revocationReason: null,
      updatedAt: /* @__PURE__ */ new Date()
    }).where((0, import_drizzle_orm.eq)(certificates.id, id));
    return this.getCertificateById(id);
  }
  async deleteCertificate(id) {
    if (!db) throw new Error("Database not connected");
    const existing = await this.getCertificateById(id);
    if (!existing) return void 0;
    await db.delete(certificates).where((0, import_drizzle_orm.eq)(certificates.id, id));
    const remaining = await db.select({ id: certificates.id }).from(certificates).where((0, import_drizzle_orm.eq)(certificates.studentId, existing.studentId)).limit(1);
    if (remaining.length === 0) {
      await db.delete(students).where((0, import_drizzle_orm.eq)(students.id, existing.studentId));
    }
    await this.resequenceIds();
    return existing;
  }
  async resequenceIds() {
    if (!db) throw new Error("Database not connected");
    const allStudents = await db.select().from(students).orderBy((0, import_drizzle_orm.asc)(students.id));
    const stuSeqByYear = {};
    const stuUpdates = [];
    for (const s of allStudents) {
      const yr = extractIdYear(s.publicStudentId, s.createdAt);
      stuSeqByYear[yr] = (stuSeqByYear[yr] ?? 0) + 1;
      const targetId = formatSeqId("VY-STU", yr, stuSeqByYear[yr]);
      if (targetId !== s.publicStudentId) {
        stuUpdates.push({ id: s.id, targetId });
      }
    }
    if (stuUpdates.length > 0) {
      for (const u of stuUpdates) {
        await db.update(students).set({ publicStudentId: `__TMP_STU_${u.id}__`, updatedAt: /* @__PURE__ */ new Date() }).where((0, import_drizzle_orm.eq)(students.id, u.id));
      }
      for (const u of stuUpdates) {
        await db.update(students).set({ publicStudentId: u.targetId, updatedAt: /* @__PURE__ */ new Date() }).where((0, import_drizzle_orm.eq)(students.id, u.id));
      }
    }
    const allCerts = await db.select().from(certificates).orderBy((0, import_drizzle_orm.asc)(certificates.id));
    const certSeqByYear = {};
    const certUpdates = [];
    for (const c of allCerts) {
      const yr = extractIdYear(c.certificateId, c.createdAt);
      certSeqByYear[yr] = (certSeqByYear[yr] ?? 0) + 1;
      const targetId = formatSeqId("VY-CERT", yr, certSeqByYear[yr]);
      if (targetId !== c.certificateId) {
        certUpdates.push({ id: c.id, targetId });
      }
    }
    if (certUpdates.length > 0) {
      for (const u of certUpdates) {
        await db.update(certificates).set({ certificateId: `__TMP_CERT_${u.id}__`, updatedAt: /* @__PURE__ */ new Date() }).where((0, import_drizzle_orm.eq)(certificates.id, u.id));
      }
      for (const u of certUpdates) {
        await db.update(certificates).set({ certificateId: u.targetId, updatedAt: /* @__PURE__ */ new Date() }).where((0, import_drizzle_orm.eq)(certificates.id, u.id));
      }
    }
  }
  async deleteAllCertificates() {
    if (!db) throw new Error("Database not connected");
    const deletedCerts = await db.delete(certificates).returning({ id: certificates.id });
    const deletedStuds = await db.delete(students).returning({ id: students.id });
    return {
      deletedCertificates: deletedCerts.length,
      deletedStudents: deletedStuds.length
    };
  }
  async createAuditLog(entry) {
    if (!db) throw new Error("Database not connected");
    const [log] = await db.insert(certificateAuditLogs).values(entry).returning();
    return log;
  }
  async listAuditLogs(limit = 100) {
    if (!db) throw new Error("Database not connected");
    return db.select().from(certificateAuditLogs).orderBy((0, import_drizzle_orm.desc)(certificateAuditLogs.createdAt)).limit(limit);
  }
};
var MemStorage = class {
  contactMessages = [];
  websiteOrders = [];
  jobApplications = [];
  currentContactId = 1;
  currentOrderId = 1;
  currentApplicationId = 1;
  studentsList = [];
  certificatesList = [];
  auditLogsList = [];
  nextStudentId = 1;
  nextCertId = 1;
  nextAuditId = 1;
  devStoreFile = null;
  constructor() {
    if (process.env.NODE_ENV !== "production") {
      try {
        const dir = import_path.default.resolve(process.cwd(), ".data");
        this.devStoreFile = import_path.default.join(dir, "vy-certify-dev.json");
        if (import_fs.default.existsSync(this.devStoreFile)) {
          const raw = import_fs.default.readFileSync(this.devStoreFile, "utf-8");
          const parsed = JSON.parse(raw);
          this.studentsList = (parsed.students || []).map((s) => ({
            ...s,
            createdAt: new Date(s.createdAt),
            updatedAt: new Date(s.updatedAt)
          }));
          this.certificatesList = (parsed.certificates || []).map((c) => ({
            ...c,
            createdAt: new Date(c.createdAt),
            updatedAt: new Date(c.updatedAt)
          }));
          this.auditLogsList = (parsed.auditLogs || []).map((a) => ({
            ...a,
            createdAt: new Date(a.createdAt)
          }));
          this.nextStudentId = parsed.nextStudentId || 1;
          this.nextCertId = parsed.nextCertId || 1;
          this.nextAuditId = parsed.nextAuditId || 1;
        }
      } catch (err) {
        console.warn("[MemStorage] Could not load dev snapshot:", err);
      }
    }
  }
  persistDevSnapshot() {
    if (!this.devStoreFile) return;
    try {
      const dir = import_path.default.dirname(this.devStoreFile);
      if (!import_fs.default.existsSync(dir)) {
        import_fs.default.mkdirSync(dir, { recursive: true });
      }
      const snapshot = {
        students: this.studentsList,
        certificates: this.certificatesList,
        auditLogs: this.auditLogsList,
        nextStudentId: this.nextStudentId,
        nextCertId: this.nextCertId,
        nextAuditId: this.nextAuditId
      };
      import_fs.default.writeFileSync(this.devStoreFile, JSON.stringify(snapshot, null, 2));
    } catch (err) {
      console.warn("[MemStorage] Could not persist dev snapshot:", err);
    }
  }
  async createContactMessage(message) {
    const newMsg = {
      id: this.currentContactId++,
      ...message,
      createdAt: /* @__PURE__ */ new Date()
    };
    this.contactMessages.push(newMsg);
    return newMsg;
  }
  async createWebsiteOrder(order) {
    const newOrder = {
      id: this.currentOrderId++,
      businessName: order.businessName,
      clientName: order.clientName,
      email: order.email,
      phone: order.phone,
      websiteType: order.websiteType,
      requiredPages: order.requiredPages ?? null,
      referenceWebsite: order.referenceWebsite ?? null,
      additionalRequirements: order.additionalRequirements ?? null,
      district: order.district ?? null,
      taluk: order.taluk ?? null,
      villageArea: order.villageArea ?? null,
      createdAt: /* @__PURE__ */ new Date()
    };
    this.websiteOrders.push(newOrder);
    return newOrder;
  }
  async createJobApplication(application) {
    const newApp = {
      id: this.currentApplicationId++,
      fullName: application.fullName,
      email: application.email,
      phone: application.phone,
      position: application.position,
      experience: application.experience,
      portfolioUrl: application.portfolioUrl ?? null,
      resumeUrl: application.resumeUrl ?? null,
      coverNote: application.coverNote ?? null,
      createdAt: /* @__PURE__ */ new Date()
    };
    this.jobApplications.push(newApp);
    return newApp;
  }
  async findOrCreateStudent(fullName, consent = true) {
    const cleanName = fullName.trim().replace(/\s+/g, " ");
    const normalized = normalizeStudentName(cleanName);
    const existing = this.studentsList.find(
      (s) => s.normalizedName === normalized
    );
    if (existing) {
      return { student: existing, isNew: false };
    }
    const year = (/* @__PURE__ */ new Date()).getFullYear();
    let seq = this.studentsList.length + 1;
    let publicStudentId = formatSeqId("VY-STU", year, seq);
    while (this.studentsList.some((s) => s.publicStudentId === publicStudentId)) {
      seq += 1;
      publicStudentId = formatSeqId("VY-STU", year, seq);
    }
    const now = /* @__PURE__ */ new Date();
    const student = {
      id: this.nextStudentId++,
      publicStudentId,
      fullName: cleanName,
      normalizedName: normalized,
      publicVerificationConsent: consent,
      createdAt: now,
      updatedAt: now
    };
    this.studentsList.push(student);
    this.persistDevSnapshot();
    return { student, isNew: true };
  }
  async issueCertificatesBatch(items, actor, baseUrl) {
    const year = (/* @__PURE__ */ new Date()).getFullYear();
    const cleanBaseUrl = baseUrl.replace(/\/+$/, "");
    const results = [];
    for (const item of items) {
      const { student } = await this.findOrCreateStudent(
        item.fullName,
        item.publicVerificationConsent ?? true
      );
      let seq = this.certificatesList.length + 1;
      let certificateId = formatSeqId("VY-CERT", year, seq);
      while (this.certificatesList.some((c) => c.certificateId === certificateId)) {
        seq += 1;
        certificateId = formatSeqId("VY-CERT", year, seq);
      }
      const verificationToken = generateVerificationToken();
      const verificationUrl = `${cleanBaseUrl}/verify/${verificationToken}`;
      const now = /* @__PURE__ */ new Date();
      const cert = {
        id: this.nextCertId++,
        studentId: student.id,
        certificateId,
        verificationToken,
        courseName: item.courseName.trim(),
        programType: item.programType.trim() || "Internship Training",
        startDate: item.startDate.trim(),
        completionDate: item.completionDate.trim(),
        durationDays: item.durationDays,
        durationLabel: item.durationLabel,
        issueDate: item.issueDate ? item.issueDate.trim() : null,
        issuedBy: (item.issuedBy || "VY NEXTGEN TECHNOLOGY").trim(),
        verificationUrl,
        status: "VALID",
        originalPdfPage: item.originalPdfPage,
        sourceFileFingerprint: item.sourceFileFingerprint,
        qrPlacementConfig: item.qrPlacementConfig ?? null,
        createdBy: actor,
        revocationReason: null,
        createdAt: now,
        updatedAt: now
      };
      this.certificatesList.push(cert);
      results.push({ ...cert, student });
    }
    this.persistDevSnapshot();
    return results;
  }
  attachStudent(cert) {
    const student = this.studentsList.find((s) => s.id === cert.studentId);
    return { ...cert, student };
  }
  async findCertificatesByFingerprint(fingerprint) {
    return this.certificatesList.filter((c) => c.sourceFileFingerprint === fingerprint).sort((a, b) => a.originalPdfPage - b.originalPdfPage).map((c) => this.attachStudent(c));
  }
  async listCertificates(filters) {
    let list = this.certificatesList.map((c) => this.attachStudent(c));
    if (filters?.status && filters.status !== "ALL") {
      list = list.filter((c) => c.status === filters.status);
    }
    if (filters?.course && filters.course !== "ALL") {
      const q = filters.course.toLowerCase();
      list = list.filter((c) => c.courseName.toLowerCase().includes(q));
    }
    if (filters?.date) {
      const q = filters.date.toLowerCase();
      list = list.filter(
        (c) => c.startDate.toLowerCase().includes(q) || c.completionDate.toLowerCase().includes(q) || (c.issueDate || "").toLowerCase().includes(q)
      );
    }
    if (filters?.search) {
      const q = filters.search.trim().toLowerCase();
      list = list.filter(
        (c) => c.student.fullName.toLowerCase().includes(q) || c.student.publicStudentId.toLowerCase().includes(q) || c.certificateId.toLowerCase().includes(q) || c.courseName.toLowerCase().includes(q)
      );
    }
    return list.sort((a, b) => {
      const diff = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      return diff !== 0 ? diff : b.id - a.id;
    });
  }
  async getCertificateById(id) {
    const cert = this.certificatesList.find((c) => c.id === id);
    return cert ? this.attachStudent(cert) : void 0;
  }
  async getCertificateByToken(token) {
    const cert = this.certificatesList.find(
      (c) => c.verificationToken === token
    );
    return cert ? this.attachStudent(cert) : void 0;
  }
  async getCertificatesByPublicStudentId(publicStudentId) {
    const target = publicStudentId.trim().toLowerCase();
    const matchingStudents = this.studentsList.filter((s) => s.publicStudentId.toLowerCase() === target).map((s) => s.id);
    return this.certificatesList.filter((c) => matchingStudents.includes(c.studentId)).map((c) => this.attachStudent(c)).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }
  async updateCertificate(id, updates) {
    const cert = this.certificatesList.find((c) => c.id === id);
    if (!cert) return void 0;
    const student = this.studentsList.find((s) => s.id === cert.studentId);
    if (updates.publicStudentId !== void 0 && student) {
      const nextStudentId = updates.publicStudentId.trim();
      const conflict = this.studentsList.some(
        (s) => s.publicStudentId === nextStudentId && s.id !== student.id
      );
      if (conflict) {
        throw new Error(`Student ID "${nextStudentId}" already exists.`);
      }
      student.publicStudentId = nextStudentId;
      student.updatedAt = /* @__PURE__ */ new Date();
    }
    if (updates.certificateId !== void 0) {
      const nextCertId = updates.certificateId.trim();
      const conflict = this.certificatesList.some(
        (c) => c.certificateId === nextCertId && c.id !== cert.id
      );
      if (conflict) {
        throw new Error(`Certificate ID "${nextCertId}" already exists.`);
      }
      cert.certificateId = nextCertId;
    }
    if (student) {
      if (updates.fullName !== void 0) {
        const clean = updates.fullName.trim().replace(/\s+/g, " ");
        student.fullName = clean;
        student.normalizedName = normalizeStudentName(clean);
      }
      if (updates.publicVerificationConsent !== void 0) {
        student.publicVerificationConsent = updates.publicVerificationConsent;
      }
      student.updatedAt = /* @__PURE__ */ new Date();
    }
    if (updates.courseName !== void 0)
      cert.courseName = updates.courseName.trim();
    if (updates.programType !== void 0)
      cert.programType = updates.programType.trim();
    if (updates.startDate !== void 0)
      cert.startDate = updates.startDate.trim();
    if (updates.completionDate !== void 0)
      cert.completionDate = updates.completionDate.trim();
    if (updates.durationDays !== void 0)
      cert.durationDays = updates.durationDays;
    if (updates.durationLabel !== void 0)
      cert.durationLabel = updates.durationLabel;
    if (updates.issueDate !== void 0)
      cert.issueDate = updates.issueDate ? updates.issueDate.trim() : null;
    if (updates.qrPlacementConfig !== void 0)
      cert.qrPlacementConfig = updates.qrPlacementConfig;
    cert.updatedAt = /* @__PURE__ */ new Date();
    this.persistDevSnapshot();
    return this.attachStudent(cert);
  }
  async revokeCertificate(id, reason) {
    const cert = this.certificatesList.find((c) => c.id === id);
    if (!cert) return void 0;
    cert.status = "REVOKED";
    cert.revocationReason = reason.trim() || "Revoked by administrator";
    cert.updatedAt = /* @__PURE__ */ new Date();
    this.persistDevSnapshot();
    return this.attachStudent(cert);
  }
  async restoreCertificate(id) {
    const cert = this.certificatesList.find((c) => c.id === id);
    if (!cert) return void 0;
    cert.status = "VALID";
    cert.revocationReason = null;
    cert.updatedAt = /* @__PURE__ */ new Date();
    this.persistDevSnapshot();
    return this.attachStudent(cert);
  }
  async deleteCertificate(id) {
    const idx = this.certificatesList.findIndex((c) => c.id === id);
    if (idx === -1) return void 0;
    const cert = this.certificatesList[idx];
    const attached = this.attachStudent(cert);
    this.certificatesList.splice(idx, 1);
    const hasOtherCerts = this.certificatesList.some(
      (c) => c.studentId === cert.studentId
    );
    if (!hasOtherCerts) {
      this.studentsList = this.studentsList.filter(
        (s) => s.id !== cert.studentId
      );
    }
    this.resequenceIds();
    this.persistDevSnapshot();
    return attached;
  }
  resequenceIds() {
    const stuSeqByYear = {};
    const sortedStudents = [...this.studentsList].sort((a, b) => a.id - b.id);
    for (const s of sortedStudents) {
      const yr = extractIdYear(s.publicStudentId, s.createdAt);
      stuSeqByYear[yr] = (stuSeqByYear[yr] ?? 0) + 1;
      s.publicStudentId = formatSeqId("VY-STU", yr, stuSeqByYear[yr]);
      s.updatedAt = /* @__PURE__ */ new Date();
    }
    const certSeqByYear = {};
    const sortedCerts = [...this.certificatesList].sort((a, b) => a.id - b.id);
    for (const c of sortedCerts) {
      const yr = extractIdYear(c.certificateId, c.createdAt);
      certSeqByYear[yr] = (certSeqByYear[yr] ?? 0) + 1;
      c.certificateId = formatSeqId("VY-CERT", yr, certSeqByYear[yr]);
      c.updatedAt = /* @__PURE__ */ new Date();
    }
  }
  async deleteAllCertificates() {
    const deletedCertificates = this.certificatesList.length;
    const deletedStudents = this.studentsList.length;
    this.certificatesList = [];
    this.studentsList = [];
    this.nextCertId = 1;
    this.nextStudentId = 1;
    this.persistDevSnapshot();
    return { deletedCertificates, deletedStudents };
  }
  async createAuditLog(entry) {
    const log = {
      id: this.nextAuditId++,
      actor: entry.actor,
      action: entry.action,
      targetType: entry.targetType,
      targetId: entry.targetId ?? null,
      details: entry.details ?? null,
      ipAddress: entry.ipAddress ?? null,
      createdAt: /* @__PURE__ */ new Date()
    };
    this.auditLogsList.unshift(log);
    this.persistDevSnapshot();
    return log;
  }
  async listAuditLogs(limit = 100) {
    return this.auditLogsList.slice(0, limit);
  }
};
var storage = db ? new DatabaseStorage() : new MemStorage();

// shared/routes.ts
var import_zod2 = require("zod");
var errorSchemas = {
  validation: import_zod2.z.object({
    message: import_zod2.z.string(),
    field: import_zod2.z.string().optional()
  }),
  internal: import_zod2.z.object({
    message: import_zod2.z.string()
  })
};
var api = {
  contact: {
    submit: {
      method: "POST",
      path: "/api/contact",
      input: insertContactMessageSchema,
      responses: {
        201: import_zod2.z.custom(),
        400: errorSchemas.validation,
        500: errorSchemas.internal
      }
    }
  },
  orders: {
    submit: {
      method: "POST",
      path: "/api/orders",
      input: insertWebsiteOrderSchema,
      responses: {
        201: import_zod2.z.custom(),
        400: errorSchemas.validation,
        500: errorSchemas.internal
      }
    }
  },
  careers: {
    apply: {
      method: "POST",
      path: "/api/careers",
      input: insertJobApplicationSchema,
      responses: {
        201: import_zod2.z.custom(),
        400: errorSchemas.validation,
        500: errorSchemas.internal
      }
    }
  }
};

// server/routes.ts
var import_zod4 = require("zod");

// server/mailer.ts
var import_nodemailer = __toESM(require("nodemailer"), 1);
var COMPANY_NOTIFICATION_EMAIL = "vynextgentechnology@gmail.com";
function getTransporter() {
  const emailUser = process.env.EMAIL_USER || process.env.GMAIL_USER;
  const emailPass = process.env.EMAIL_PASS || process.env.GMAIL_APP_PASSWORD;
  if (!emailUser || !emailPass) {
    return null;
  }
  if (process.env.SMTP_HOST) {
    return import_nodemailer.default.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || "587", 10),
      secure: process.env.SMTP_SECURE === "true",
      auth: {
        user: emailUser,
        pass: emailPass
      }
    });
  }
  return import_nodemailer.default.createTransport({
    service: "gmail",
    auth: {
      user: emailUser,
      pass: emailPass
    }
  });
}
async function sendEnquiryNotification(order) {
  const formattedTime = (/* @__PURE__ */ new Date()).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
  const cleanPhone = (order.phone || "").replace(/[^0-9]/g, "");
  const subject = `\u{1F680} New Project Enquiry: ${order.businessName || order.clientName} - ${order.websiteType}`;
  const htmlContent = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 20px; color: #1e293b; }
          .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 4px 12px rgba(0,0,0,0.05); }
          .header { background: linear-gradient(135deg, #041d57 0%, #1e40af 100%); padding: 24px; color: #ffffff; text-align: center; }
          .header h1 { margin: 0; font-size: 20px; font-weight: 800; letter-spacing: -0.5px; }
          .header p { margin: 6px 0 0 0; font-size: 13px; color: #93c5fd; }
          .body { padding: 24px; }
          .badge { display: inline-block; padding: 4px 12px; background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; border-radius: 9999px; font-size: 12px; font-weight: 700; margin-bottom: 16px; }
          table { width: 100%; border-collapse: collapse; margin-top: 10px; }
          td { padding: 10px 12px; border-bottom: 1px solid #f1f5f9; font-size: 14px; }
          td.label { width: 35%; font-weight: 600; color: #64748b; background-color: #f8fafc; }
          td.value { width: 65%; color: #0f172a; font-weight: 500; }
          .actions { margin-top: 24px; padding-top: 20px; border-top: 1px solid #e2e8f0; display: flex; gap: 12px; text-align: center; }
          .btn { display: inline-block; padding: 10px 20px; border-radius: 8px; text-decoration: none; font-size: 13px; font-weight: 700; margin-right: 8px; }
          .btn-primary { background: #2563eb; color: #ffffff !important; }
          .btn-whatsapp { background: #10b981; color: #ffffff !important; }
          .footer { background: #f8fafc; padding: 16px 24px; text-align: center; font-size: 12px; color: #94a3b8; border-top: 1px solid #e2e8f0; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>VY NextGen Technologies</h1>
            <p>New Client Project Enquiry Received</p>
          </div>
          <div class="body">
            <span class="badge">Lead Status: New Submission</span>
            <p style="font-size: 14px; line-height: 1.5; color: #334155; margin-top: 0;">
              A customer has just submitted their project requirements via the website enquiry form.
            </p>

            <table>
              <tr>
                <td class="label">Contact Person</td>
                <td class="value"><strong>${order.clientName}</strong></td>
              </tr>
              <tr>
                <td class="label">Company / Business</td>
                <td class="value">${order.businessName || "Not Provided"}</td>
              </tr>
              <tr>
                <td class="label">Email Address</td>
                <td class="value"><a href="mailto:${order.email}" style="color: #2563eb;">${order.email}</a></td>
              </tr>
              <tr>
                <td class="label">Phone / WhatsApp</td>
                <td class="value"><a href="tel:${order.phone}" style="color: #2563eb;">${order.phone}</a></td>
              </tr>
              <tr>
                <td class="label">Service Category</td>
                <td class="value"><strong style="color: #0284c7;">${order.websiteType}</strong></td>
              </tr>
              <tr>
                <td class="label">Pages / Modules</td>
                <td class="value">${order.requiredPages || "Standard"}</td>
              </tr>
              <tr>
                <td class="label">Reference Website</td>
                <td class="value">${order.referenceWebsite ? `<a href="${order.referenceWebsite}" target="_blank" style="color: #2563eb;">${order.referenceWebsite}</a>` : "None"}</td>
              </tr>
              <tr>
                <td class="label">City / Location</td>
                <td class="value">${order.district || "Not Specified"}</td>
              </tr>
              <tr>
                <td class="label">Description / Features</td>
                <td class="value" style="white-space: pre-wrap;">${order.additionalRequirements || "None provided"}</td>
              </tr>
              <tr>
                <td class="label">Received At</td>
                <td class="value">${formattedTime} (IST)</td>
              </tr>
            </table>

            <div class="actions">
              <a href="tel:${order.phone}" class="btn btn-primary">Call Client</a>
              ${cleanPhone ? `<a href="https://wa.me/${cleanPhone}" class="btn btn-whatsapp">WhatsApp Client</a>` : ""}
              <a href="mailto:${order.email}?subject=${encodeURIComponent("Re: Your Enquiry with VY NextGen Technologies")}" class="btn btn-primary" style="background:#475569;">Reply by Email</a>
            </div>
          </div>
          <div class="footer">
            Delivered directly to <strong>${COMPANY_NOTIFICATION_EMAIL}</strong> \u2022 VY NextGen Technologies Lead Dispatcher
          </div>
        </div>
      </body>
    </html>
  `;
  const textContent = `
===================================================================
NEW PROJECT ENQUIRY - VY NEXTGEN TECHNOLOGIES
===================================================================
Client Name:      ${order.clientName}
Company Name:     ${order.businessName || "N/A"}
Email Address:    ${order.email}
Phone / WhatsApp: ${order.phone}
Service Category: ${order.websiteType}
Pages / Scope:    ${order.requiredPages || "Standard"}
Reference URL:    ${order.referenceWebsite || "None"}
City / Location:  ${order.district || "Not specified"}
Requirements:     ${order.additionalRequirements || "None"}
Received At:      ${formattedTime} IST
===================================================================
  `.trim();
  console.log("\n" + textContent + "\n");
  const transporter = getTransporter();
  if (!transporter) {
    const warning = `[Email Dispatch] Live email dispatch paused: EMAIL_USER / EMAIL_PASS not set in .env. Enquiry details safely logged above for ${COMPANY_NOTIFICATION_EMAIL}.`;
    console.log(warning);
    return { success: false, message: warning };
  }
  try {
    const info = await transporter.sendMail({
      from: `"VY NextGen Lead Desk" <${process.env.EMAIL_USER || process.env.GMAIL_USER}>`,
      to: COMPANY_NOTIFICATION_EMAIL,
      replyTo: order.email,
      subject,
      text: textContent,
      html: htmlContent
    });
    console.log(`[Email Dispatch] Successfully sent enquiry email to ${COMPANY_NOTIFICATION_EMAIL}! Message ID: ${info.messageId}`);
    return { success: true, message: `Email delivered to ${COMPANY_NOTIFICATION_EMAIL}` };
  } catch (error) {
    console.error(`[Email Dispatch] Error sending email to ${COMPANY_NOTIFICATION_EMAIL}:`, error.message);
    return { success: false, message: error.message };
  }
}
async function sendContactNotification(message) {
  const formattedTime = (/* @__PURE__ */ new Date()).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
  const subject = `\u{1F4EC} New Contact Inquiry from ${message.name}`;
  const textContent = `
===================================================================
NEW CONTACT INQUIRY - VY NEXTGEN TECHNOLOGIES
===================================================================
Name:       ${message.name}
Email:      ${message.email}
Phone:      ${message.phone || "N/A"}
Message:    ${message.message}
Received:   ${formattedTime} IST
===================================================================
  `.trim();
  console.log("\n" + textContent + "\n");
  const transporter = getTransporter();
  if (!transporter) {
    return { success: false, message: "SMTP credentials not configured" };
  }
  try {
    const htmlContent = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
        <h2 style="color: #041d57;">New Contact Inquiry</h2>
        <p><strong>Name:</strong> ${message.name}</p>
        <p><strong>Email:</strong> <a href="mailto:${message.email}">${message.email}</a></p>
        <p><strong>Phone:</strong> ${message.phone || "N/A"}</p>
        <p><strong>Message:</strong></p>
        <blockquote style="background: #f8fafc; padding: 12px; border-left: 4px solid #2563eb; margin: 0;">${message.message}</blockquote>
        <p style="color: #64748b; font-size: 12px; margin-top: 20px;">Delivered to ${COMPANY_NOTIFICATION_EMAIL} at ${formattedTime}</p>
      </div>
    `;
    await transporter.sendMail({
      from: `"VY NextGen Contact Desk" <${process.env.EMAIL_USER || process.env.GMAIL_USER}>`,
      to: COMPANY_NOTIFICATION_EMAIL,
      replyTo: message.email,
      subject,
      text: textContent,
      html: htmlContent
    });
    console.log(`[Email Dispatch] Successfully sent contact inquiry to ${COMPANY_NOTIFICATION_EMAIL}`);
    return { success: true, message: `Email delivered to ${COMPANY_NOTIFICATION_EMAIL}` };
  } catch (error) {
    console.error(`[Email Dispatch] Error sending contact email:`, error.message);
    return { success: false, message: error.message };
  }
}
async function sendCareerApplicationNotification(app2) {
  const formattedTime = (/* @__PURE__ */ new Date()).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
  const cleanPhone = (app2.phone || "").replace(/[^0-9]/g, "");
  const subject = `\u{1F4BC} New Job Application: ${app2.fullName} - ${app2.position}`;
  const htmlContent = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 20px; color: #1e293b; }
          .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 4px 12px rgba(0,0,0,0.05); }
          .header { background: linear-gradient(135deg, #041d57 0%, #1e40af 100%); padding: 24px; color: #ffffff; text-align: center; }
          .header h1 { margin: 0; font-size: 20px; font-weight: 800; letter-spacing: -0.5px; }
          .header p { margin: 6px 0 0 0; font-size: 13px; color: #93c5fd; }
          .body { padding: 24px; }
          .badge { display: inline-block; padding: 4px 12px; background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; border-radius: 9999px; font-size: 12px; font-weight: 700; margin-bottom: 16px; }
          table { width: 100%; border-collapse: collapse; margin-top: 10px; }
          td { padding: 10px 12px; border-bottom: 1px solid #f1f5f9; font-size: 14px; }
          td.label { width: 35%; font-weight: 600; color: #64748b; background-color: #f8fafc; }
          td.value { width: 65%; color: #0f172a; font-weight: 500; }
          .actions { margin-top: 24px; padding-top: 20px; border-top: 1px solid #e2e8f0; display: flex; gap: 12px; text-align: center; flex-wrap: wrap; }
          .btn { display: inline-block; padding: 10px 18px; border-radius: 8px; text-decoration: none; font-size: 13px; font-weight: 700; margin-right: 8px; }
          .btn-primary { background: #2563eb; color: #ffffff !important; }
          .btn-whatsapp { background: #10b981; color: #ffffff !important; }
          .footer { background: #f8fafc; padding: 16px 24px; text-align: center; font-size: 12px; color: #94a3b8; border-top: 1px solid #e2e8f0; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>VY NextGen Technologies</h1>
            <p>Talent Acquisition & Careers Portal</p>
          </div>
          <div class="body">
            <span class="badge">Candidate Status: Application Submitted</span>
            <h2 style="font-size: 18px; color: #0f172a; margin-top: 4px;">Candidate: ${app2.fullName}</h2>
            <p style="font-size: 14px; color: #475569; margin-top: 0;">Applied for: <strong style="color: #2563eb;">${app2.position}</strong></p>

            <table>
              <tr>
                <td class="label">Candidate Name</td>
                <td class="value"><strong>${app2.fullName}</strong></td>
              </tr>
              <tr>
                <td class="label">Position</td>
                <td class="value"><strong style="color: #0284c7;">${app2.position}</strong></td>
              </tr>
              <tr>
                <td class="label">Experience Level</td>
                <td class="value">${app2.experience}</td>
              </tr>
              <tr>
                <td class="label">Email Address</td>
                <td class="value"><a href="mailto:${app2.email}" style="color: #2563eb;">${app2.email}</a></td>
              </tr>
              <tr>
                <td class="label">Phone / WhatsApp</td>
                <td class="value"><a href="tel:${app2.phone}" style="color: #2563eb;">${app2.phone}</a></td>
              </tr>
              <tr>
                <td class="label">LinkedIn / GitHub</td>
                <td class="value">${app2.portfolioUrl ? `<a href="${app2.portfolioUrl}" target="_blank" style="color: #2563eb;">${app2.portfolioUrl}</a>` : "Not provided"}</td>
              </tr>
              <tr>
                <td class="label">Resume Link</td>
                <td class="value">${app2.resumeUrl ? `<a href="${app2.resumeUrl}" target="_blank" style="color: #2563eb; font-weight: bold;">View / Download Resume</a>` : "Not provided"}</td>
              </tr>
              <tr>
                <td class="label">Cover Note / Intro</td>
                <td class="value" style="white-space: pre-wrap;">${app2.coverNote || "None provided"}</td>
              </tr>
              <tr>
                <td class="label">Applied At</td>
                <td class="value">${formattedTime} (IST)</td>
              </tr>
            </table>

            <div class="actions">
              <a href="tel:${app2.phone}" class="btn btn-primary">Call Candidate</a>
              ${cleanPhone ? `<a href="https://wa.me/${cleanPhone}" class="btn btn-whatsapp">WhatsApp Candidate</a>` : ""}
              <a href="mailto:${app2.email}?subject=${encodeURIComponent(`Application at VY NextGen Technologies - ${app2.position}`)}" class="btn btn-primary" style="background:#475569;">Email Candidate</a>
            </div>
          </div>
          <div class="footer">
            Delivered directly to <strong>${COMPANY_NOTIFICATION_EMAIL}</strong> \u2022 VY NextGen Recruitment Desk
          </div>
        </div>
      </body>
    </html>
  `;
  const textContent = `
===================================================================
NEW JOB APPLICATION - VY NEXTGEN TECHNOLOGIES
===================================================================
Candidate Name:   ${app2.fullName}
Position:         ${app2.position}
Experience:       ${app2.experience}
Email Address:    ${app2.email}
Phone / WhatsApp: ${app2.phone}
LinkedIn / Port:  ${app2.portfolioUrl || "None"}
Resume URL:       ${app2.resumeUrl || "None"}
Cover Note:       ${app2.coverNote || "None"}
Received At:      ${formattedTime} IST
===================================================================
  `.trim();
  console.log("\n" + textContent + "\n");
  const transporter = getTransporter();
  if (!transporter) {
    const warning = `[Careers Mailer] Live email dispatch paused: EMAIL_USER / EMAIL_PASS not set. Application details logged above for ${COMPANY_NOTIFICATION_EMAIL}.`;
    console.log(warning);
    return { success: false, message: warning };
  }
  try {
    const info = await transporter.sendMail({
      from: `"VY NextGen Careers Desk" <${process.env.EMAIL_USER || process.env.GMAIL_USER}>`,
      to: COMPANY_NOTIFICATION_EMAIL,
      replyTo: app2.email,
      subject,
      text: textContent,
      html: htmlContent
    });
    console.log(`[Careers Mailer] Successfully sent application email to ${COMPANY_NOTIFICATION_EMAIL}! Message ID: ${info.messageId}`);
    return { success: true, message: `Application delivered to ${COMPANY_NOTIFICATION_EMAIL}` };
  } catch (error) {
    console.error(`[Careers Mailer] Error sending application email:`, error.message);
    return { success: false, message: error.message };
  }
}

// server/certify/routes.ts
var import_zod3 = require("zod");
var import_qrcode = __toESM(require("qrcode"), 1);

// server/certify/auth.ts
var import_crypto2 = __toESM(require("crypto"), 1);
var import_express_rate_limit = require("express-rate-limit");
var import_supabase_js = require("@supabase/supabase-js");
var COOKIE_NAME = "vy_admin_session";
var SESSION_TTL_MS = 12 * 60 * 60 * 1e3;
var DEV_EPHEMERAL_SECRET = import_crypto2.default.randomBytes(32).toString("hex");
function getSessionSecret() {
  return process.env.SESSION_SECRET || DEV_EPHEMERAL_SECRET;
}
var cachedSupabaseServer = null;
function isSupabaseAuthConfigured() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  return Boolean(url && url.trim() && key && key.trim());
}
function getSupabaseServerClient() {
  if (!isSupabaseAuthConfigured()) return null;
  if (!cachedSupabaseServer) {
    const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL).trim();
    const key = (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY).trim();
    cachedSupabaseServer = (0, import_supabase_js.createClient)(url, key, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
  }
  return cachedSupabaseServer;
}
function isAdminConfigured() {
  return isSupabaseAuthConfigured() || Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length > 0);
}
function getAdminUsername() {
  return (process.env.ADMIN_USERNAME || "admin").trim();
}
function timingSafeEqualStr(a, b) {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    import_crypto2.default.timingSafeEqual(bufA, bufA);
    return false;
  }
  return import_crypto2.default.timingSafeEqual(bufA, bufB);
}
function verifyAdminCredentials(username, password) {
  if (!process.env.ADMIN_PASSWORD || !process.env.ADMIN_PASSWORD.trim()) return false;
  const expectedUser = getAdminUsername();
  const expectedPass = process.env.ADMIN_PASSWORD.trim();
  return timingSafeEqualStr(username.trim(), expectedUser) && timingSafeEqualStr(password, expectedPass);
}
function createSessionToken(username) {
  const payload = {
    sub: username,
    exp: Date.now() + SESSION_TTL_MS
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = import_crypto2.default.createHmac("sha256", getSessionSecret()).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}
function verifySessionToken(token) {
  if (!token || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;
  const expectedSig = import_crypto2.default.createHmac("sha256", getSessionSecret()).update(encoded).digest("base64url");
  if (!timingSafeEqualStr(sig, expectedSig)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (!payload.sub || typeof payload.exp !== "number" || Date.now() > payload.exp) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}
function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    cookies[key] = val;
  }
  return cookies;
}
async function verifySupabaseBearerAdmin(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  const jwt = authHeader.slice("Bearer ".length).trim();
  if (!jwt) return null;
  const supabase = getSupabaseServerClient();
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getUser(jwt);
  if (error || !data?.user) return null;
  const role = data.user.app_metadata?.role;
  const allowlistedEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const userEmail = data.user.email?.toLowerCase();
  if (role === "admin" || allowlistedEmail && userEmail === allowlistedEmail) {
    return data.user.email || data.user.id;
  }
  return null;
}
async function getAuthenticatedAdmin(req) {
  if (isSupabaseAuthConfigured()) {
    const supaAdmin = await verifySupabaseBearerAdmin(req);
    if (supaAdmin) return supaAdmin;
  }
  const cookies = parseCookies(req.headers.cookie);
  const payload = verifySessionToken(cookies[COOKIE_NAME]);
  return payload ? payload.sub : null;
}
function setAdminSessionCookie(res, username) {
  const token = createSessionToken(username);
  const isProd = process.env.NODE_ENV === "production";
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    maxAge: SESSION_TTL_MS,
    path: "/"
  });
}
function clearAdminSessionCookie(res) {
  res.clearCookie(COOKIE_NAME, { path: "/" });
}
async function requireAdmin(req, res, next) {
  try {
    const adminUser = await getAuthenticatedAdmin(req);
    if (!adminUser) {
      return res.status(401).json({ message: "Unauthorized. Administrator login required." });
    }
    req.adminUser = adminUser;
    next();
  } catch {
    return res.status(401).json({ message: "Unauthorized. Invalid or expired session." });
  }
}
var loginRateLimiter = (0, import_express_rate_limit.rateLimit)({
  windowMs: 15 * 60 * 1e3,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many login attempts. Please try again later." }
});
var verifyRateLimiter = (0, import_express_rate_limit.rateLimit)({
  windowMs: 60 * 1e3,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many verification requests. Please wait a moment and try again." }
});

// server/certify/routes.ts
var OFFICIAL_WEBSITE = "https://vynextgentechnology.in";
function getClientIp(req) {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.length > 0) {
    return fwd.split(",")[0].trim();
  }
  return req.ip || "unknown";
}
function getVerificationBaseUrl() {
  return (process.env.SITE_BASE_URL || OFFICIAL_WEBSITE).replace(/\/+$/, "");
}
function toPublicCertificate(item) {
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
    officialWebsite: OFFICIAL_WEBSITE
  };
}
var issueItemSchema = import_zod3.z.object({
  fullName: import_zod3.z.string().min(2).max(160),
  courseName: import_zod3.z.string().min(2).max(160),
  programType: import_zod3.z.string().min(2).max(120).default("Internship Training"),
  startDate: import_zod3.z.string().min(4).max(40),
  completionDate: import_zod3.z.string().min(4).max(40),
  durationDays: import_zod3.z.number().int().min(1).max(3650),
  durationLabel: import_zod3.z.string().min(1).max(60),
  issueDate: import_zod3.z.string().max(40).nullable().optional(),
  issuedBy: import_zod3.z.string().max(160).optional(),
  originalPdfPage: import_zod3.z.number().int().min(1),
  sourceFileFingerprint: import_zod3.z.string().min(16).max(128),
  qrPlacementConfig: qrPlacementSchema.optional(),
  publicVerificationConsent: import_zod3.z.boolean().optional().default(true)
});
var issueBatchSchema = import_zod3.z.object({
  items: import_zod3.z.array(issueItemSchema).min(1).max(200)
});
var updateCertSchema = import_zod3.z.object({
  publicStudentId: import_zod3.z.string().min(2).max(64).optional(),
  certificateId: import_zod3.z.string().min(2).max(64).optional(),
  fullName: import_zod3.z.string().min(2).max(160).optional(),
  courseName: import_zod3.z.string().min(2).max(160).optional(),
  programType: import_zod3.z.string().min(2).max(120).optional(),
  startDate: import_zod3.z.string().min(4).max(40).optional(),
  completionDate: import_zod3.z.string().min(4).max(40).optional(),
  durationDays: import_zod3.z.number().int().min(1).max(3650).optional(),
  durationLabel: import_zod3.z.string().min(1).max(60).optional(),
  issueDate: import_zod3.z.string().max(40).nullable().optional(),
  publicVerificationConsent: import_zod3.z.boolean().optional(),
  qrPlacementConfig: qrPlacementSchema.optional()
});
function registerCertifyRoutes(app2) {
  app2.get("/api/admin/session", async (req, res) => {
    const username = await getAuthenticatedAdmin(req);
    res.json({
      authenticated: Boolean(username),
      username: username ?? void 0,
      configured: isAdminConfigured(),
      authMode: isSupabaseAuthConfigured() ? "supabase" : "local"
    });
  });
  app2.post("/api/admin/login", loginRateLimiter, async (req, res) => {
    if (!isAdminConfigured()) {
      return res.status(503).json({
        message: "Admin credentials are not configured on the server. Set ADMIN_PASSWORD in .env."
      });
    }
    const parsed = import_zod3.z.object({
      username: import_zod3.z.string().min(1).max(100),
      password: import_zod3.z.string().min(1).max(200)
    }).safeParse(req.body);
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
        ipAddress: ip
      });
      return res.status(401).json({ message: "Invalid administrator username or password." });
    }
    setAdminSessionCookie(res, username.trim());
    await storage.createAuditLog({
      actor: username.trim(),
      action: "ADMIN_LOGIN",
      targetType: "AUTH",
      ipAddress: ip
    });
    res.json({ authenticated: true, username: username.trim() });
  });
  app2.post("/api/admin/logout", (req, res) => {
    clearAdminSessionCookie(res);
    res.json({ ok: true });
  });
  app2.post("/api/admin/certificates/check-fingerprint", requireAdmin, async (req, res) => {
    const parsed = import_zod3.z.object({ fingerprint: import_zod3.z.string().min(16).max(128) }).safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: "Invalid file fingerprint." });
    }
    const existing = await storage.findCertificatesByFingerprint(parsed.data.fingerprint);
    res.json({
      duplicate: existing.length > 0,
      count: existing.length,
      certificates: existing
    });
  });
  app2.post("/api/admin/certificates/issue", requireAdmin, async (req, res) => {
    const parsed = issueBatchSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        message: parsed.error.errors[0]?.message || "Invalid certificate payload."
      });
    }
    const actor = req.adminUser;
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
          studentIds: issued.map((c) => c.student.publicStudentId)
        }),
        ipAddress: getClientIp(req)
      });
      res.status(201).json({ certificates: issued });
    } catch (err) {
      console.error("[VY CERTIFY] Issue batch failed:", err);
      res.status(500).json({ message: "Failed to issue certificates." });
    }
  });
  app2.get("/api/admin/certificates", requireAdmin, async (req, res) => {
    const search = typeof req.query.search === "string" ? req.query.search : void 0;
    const course = typeof req.query.course === "string" ? req.query.course : void 0;
    const status = typeof req.query.status === "string" ? req.query.status : void 0;
    const date = typeof req.query.date === "string" ? req.query.date : void 0;
    const list = await storage.listCertificates({ search, course, status, date });
    res.json({ certificates: list });
  });
  app2.patch("/api/admin/certificates/:id", requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: "Invalid certificate ID." });
    }
    const parsed = updateCertSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        message: parsed.error.errors[0]?.message || "Invalid update payload."
      });
    }
    try {
      const updated = await storage.updateCertificate(id, parsed.data);
      if (!updated) {
        return res.status(404).json({ message: "Certificate not found." });
      }
      const actor = req.adminUser;
      await storage.createAuditLog({
        actor,
        action: "UPDATE_RECORD",
        targetType: "CERTIFICATE",
        targetId: updated.certificateId,
        details: JSON.stringify(parsed.data),
        ipAddress: getClientIp(req)
      });
      res.json({ certificate: updated });
    } catch (err) {
      if (err?.message?.includes("already exists")) {
        return res.status(409).json({ message: err.message });
      }
      console.error("[VY CERTIFY] Update certificate failed:", err);
      res.status(500).json({ message: "Failed to update certificate." });
    }
  });
  app2.post("/api/admin/certificates/:id/revoke", requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: "Invalid certificate ID." });
    }
    const parsed = import_zod3.z.object({ reason: import_zod3.z.string().min(2).max(500) }).safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: "A revocation reason is required." });
    }
    const updated = await storage.revokeCertificate(id, parsed.data.reason);
    if (!updated) {
      return res.status(404).json({ message: "Certificate not found." });
    }
    const actor = req.adminUser;
    await storage.createAuditLog({
      actor,
      action: "REVOKE",
      targetType: "CERTIFICATE",
      targetId: updated.certificateId,
      details: JSON.stringify({ reason: parsed.data.reason }),
      ipAddress: getClientIp(req)
    });
    res.json({ certificate: updated });
  });
  app2.post("/api/admin/certificates/:id/restore", requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: "Invalid certificate ID." });
    }
    const updated = await storage.restoreCertificate(id);
    if (!updated) {
      return res.status(404).json({ message: "Certificate not found." });
    }
    const actor = req.adminUser;
    await storage.createAuditLog({
      actor,
      action: "RESTORE",
      targetType: "CERTIFICATE",
      targetId: updated.certificateId,
      ipAddress: getClientIp(req)
    });
    res.json({ certificate: updated });
  });
  app2.delete("/api/admin/certificates/:id", requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: "Invalid certificate ID." });
    }
    try {
      const deleted = await storage.deleteCertificate(id);
      if (!deleted) {
        return res.status(404).json({ message: "Certificate not found." });
      }
      const actor = req.adminUser;
      await storage.createAuditLog({
        actor,
        action: "DELETE",
        targetType: "CERTIFICATE",
        targetId: deleted.certificateId,
        details: JSON.stringify({
          studentName: deleted.student.fullName,
          publicStudentId: deleted.student.publicStudentId
        }),
        ipAddress: getClientIp(req)
      });
      res.json({ deleted: true, certificate: deleted });
    } catch (err) {
      console.error("[VY CERTIFY] Delete certificate failed:", err);
      res.status(500).json({ message: "Failed to delete certificate." });
    }
  });
  app2.delete("/api/admin/certificates", requireAdmin, async (req, res) => {
    try {
      const result = await storage.deleteAllCertificates();
      const actor = req.adminUser;
      await storage.createAuditLog({
        actor,
        action: "DELETE_ALL",
        targetType: "BATCH",
        details: JSON.stringify(result),
        ipAddress: getClientIp(req)
      });
      res.json(result);
    } catch (err) {
      console.error("[VY CERTIFY] Delete all certificates failed:", err);
      res.status(500).json({ message: "Failed to remove all issued certificates." });
    }
  });
  app2.get("/api/admin/certificates/:id/qr", requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: "Invalid certificate ID." });
    }
    const cert = await storage.getCertificateById(id);
    if (!cert) {
      return res.status(404).json({ message: "Certificate not found." });
    }
    const pngBuffer = await import_qrcode.default.toBuffer(cert.verificationUrl, {
      type: "png",
      width: 1024,
      margin: 4,
      errorCorrectionLevel: "M",
      color: {
        dark: "#000000",
        light: "#FFFFFF"
      }
    });
    const safeName = cert.student.fullName.replace(/[^a-z0-9]+/gi, "_");
    res.setHeader("Content-Type", "image/png");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${safeName}_${cert.student.publicStudentId}_QR.png"`
    );
    res.send(pngBuffer);
  });
  app2.get("/api/admin/audit-logs", requireAdmin, async (req, res) => {
    const limit = Math.min(Number(req.query.limit) || 100, 500);
    const logs = await storage.listAuditLogs(limit);
    res.json({ logs });
  });
  app2.post("/api/admin/audit-logs", requireAdmin, async (req, res) => {
    const parsed = import_zod3.z.object({
      action: import_zod3.z.enum(["EXPORT_RECORDS", "REPROCESS_PDF"]),
      targetType: import_zod3.z.string().max(40).default("CERTIFICATE"),
      targetId: import_zod3.z.string().max(128).optional(),
      details: import_zod3.z.string().max(1e3).optional()
    }).safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: "Invalid audit log payload." });
    }
    const actor = req.adminUser;
    const log = await storage.createAuditLog({
      actor,
      action: parsed.data.action,
      targetType: parsed.data.targetType,
      targetId: parsed.data.targetId,
      details: parsed.data.details,
      ipAddress: getClientIp(req)
    });
    res.status(201).json({ log });
  });
  app2.get("/api/verify/token/:token", verifyRateLimiter, async (req, res) => {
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
        certificate: publicCert
      });
    } catch (err) {
      console.error("[VY CERTIFY] Token verification error:", err);
      return res.status(500).json({
        state: "ERROR",
        message: "Verification temporarily unavailable."
      });
    }
  });
  app2.get("/api/verify/student/:studentId", verifyRateLimiter, async (req, res) => {
    const studentId = String(req.params.studentId || "").trim();
    if (!/^VY-STU-\d{4}-\d{4,10}$/i.test(studentId)) {
      return res.status(404).json({
        state: "NOT_FOUND",
        message: "No certificate found for this Student ID."
      });
    }
    try {
      const certs = await storage.getCertificatesByPublicStudentId(studentId);
      const visible = certs.filter((c) => c.student.publicVerificationConsent);
      if (visible.length === 0) {
        return res.status(404).json({
          state: "NOT_FOUND",
          message: "No certificate found for this Student ID."
        });
      }
      return res.json({
        state: "FOUND",
        certificates: visible.map(toPublicCertificate)
      });
    } catch (err) {
      console.error("[VY CERTIFY] Student ID verification error:", err);
      return res.status(500).json({
        state: "ERROR",
        message: "Verification temporarily unavailable."
      });
    }
  });
}

// server/routes.ts
async function registerRoutes(httpServer2, app2) {
  app2.post(api.contact.submit.path, async (req, res) => {
    try {
      const input = api.contact.submit.input.parse(req.body);
      const message = await storage.createContactMessage(input);
      sendContactNotification(message).catch((mailErr) => {
        console.error("[Mailer Error] Failed to send contact notification:", mailErr);
      });
      res.status(201).json(message);
    } catch (err) {
      if (err instanceof import_zod4.z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join(".")
        });
      }
      res.status(500).json({ message: "Internal Server Error" });
    }
  });
  app2.post(api.orders.submit.path, async (req, res) => {
    try {
      const input = api.orders.submit.input.parse(req.body);
      const order = await storage.createWebsiteOrder(input);
      sendEnquiryNotification(order).catch((mailErr) => {
        console.error("[Mailer Error] Failed to send enquiry notification:", mailErr);
      });
      res.status(201).json(order);
    } catch (err) {
      if (err instanceof import_zod4.z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join(".")
        });
      }
      res.status(500).json({ message: "Internal Server Error" });
    }
  });
  app2.post(api.careers.apply.path, async (req, res) => {
    try {
      const input = api.careers.apply.input.parse(req.body);
      const application = await storage.createJobApplication(input);
      sendCareerApplicationNotification(application).catch((mailErr) => {
        console.error("[Mailer Error] Failed to send career application notification:", mailErr);
      });
      res.status(201).json(application);
    } catch (err) {
      if (err instanceof import_zod4.z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join(".")
        });
      }
      res.status(500).json({ message: "Internal Server Error" });
    }
  });
  app2.get("/api/download/brochure", (_req, res) => {
    const filename = "VY-NextGen-Technologies-Brochure.pdf";
    const samplePdfContent = Buffer.from(
      "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/MediaBox[0 0 612 792]/Parent 2 0 R/Resources<<>>>>endobj\nxref\n0 4\n0000000000 65535 f\n0000000009 00000 n\n0000000052 00000 n\n0000000101 00000 n\ntrailer<</Size 4/Root 1 0 R>>\nstartxref\n178\n%%EOF\n"
    );
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Length", samplePdfContent.length.toString());
    res.status(200).send(samplePdfContent);
  });
  registerCertifyRoutes(app2);
  return httpServer2;
}

// server/vercel.ts
var import_http = require("http");
var app = (0, import_express.default)();
app.set("trust proxy", 1);
var httpServer = (0, import_http.createServer)(app);
app.use(
  import_express.default.json({
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    }
  })
);
app.use(import_express.default.urlencoded({ extended: false }));
var isInitialized = false;
async function initializeRoutes() {
  if (!isInitialized) {
    await registerRoutes(httpServer, app);
    isInitialized = true;
  }
}
async function handler(req, res) {
  await initializeRoutes();
  return app(req, res);
}
