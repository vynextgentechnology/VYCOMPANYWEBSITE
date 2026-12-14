import crypto from "crypto";
import fs from "fs";
import path from "path";
import { db } from "./db";
import { asc, desc, eq, ilike, ne, or, and, sql } from "drizzle-orm";
import {
  contactMessages,
  websiteOrders,
  jobApplications,
  students,
  certificates,
  certificateAuditLogs,
  type InsertContactMessage,
  type ContactMessage,
  type InsertWebsiteOrder,
  type WebsiteOrder,
  type InsertJobApplication,
  type JobApplication,
  type Student,
  type Certificate,
  type CertificateWithStudent,
  type CertificateAuditLog,
  type InsertCertificateAuditLog,
  type QrPlacementConfig,
} from "../shared/schema";

export interface IssueCertificateInput {
  fullName: string;
  courseName: string;
  programType: string;
  startDate: string;
  completionDate: string;
  durationDays: number;
  durationLabel: string;
  issueDate?: string | null;
  issuedBy?: string;
  originalPdfPage: number;
  sourceFileFingerprint: string;
  qrPlacementConfig?: QrPlacementConfig;
  publicVerificationConsent?: boolean;
}

export interface CertificateFilter {
  search?: string;
  course?: string;
  status?: string;
  date?: string;
}

export interface CertificateUpdateInput {
  publicStudentId?: string;
  certificateId?: string;
  fullName?: string;
  courseName?: string;
  programType?: string;
  startDate?: string;
  completionDate?: string;
  durationDays?: number;
  durationLabel?: string;
  issueDate?: string | null;
  publicVerificationConsent?: boolean;
  qrPlacementConfig?: QrPlacementConfig;
}

export interface IStorage {
  createContactMessage(message: InsertContactMessage): Promise<ContactMessage>;
  createWebsiteOrder(order: InsertWebsiteOrder): Promise<WebsiteOrder>;
  createJobApplication(application: InsertJobApplication): Promise<JobApplication>;

  // VY CERTIFY methods
  findOrCreateStudent(
    fullName: string,
    consent?: boolean
  ): Promise<{ student: Student; isNew: boolean }>;
  issueCertificatesBatch(
    items: IssueCertificateInput[],
    actor: string,
    baseUrl: string
  ): Promise<CertificateWithStudent[]>;
  findCertificatesByFingerprint(
    fingerprint: string
  ): Promise<CertificateWithStudent[]>;
  listCertificates(
    filters?: CertificateFilter
  ): Promise<CertificateWithStudent[]>;
  getCertificateById(id: number): Promise<CertificateWithStudent | undefined>;
  getCertificateByToken(
    token: string
  ): Promise<CertificateWithStudent | undefined>;
  getCertificatesByPublicStudentId(
    publicStudentId: string
  ): Promise<CertificateWithStudent[]>;
  updateCertificate(
    id: number,
    updates: CertificateUpdateInput
  ): Promise<CertificateWithStudent | undefined>;
  revokeCertificate(
    id: number,
    reason: string
  ): Promise<CertificateWithStudent | undefined>;
  restoreCertificate(id: number): Promise<CertificateWithStudent | undefined>;
  deleteCertificate(id: number): Promise<CertificateWithStudent | undefined>;
  deleteAllCertificates(): Promise<{ deletedCertificates: number; deletedStudents: number }>;
  createAuditLog(
    entry: InsertCertificateAuditLog
  ): Promise<CertificateAuditLog>;
  listAuditLogs(limit?: number): Promise<CertificateAuditLog[]>;
}

export function normalizeStudentName(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

export function generateVerificationToken(): string {
  return crypto.randomBytes(24).toString("base64url");
}

function formatSeqId(prefix: string, year: number, seq: number): string {
  return `${prefix}-${year}-${String(seq).padStart(6, "0")}`;
}

function extractIdYear(idValue: string, fallbackDate: Date): number {
  const match = idValue.match(/^VY-(?:STU|CERT)-(\d{4})-/i);
  if (match) {
    const parsed = Number(match[1]);
    if (Number.isInteger(parsed) && parsed >= 2000 && parsed <= 2100) {
      return parsed;
    }
  }
  return new Date(fallbackDate).getFullYear();
}

export class DatabaseStorage implements IStorage {
  async createContactMessage(
    message: InsertContactMessage
  ): Promise<ContactMessage> {
    if (!db) throw new Error("Database not connected");
    const [newMessage] = await db
      .insert(contactMessages)
      .values(message)
      .returning();
    return newMessage;
  }

  async createWebsiteOrder(
    order: InsertWebsiteOrder
  ): Promise<WebsiteOrder> {
    if (!db) throw new Error("Database not connected");
    const [newOrder] = await db
      .insert(websiteOrders)
      .values(order)
      .returning();
    return newOrder;
  }

  async createJobApplication(
    application: InsertJobApplication
  ): Promise<JobApplication> {
    if (!db) throw new Error("Database not connected");
    const [newApp] = await db
      .insert(jobApplications)
      .values(application)
      .returning();
    return newApp;
  }

  async findOrCreateStudent(
    fullName: string,
    consent = true
  ): Promise<{ student: Student; isNew: boolean }> {
    if (!db) throw new Error("Database not connected");
    const cleanName = fullName.trim().replace(/\s+/g, " ");
    const normalized = normalizeStudentName(cleanName);

    const existing = await db
      .select()
      .from(students)
      .where(eq(students.normalizedName, normalized))
      .limit(1);

    if (existing.length > 0) {
      return { student: existing[0], isNew: false };
    }

    const year = new Date().getFullYear();
    const [{ count }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(students);

    let seq = (count ?? 0) + 1;
    let publicStudentId = formatSeqId("VY-STU", year, seq);

    // Collision guard
    for (let attempt = 0; attempt < 20; attempt++) {
      const check = await db
        .select({ id: students.id })
        .from(students)
        .where(eq(students.publicStudentId, publicStudentId))
        .limit(1);
      if (check.length === 0) break;
      seq += 1;
      publicStudentId = formatSeqId("VY-STU", year, seq);
    }

    const [created] = await db
      .insert(students)
      .values({
        publicStudentId,
        fullName: cleanName,
        normalizedName: normalized,
        publicVerificationConsent: consent,
      })
      .returning();

    return { student: created, isNew: true };
  }

  async issueCertificatesBatch(
    items: IssueCertificateInput[],
    actor: string,
    baseUrl: string
  ): Promise<CertificateWithStudent[]> {
    if (!db) throw new Error("Database not connected");
    const year = new Date().getFullYear();
    const [{ count }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(certificates);
    let certSeq = (count ?? 0) + 1;

    const results: CertificateWithStudent[] = [];
    const cleanBaseUrl = baseUrl.replace(/\/+$/, "");

    for (const item of items) {
      const { student } = await this.findOrCreateStudent(
        item.fullName,
        item.publicVerificationConsent ?? true
      );

      let certificateId = formatSeqId("VY-CERT", year, certSeq);
      for (let attempt = 0; attempt < 20; attempt++) {
        const check = await db
          .select({ id: certificates.id })
          .from(certificates)
          .where(eq(certificates.certificateId, certificateId))
          .limit(1);
        if (check.length === 0) break;
        certSeq += 1;
        certificateId = formatSeqId("VY-CERT", year, certSeq);
      }
      certSeq += 1;

      const verificationToken = generateVerificationToken();
      const verificationUrl = `${cleanBaseUrl}/verify/${verificationToken}`;

      const [createdCert] = await db
        .insert(certificates)
        .values({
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
        })
        .returning();

      results.push({ ...createdCert, student });
    }

    return results;
  }

  async findCertificatesByFingerprint(
    fingerprint: string
  ): Promise<CertificateWithStudent[]> {
    if (!db) throw new Error("Database not connected");
    const rows = await db
      .select({ cert: certificates, student: students })
      .from(certificates)
      .innerJoin(students, eq(certificates.studentId, students.id))
      .where(eq(certificates.sourceFileFingerprint, fingerprint))
      .orderBy(certificates.originalPdfPage);

    return rows.map((r) => ({ ...r.cert, student: r.student }));
  }

  async listCertificates(
    filters?: CertificateFilter
  ): Promise<CertificateWithStudent[]> {
    if (!db) throw new Error("Database not connected");
    const conditions = [];

    if (filters?.status && filters.status !== "ALL") {
      conditions.push(eq(certificates.status, filters.status));
    }
    if (filters?.course && filters.course !== "ALL") {
      conditions.push(ilike(certificates.courseName, `%${filters.course}%`));
    }
    if (filters?.date) {
      conditions.push(
        or(
          ilike(certificates.startDate, `%${filters.date}%`),
          ilike(certificates.completionDate, `%${filters.date}%`),
          ilike(certificates.issueDate, `%${filters.date}%`)
        )
      );
    }
    if (filters?.search) {
      const q = `%${filters.search.trim()}%`;
      conditions.push(
        or(
          ilike(students.fullName, q),
          ilike(students.publicStudentId, q),
          ilike(certificates.certificateId, q),
          ilike(certificates.courseName, q)
        )
      );
    }

    const rows = await db
      .select({ cert: certificates, student: students })
      .from(certificates)
      .innerJoin(students, eq(certificates.studentId, students.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(certificates.createdAt), desc(certificates.id));

    return rows.map((r) => ({ ...r.cert, student: r.student }));
  }

  async getCertificateById(
    id: number
  ): Promise<CertificateWithStudent | undefined> {
    if (!db) throw new Error("Database not connected");
    const rows = await db
      .select({ cert: certificates, student: students })
      .from(certificates)
      .innerJoin(students, eq(certificates.studentId, students.id))
      .where(eq(certificates.id, id))
      .limit(1);

    if (rows.length === 0) return undefined;
    return { ...rows[0].cert, student: rows[0].student };
  }

  async getCertificateByToken(
    token: string
  ): Promise<CertificateWithStudent | undefined> {
    if (!db) throw new Error("Database not connected");
    const rows = await db
      .select({ cert: certificates, student: students })
      .from(certificates)
      .innerJoin(students, eq(certificates.studentId, students.id))
      .where(eq(certificates.verificationToken, token))
      .limit(1);

    if (rows.length === 0) return undefined;
    return { ...rows[0].cert, student: rows[0].student };
  }

  async getCertificatesByPublicStudentId(
    publicStudentId: string
  ): Promise<CertificateWithStudent[]> {
    if (!db) throw new Error("Database not connected");
    const rows = await db
      .select({ cert: certificates, student: students })
      .from(certificates)
      .innerJoin(students, eq(certificates.studentId, students.id))
      .where(
        ilike(students.publicStudentId, publicStudentId.trim())
      )
      .orderBy(desc(certificates.createdAt), desc(certificates.id));

    return rows.map((r) => ({ ...r.cert, student: r.student }));
  }

  async updateCertificate(
    id: number,
    updates: CertificateUpdateInput
  ): Promise<CertificateWithStudent | undefined> {
    if (!db) throw new Error("Database not connected");
    const existing = await this.getCertificateById(id);
    if (!existing) return undefined;

    if (
      updates.fullName !== undefined ||
      updates.publicVerificationConsent !== undefined ||
      updates.publicStudentId !== undefined
    ) {
      const studentPatch: Partial<typeof students.$inferInsert> = {
        updatedAt: new Date(),
      };
      if (updates.publicStudentId !== undefined) {
        const nextStudentId = updates.publicStudentId.trim();
        const conflict = await db
          .select({ id: students.id })
          .from(students)
          .where(
            and(
              eq(students.publicStudentId, nextStudentId),
              ne(students.id, existing.studentId)
            )
          )
          .limit(1);
        if (conflict.length > 0) {
          throw new Error(`Student ID "${nextStudentId}" already exists.`);
        }
        studentPatch.publicStudentId = nextStudentId;
      }
      if (updates.fullName !== undefined) {
        const clean = updates.fullName.trim().replace(/\s+/g, " ");
        studentPatch.fullName = clean;
        studentPatch.normalizedName = normalizeStudentName(clean);
      }
      if (updates.publicVerificationConsent !== undefined) {
        studentPatch.publicVerificationConsent =
          updates.publicVerificationConsent;
      }
      await db
        .update(students)
        .set(studentPatch)
        .where(eq(students.id, existing.studentId));
    }

    const certPatch: Partial<typeof certificates.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (updates.certificateId !== undefined) {
      const nextCertId = updates.certificateId.trim();
      const conflict = await db
        .select({ id: certificates.id })
        .from(certificates)
        .where(
          and(
            eq(certificates.certificateId, nextCertId),
            ne(certificates.id, id)
          )
        )
        .limit(1);
      if (conflict.length > 0) {
        throw new Error(`Certificate ID "${nextCertId}" already exists.`);
      }
      certPatch.certificateId = nextCertId;
    }
    if (updates.courseName !== undefined)
      certPatch.courseName = updates.courseName.trim();
    if (updates.programType !== undefined)
      certPatch.programType = updates.programType.trim();
    if (updates.startDate !== undefined)
      certPatch.startDate = updates.startDate.trim();
    if (updates.completionDate !== undefined)
      certPatch.completionDate = updates.completionDate.trim();
    if (updates.durationDays !== undefined)
      certPatch.durationDays = updates.durationDays;
    if (updates.durationLabel !== undefined)
      certPatch.durationLabel = updates.durationLabel;
    if (updates.issueDate !== undefined)
      certPatch.issueDate = updates.issueDate
        ? updates.issueDate.trim()
        : null;
    if (updates.qrPlacementConfig !== undefined)
      certPatch.qrPlacementConfig = updates.qrPlacementConfig;

    await db.update(certificates).set(certPatch).where(eq(certificates.id, id));
    return this.getCertificateById(id);
  }

  async revokeCertificate(
    id: number,
    reason: string
  ): Promise<CertificateWithStudent | undefined> {
    if (!db) throw new Error("Database not connected");
    await db
      .update(certificates)
      .set({
        status: "REVOKED",
        revocationReason: reason.trim() || "Revoked by administrator",
        updatedAt: new Date(),
      })
      .where(eq(certificates.id, id));
    return this.getCertificateById(id);
  }

  async restoreCertificate(
    id: number
  ): Promise<CertificateWithStudent | undefined> {
    if (!db) throw new Error("Database not connected");
    await db
      .update(certificates)
      .set({
        status: "VALID",
        revocationReason: null,
        updatedAt: new Date(),
      })
      .where(eq(certificates.id, id));
    return this.getCertificateById(id);
  }

  async deleteCertificate(
    id: number
  ): Promise<CertificateWithStudent | undefined> {
    if (!db) throw new Error("Database not connected");
    const existing = await this.getCertificateById(id);
    if (!existing) return undefined;

    await db.delete(certificates).where(eq(certificates.id, id));

    const remaining = await db
      .select({ id: certificates.id })
      .from(certificates)
      .where(eq(certificates.studentId, existing.studentId))
      .limit(1);
    if (remaining.length === 0) {
      await db.delete(students).where(eq(students.id, existing.studentId));
    }

    await this.resequenceIds();
    return existing;
  }

  private async resequenceIds(): Promise<void> {
    if (!db) throw new Error("Database not connected");

    const allStudents = await db
      .select()
      .from(students)
      .orderBy(asc(students.id));
    const stuSeqByYear: Record<number, number> = {};
    const stuUpdates: Array<{ id: number; targetId: string }> = [];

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
        await db
          .update(students)
          .set({ publicStudentId: `__TMP_STU_${u.id}__`, updatedAt: new Date() })
          .where(eq(students.id, u.id));
      }
      for (const u of stuUpdates) {
        await db
          .update(students)
          .set({ publicStudentId: u.targetId, updatedAt: new Date() })
          .where(eq(students.id, u.id));
      }
    }

    const allCerts = await db
      .select()
      .from(certificates)
      .orderBy(asc(certificates.id));
    const certSeqByYear: Record<number, number> = {};
    const certUpdates: Array<{ id: number; targetId: string }> = [];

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
        await db
          .update(certificates)
          .set({ certificateId: `__TMP_CERT_${u.id}__`, updatedAt: new Date() })
          .where(eq(certificates.id, u.id));
      }
      for (const u of certUpdates) {
        await db
          .update(certificates)
          .set({ certificateId: u.targetId, updatedAt: new Date() })
          .where(eq(certificates.id, u.id));
      }
    }
  }

  async deleteAllCertificates(): Promise<{
    deletedCertificates: number;
    deletedStudents: number;
  }> {
    if (!db) throw new Error("Database not connected");
    const deletedCerts = await db
      .delete(certificates)
      .returning({ id: certificates.id });
    const deletedStuds = await db
      .delete(students)
      .returning({ id: students.id });
    return {
      deletedCertificates: deletedCerts.length,
      deletedStudents: deletedStuds.length,
    };
  }

  async createAuditLog(
    entry: InsertCertificateAuditLog
  ): Promise<CertificateAuditLog> {
    if (!db) throw new Error("Database not connected");
    const [log] = await db
      .insert(certificateAuditLogs)
      .values(entry)
      .returning();
    return log;
  }

  async listAuditLogs(limit = 100): Promise<CertificateAuditLog[]> {
    if (!db) throw new Error("Database not connected");
    return db
      .select()
      .from(certificateAuditLogs)
      .orderBy(desc(certificateAuditLogs.createdAt))
      .limit(limit);
  }
}

interface DevStoreSnapshot {
  students: Student[];
  certificates: Certificate[];
  auditLogs: CertificateAuditLog[];
  nextStudentId: number;
  nextCertId: number;
  nextAuditId: number;
}

export class MemStorage implements IStorage {
  private contactMessages: ContactMessage[] = [];
  private websiteOrders: WebsiteOrder[] = [];
  private jobApplications: JobApplication[] = [];
  private currentContactId = 1;
  private currentOrderId = 1;
  private currentApplicationId = 1;

  private studentsList: Student[] = [];
  private certificatesList: Certificate[] = [];
  private auditLogsList: CertificateAuditLog[] = [];
  private nextStudentId = 1;
  private nextCertId = 1;
  private nextAuditId = 1;
  private devStoreFile: string | null = null;

  constructor() {
    if (process.env.NODE_ENV !== "production") {
      try {
        const dir = path.resolve(process.cwd(), ".data");
        this.devStoreFile = path.join(dir, "vy-certify-dev.json");
        if (fs.existsSync(this.devStoreFile)) {
          const raw = fs.readFileSync(this.devStoreFile, "utf-8");
          const parsed: DevStoreSnapshot = JSON.parse(raw);
          this.studentsList = (parsed.students || []).map((s) => ({
            ...s,
            createdAt: new Date(s.createdAt),
            updatedAt: new Date(s.updatedAt),
          }));
          this.certificatesList = (parsed.certificates || []).map((c) => ({
            ...c,
            createdAt: new Date(c.createdAt),
            updatedAt: new Date(c.updatedAt),
          }));
          this.auditLogsList = (parsed.auditLogs || []).map((a) => ({
            ...a,
            createdAt: new Date(a.createdAt),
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

  private persistDevSnapshot() {
    if (!this.devStoreFile) return;
    try {
      const dir = path.dirname(this.devStoreFile);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const snapshot: DevStoreSnapshot = {
        students: this.studentsList,
        certificates: this.certificatesList,
        auditLogs: this.auditLogsList,
        nextStudentId: this.nextStudentId,
        nextCertId: this.nextCertId,
        nextAuditId: this.nextAuditId,
      };
      fs.writeFileSync(this.devStoreFile, JSON.stringify(snapshot, null, 2));
    } catch (err) {
      console.warn("[MemStorage] Could not persist dev snapshot:", err);
    }
  }

  async createContactMessage(
    message: InsertContactMessage
  ): Promise<ContactMessage> {
    const newMsg: ContactMessage = {
      id: this.currentContactId++,
      ...message,
      createdAt: new Date(),
    };
    this.contactMessages.push(newMsg);
    return newMsg;
  }

  async createWebsiteOrder(
    order: InsertWebsiteOrder
  ): Promise<WebsiteOrder> {
    const newOrder: WebsiteOrder = {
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
      createdAt: new Date(),
    };
    this.websiteOrders.push(newOrder);
    return newOrder;
  }

  async createJobApplication(
    application: InsertJobApplication
  ): Promise<JobApplication> {
    const newApp: JobApplication = {
      id: this.currentApplicationId++,
      fullName: application.fullName,
      email: application.email,
      phone: application.phone,
      position: application.position,
      experience: application.experience,
      portfolioUrl: application.portfolioUrl ?? null,
      resumeUrl: application.resumeUrl ?? null,
      coverNote: application.coverNote ?? null,
      createdAt: new Date(),
    };
    this.jobApplications.push(newApp);
    return newApp;
  }

  async findOrCreateStudent(
    fullName: string,
    consent = true
  ): Promise<{ student: Student; isNew: boolean }> {
    const cleanName = fullName.trim().replace(/\s+/g, " ");
    const normalized = normalizeStudentName(cleanName);
    const existing = this.studentsList.find(
      (s) => s.normalizedName === normalized
    );
    if (existing) {
      return { student: existing, isNew: false };
    }

    const year = new Date().getFullYear();
    let seq = this.studentsList.length + 1;
    let publicStudentId = formatSeqId("VY-STU", year, seq);
    while (this.studentsList.some((s) => s.publicStudentId === publicStudentId)) {
      seq += 1;
      publicStudentId = formatSeqId("VY-STU", year, seq);
    }

    const now = new Date();
    const student: Student = {
      id: this.nextStudentId++,
      publicStudentId,
      fullName: cleanName,
      normalizedName: normalized,
      publicVerificationConsent: consent,
      createdAt: now,
      updatedAt: now,
    };
    this.studentsList.push(student);
    this.persistDevSnapshot();
    return { student, isNew: true };
  }

  async issueCertificatesBatch(
    items: IssueCertificateInput[],
    actor: string,
    baseUrl: string
  ): Promise<CertificateWithStudent[]> {
    const year = new Date().getFullYear();
    const cleanBaseUrl = baseUrl.replace(/\/+$/, "");
    const results: CertificateWithStudent[] = [];

    for (const item of items) {
      const { student } = await this.findOrCreateStudent(
        item.fullName,
        item.publicVerificationConsent ?? true
      );

      let seq = this.certificatesList.length + 1;
      let certificateId = formatSeqId("VY-CERT", year, seq);
      while (
        this.certificatesList.some((c) => c.certificateId === certificateId)
      ) {
        seq += 1;
        certificateId = formatSeqId("VY-CERT", year, seq);
      }

      const verificationToken = generateVerificationToken();
      const verificationUrl = `${cleanBaseUrl}/verify/${verificationToken}`;
      const now = new Date();

      const cert: Certificate = {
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
        updatedAt: now,
      };
      this.certificatesList.push(cert);
      results.push({ ...cert, student });
    }

    this.persistDevSnapshot();
    return results;
  }

  private attachStudent(cert: Certificate): CertificateWithStudent {
    const student = this.studentsList.find((s) => s.id === cert.studentId)!;
    return { ...cert, student };
  }

  async findCertificatesByFingerprint(
    fingerprint: string
  ): Promise<CertificateWithStudent[]> {
    return this.certificatesList
      .filter((c) => c.sourceFileFingerprint === fingerprint)
      .sort((a, b) => a.originalPdfPage - b.originalPdfPage)
      .map((c) => this.attachStudent(c));
  }

  async listCertificates(
    filters?: CertificateFilter
  ): Promise<CertificateWithStudent[]> {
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
        (c) =>
          c.startDate.toLowerCase().includes(q) ||
          c.completionDate.toLowerCase().includes(q) ||
          (c.issueDate || "").toLowerCase().includes(q)
      );
    }
    if (filters?.search) {
      const q = filters.search.trim().toLowerCase();
      list = list.filter(
        (c) =>
          c.student.fullName.toLowerCase().includes(q) ||
          c.student.publicStudentId.toLowerCase().includes(q) ||
          c.certificateId.toLowerCase().includes(q) ||
          c.courseName.toLowerCase().includes(q)
      );
    }

    return list.sort((a, b) => {
      const diff =
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      return diff !== 0 ? diff : b.id - a.id;
    });
  }

  async getCertificateById(
    id: number
  ): Promise<CertificateWithStudent | undefined> {
    const cert = this.certificatesList.find((c) => c.id === id);
    return cert ? this.attachStudent(cert) : undefined;
  }

  async getCertificateByToken(
    token: string
  ): Promise<CertificateWithStudent | undefined> {
    const cert = this.certificatesList.find(
      (c) => c.verificationToken === token
    );
    return cert ? this.attachStudent(cert) : undefined;
  }

  async getCertificatesByPublicStudentId(
    publicStudentId: string
  ): Promise<CertificateWithStudent[]> {
    const target = publicStudentId.trim().toLowerCase();
    const matchingStudents = this.studentsList
      .filter((s) => s.publicStudentId.toLowerCase() === target)
      .map((s) => s.id);

    return this.certificatesList
      .filter((c) => matchingStudents.includes(c.studentId))
      .map((c) => this.attachStudent(c))
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
  }

  async updateCertificate(
    id: number,
    updates: CertificateUpdateInput
  ): Promise<CertificateWithStudent | undefined> {
    const cert = this.certificatesList.find((c) => c.id === id);
    if (!cert) return undefined;

    const student = this.studentsList.find((s) => s.id === cert.studentId);
    if (updates.publicStudentId !== undefined && student) {
      const nextStudentId = updates.publicStudentId.trim();
      const conflict = this.studentsList.some(
        (s) => s.publicStudentId === nextStudentId && s.id !== student.id
      );
      if (conflict) {
        throw new Error(`Student ID "${nextStudentId}" already exists.`);
      }
      student.publicStudentId = nextStudentId;
      student.updatedAt = new Date();
    }

    if (updates.certificateId !== undefined) {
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
      if (updates.fullName !== undefined) {
        const clean = updates.fullName.trim().replace(/\s+/g, " ");
        student.fullName = clean;
        student.normalizedName = normalizeStudentName(clean);
      }
      if (updates.publicVerificationConsent !== undefined) {
        student.publicVerificationConsent = updates.publicVerificationConsent;
      }
      student.updatedAt = new Date();
    }

    if (updates.courseName !== undefined)
      cert.courseName = updates.courseName.trim();
    if (updates.programType !== undefined)
      cert.programType = updates.programType.trim();
    if (updates.startDate !== undefined)
      cert.startDate = updates.startDate.trim();
    if (updates.completionDate !== undefined)
      cert.completionDate = updates.completionDate.trim();
    if (updates.durationDays !== undefined)
      cert.durationDays = updates.durationDays;
    if (updates.durationLabel !== undefined)
      cert.durationLabel = updates.durationLabel;
    if (updates.issueDate !== undefined)
      cert.issueDate = updates.issueDate ? updates.issueDate.trim() : null;
    if (updates.qrPlacementConfig !== undefined)
      cert.qrPlacementConfig = updates.qrPlacementConfig;
    cert.updatedAt = new Date();

    this.persistDevSnapshot();
    return this.attachStudent(cert);
  }

  async revokeCertificate(
    id: number,
    reason: string
  ): Promise<CertificateWithStudent | undefined> {
    const cert = this.certificatesList.find((c) => c.id === id);
    if (!cert) return undefined;
    cert.status = "REVOKED";
    cert.revocationReason = reason.trim() || "Revoked by administrator";
    cert.updatedAt = new Date();
    this.persistDevSnapshot();
    return this.attachStudent(cert);
  }

  async restoreCertificate(
    id: number
  ): Promise<CertificateWithStudent | undefined> {
    const cert = this.certificatesList.find((c) => c.id === id);
    if (!cert) return undefined;
    cert.status = "VALID";
    cert.revocationReason = null;
    cert.updatedAt = new Date();
    this.persistDevSnapshot();
    return this.attachStudent(cert);
  }

  async deleteCertificate(
    id: number
  ): Promise<CertificateWithStudent | undefined> {
    const idx = this.certificatesList.findIndex((c) => c.id === id);
    if (idx === -1) return undefined;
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

  private resequenceIds(): void {
    const stuSeqByYear: Record<number, number> = {};
    const sortedStudents = [...this.studentsList].sort((a, b) => a.id - b.id);
    for (const s of sortedStudents) {
      const yr = extractIdYear(s.publicStudentId, s.createdAt);
      stuSeqByYear[yr] = (stuSeqByYear[yr] ?? 0) + 1;
      s.publicStudentId = formatSeqId("VY-STU", yr, stuSeqByYear[yr]);
      s.updatedAt = new Date();
    }

    const certSeqByYear: Record<number, number> = {};
    const sortedCerts = [...this.certificatesList].sort((a, b) => a.id - b.id);
    for (const c of sortedCerts) {
      const yr = extractIdYear(c.certificateId, c.createdAt);
      certSeqByYear[yr] = (certSeqByYear[yr] ?? 0) + 1;
      c.certificateId = formatSeqId("VY-CERT", yr, certSeqByYear[yr]);
      c.updatedAt = new Date();
    }
  }

  async deleteAllCertificates(): Promise<{
    deletedCertificates: number;
    deletedStudents: number;
  }> {
    const deletedCertificates = this.certificatesList.length;
    const deletedStudents = this.studentsList.length;
    this.certificatesList = [];
    this.studentsList = [];
    this.nextCertId = 1;
    this.nextStudentId = 1;
    this.persistDevSnapshot();
    return { deletedCertificates, deletedStudents };
  }

  async createAuditLog(
    entry: InsertCertificateAuditLog
  ): Promise<CertificateAuditLog> {
    const log: CertificateAuditLog = {
      id: this.nextAuditId++,
      actor: entry.actor,
      action: entry.action,
      targetType: entry.targetType,
      targetId: entry.targetId ?? null,
      details: entry.details ?? null,
      ipAddress: entry.ipAddress ?? null,
      createdAt: new Date(),
    };
    this.auditLogsList.unshift(log);
    this.persistDevSnapshot();
    return log;
  }

  async listAuditLogs(limit = 100): Promise<CertificateAuditLog[]> {
    return this.auditLogsList.slice(0, limit);
  }
}

export const storage: IStorage = db ? new DatabaseStorage() : new MemStorage();
