import { useEffect, useMemo, useRef, useState } from "react";
import { Navigation } from "@/components/Navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { QrPlacementPreview } from "@/components/certify/QrPlacementPreview";
import {
  calculateInclusiveDuration,
  computePdfFingerprint,
  extractCertificatesFromPdf,
  getDefaultQrPlacement,
  runOcrOnPdfPage,
  type ExtractedCertificateRow,
} from "@/lib/certify/pdfExtractor";
import {
  buildZipOfIndividualPdfs,
  createSingleStampedPdf,
  makeSafeFilename,
  stampCompletePdf,
  triggerBlobDownload,
  type StampableRecord,
} from "@/lib/certify/pdfStamper";
import {
  exportCertificatesToCsv,
  exportCertificatesToExcel,
} from "@/lib/certify/exporters";
import type {
  CertificateAuditLog,
  CertificateWithStudent,
  QrPlacementConfig,
} from "@shared/schema";
import {
  ShieldCheck,
  Upload,
  FileCheck2,
  QrCode,
  Download,
  FileArchive,
  FileSpreadsheet,
  Search,
  LogOut,
  AlertTriangle,
  Ban,
  RotateCcw,
  Edit3,
  History,
  Sparkles,
  Loader2,
  CheckCircle2,
  Trash2,
  Plus,
} from "lucide-react";

const MAX_PDF_BYTES = 50 * 1024 * 1024; // 50 MB

export default function AdminCertificates() {
  const { toast } = useToast();

  // Auth state
  const [authLoading, setAuthLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [adminConfigured, setAdminConfigured] = useState(true);
  const [adminUsername, setAdminUsername] = useState("");
  const [authMode, setAuthMode] = useState<"supabase" | "local">(
    isSupabaseConfigured() ? "supabase" : "local"
  );
  const [loginUser, setLoginUser] = useState(isSupabaseConfigured() ? "" : "admin");
  const [loginPass, setLoginPass] = useState("");
  const [loginSubmitting, setLoginSubmitting] = useState(false);

  const adminFetch = async (url: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers || {});
    if (supabase) {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (token) {
        headers.set("Authorization", `Bearer ${token}`);
      }
    }
    return fetch(url, {
      ...init,
      headers,
      credentials: "include",
    });
  };

  // Active tab
  const [activeTab, setActiveTab] = useState<"upload" | "manage" | "audit">("upload");

  // Upload & extraction state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pdfFileName, setPdfFileName] = useState("");
  const [pdfBytes, setPdfBytes] = useState<ArrayBuffer | null>(null);
  const [pdfFingerprint, setPdfFingerprint] = useState("");
  const [extracting, setExtracting] = useState(false);
  const [extractProgress, setExtractProgress] = useState({ current: 0, total: 0 });
  const [rows, setRows] = useState<ExtractedCertificateRow[]>([]);
  const [selectedPage, setSelectedPage] = useState(1);
  const [applyToAllPages, setApplyToAllPages] = useState(true);
  const [ocrBusyPage, setOcrBusyPage] = useState<number | null>(null);

  // Duplicate PDF detection
  const [duplicateCerts, setDuplicateCerts] = useState<CertificateWithStudent[] | null>(null);
  const [issuing, setIssuing] = useState(false);
  const [issuedBatch, setIssuedBatch] = useState<CertificateWithStudent[] | null>(null);
  const [zipProgress, setZipProgress] = useState<{ done: number; total: number } | null>(null);

  // Management state
  const [managedCerts, setManagedCerts] = useState<CertificateWithStudent[]>([]);
  const [loadingCerts, setLoadingCerts] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [courseFilter, setCourseFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [dateFilter, setDateFilter] = useState("");

  // Edit / Revoke modals
  const [editingCert, setEditingCert] = useState<CertificateWithStudent | null>(null);
  const [editForm, setEditForm] = useState({
    publicStudentId: "",
    certificateId: "",
    fullName: "",
    courseName: "",
    programType: "",
    startDate: "",
    completionDate: "",
    issueDate: "",
    publicVerificationConsent: true,
  });
  const [revokingCert, setRevokingCert] = useState<CertificateWithStudent | null>(null);
  const [revokeReason, setRevokeReason] = useState("");
  const [deletingCert, setDeletingCert] = useState<CertificateWithStudent | null>(null);
  const [deletingCertBusy, setDeletingCertBusy] = useState(false);
  const [removeAllOpen, setRemoveAllOpen] = useState(false);
  const [removingAll, setRemovingAll] = useState(false);

  // Audit logs
  const [auditLogs, setAuditLogs] = useState<CertificateAuditLog[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  const checkSession = async () => {
    setAuthLoading(true);
    try {
      const res = await adminFetch("/api/admin/session");
      const data = await res.json();
      setAuthenticated(Boolean(data.authenticated));
      setAdminConfigured(data.configured !== false);
      if (data.authMode === "supabase" || data.authMode === "local") {
        setAuthMode(data.authMode);
      }
      if (data.username) setAdminUsername(data.username);
    } catch {
      setAuthenticated(false);
    } finally {
      setAuthLoading(false);
    }
  };

  useEffect(() => {
    checkSession();
  }, []);

  const fetchManagedCerts = async () => {
    setLoadingCerts(true);
    try {
      const params = new URLSearchParams();
      if (searchQuery.trim()) params.set("search", searchQuery.trim());
      if (courseFilter !== "ALL") params.set("course", courseFilter);
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (dateFilter.trim()) params.set("date", dateFilter.trim());
      const res = await adminFetch(`/api/admin/certificates?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setManagedCerts(data.certificates || []);
      }
    } finally {
      setLoadingCerts(false);
    }
  };

  const fetchAuditLogs = async () => {
    setLoadingLogs(true);
    try {
      const res = await adminFetch("/api/admin/audit-logs?limit=150");
      if (res.ok) {
        const data = await res.json();
        setAuditLogs(data.logs || []);
      }
    } finally {
      setLoadingLogs(false);
    }
  };

  useEffect(() => {
    if (authenticated && activeTab === "manage") {
      fetchManagedCerts();
    } else if (authenticated && activeTab === "audit") {
      fetchAuditLogs();
    }
  }, [authenticated, activeTab]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginSubmitting(true);
    try {
      if (supabase && authMode === "supabase") {
        const { data: authData, error } = await supabase.auth.signInWithPassword({
          email: loginUser.trim(),
          password: loginPass,
        });
        if (error || !authData.session) {
          toast({
            title: "Login failed",
            description: error?.message || "Invalid email or password.",
            variant: "destructive",
          });
          return;
        }
        const sessionRes = await adminFetch("/api/admin/session");
        if (!sessionRes.ok) {
          const text = await sessionRes.text();
          toast({
            title: `Server Error (${sessionRes.status})`,
            description: text.slice(0, 140) || "Backend /api/admin/session failed.",
            variant: "destructive",
          });
          return;
        }
        const sessionData = await sessionRes.json();
        if (!sessionData.authenticated) {
          await supabase.auth.signOut();
          toast({
            title: "Access Denied",
            description: "Your Supabase account does not have administrator privileges (app_metadata.role = 'admin').",
            variant: "destructive",
          });
          return;
        }
        setAuthenticated(true);
        setAdminUsername(sessionData.username || loginUser.trim());
        setLoginPass("");
        toast({ title: "Signed in", description: `Welcome, ${sessionData.username || loginUser.trim()}` });
        return;
      }

      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ username: loginUser, password: loginPass }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Login failed", description: data.message, variant: "destructive" });
        return;
      }
      setAuthenticated(true);
      setAdminUsername(data.username);
      setLoginPass("");
      toast({ title: "Signed in", description: `Welcome, ${data.username}` });
    } catch {
      toast({ title: "Error", description: "Unable to reach server.", variant: "destructive" });
    } finally {
      setLoginSubmitting(false);
    }
  };

  const handleLogout = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    await fetch("/api/admin/logout", { method: "POST", credentials: "include" });
    setAuthenticated(false);
    setAdminUsername("");
  };

  const handlePdfSelected = async (file: File) => {
    if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
      toast({
        title: "Invalid file type",
        description: "Please upload a valid .pdf certificate file.",
        variant: "destructive",
      });
      return;
    }
    if (file.size > MAX_PDF_BYTES) {
      toast({
        title: "File too large",
        description: "Maximum supported PDF size is 50 MB.",
        variant: "destructive",
      });
      return;
    }

    setExtracting(true);
    setIssuedBatch(null);
    setDuplicateCerts(null);
    setPdfFileName(file.name);
    setSelectedPage(1);

    try {
      const buffer = await file.arrayBuffer();
      const fingerprint = await computePdfFingerprint(buffer);
      setPdfBytes(buffer);
      setPdfFingerprint(fingerprint);

      // Check if this exact PDF was already issued
      const fpRes = await adminFetch("/api/admin/certificates/check-fingerprint", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fingerprint }),
      });
      if (fpRes.ok) {
        const fpData = await fpRes.json();
        if (fpData.duplicate && fpData.certificates?.length > 0) {
          setDuplicateCerts(fpData.certificates);
        }
      }

      const extracted = await extractCertificatesFromPdf(buffer, (current, total) => {
        setExtractProgress({ current, total });
      });
      setRows(extracted);
      toast({
        title: "PDF Extracted",
        description: `Detected ${extracted.length} certificate page${extracted.length === 1 ? "" : "s"}. Review details before generating QR codes.`,
      });
    } catch (err: any) {
      console.error(err);
      toast({
        title: "PDF Extraction Failed",
        description: err?.message || "Could not parse the uploaded PDF.",
        variant: "destructive",
      });
    } finally {
      setExtracting(false);
    }
  };

  const updateRowField = (
    pageNumber: number,
    field: keyof ExtractedCertificateRow,
    value: string
  ) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.pageNumber !== pageNumber) return row;
        const updated = { ...row, [field]: value };
        if (field === "startDate" || field === "completionDate") {
          const dur = calculateInclusiveDuration(
            field === "startDate" ? value : row.startDate,
            field === "completionDate" ? value : row.completionDate
          );
          updated.durationDays = dur.days;
          updated.durationLabel = dur.label;
        }
        updated.status =
          updated.fullName.trim() && updated.courseName.trim()
            ? "Pending Review"
            : "Needs Review";
        return updated;
      })
    );
  };

  const handleRunOcr = async (pageNumber: number) => {
    if (!pdfBytes) return;
    setOcrBusyPage(pageNumber);
    try {
      const ocr = await runOcrOnPdfPage(pdfBytes, pageNumber);
      setRows((prev) =>
        prev.map((row) => {
          if (row.pageNumber !== pageNumber) return row;
          const startDate = ocr.startDate || row.startDate;
          const completionDate = ocr.completionDate || row.completionDate;
          const dur = calculateInclusiveDuration(startDate, completionDate);
          return {
            ...row,
            fullName: ocr.fullName || row.fullName,
            courseName: ocr.courseName || row.courseName,
            programType: ocr.programType || row.programType,
            startDate,
            completionDate,
            durationDays: dur.days || row.durationDays,
            durationLabel: dur.label || row.durationLabel,
            issueDate: ocr.issueDate || row.issueDate,
            issuedBy: ocr.issuedBy || row.issuedBy,
            rawText: ocr.rawText,
            needsOcr: false,
            status:
              (ocr.fullName || row.fullName) && (ocr.courseName || row.courseName)
                ? "Pending Review"
                : "Needs Review",
          };
        })
      );
      toast({ title: `OCR Complete (Page ${pageNumber})` });
    } catch {
      toast({
        title: "OCR Failed",
        description: "Could not run OCR on this page.",
        variant: "destructive",
      });
    } finally {
      setOcrBusyPage(null);
    }
  };

  const handleReprocessExisting = async () => {
    if (!duplicateCerts || duplicateCerts.length === 0) return;
    setIssuedBatch(duplicateCerts);
    setRows((prev) =>
      prev.map((row) => {
        const match = duplicateCerts.find((c) => c.originalPdfPage === row.pageNumber);
        if (!match) return row;
        return {
          ...row,
          fullName: match.student.fullName,
          courseName: match.courseName,
          programType: match.programType,
          startDate: match.startDate,
          completionDate: match.completionDate,
          durationDays: match.durationDays,
          durationLabel: match.durationLabel,
          issueDate: match.issueDate || "",
          issuedBy: match.issuedBy,
          publicStudentId: match.student.publicStudentId,
          certificateId: match.certificateId,
          verificationToken: match.verificationToken,
          verificationUrl: match.verificationUrl,
          placement: match.qrPlacementConfig || row.placement,
          status: "Issued",
        };
      })
    );
    await adminFetch("/api/admin/audit-logs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "REPROCESS_PDF",
        targetType: "BATCH",
        targetId: pdfFingerprint,
        details: `Reprocessed ${duplicateCerts.length} certificates using existing tokens.`,
      }),
    });
    toast({
      title: "Reprocessed with Existing Tokens",
      description: "Existing Student IDs and QR verification tokens have been loaded for stamping.",
    });
  };

  const createManualRow = (pageNumber: number): ExtractedCertificateRow => ({
    pageNumber,
    pageWidth: 842,
    pageHeight: 595,
    rotation: 0,
    fullName: "",
    courseName: "",
    programType: "Internship Training",
    startDate: "",
    completionDate: "",
    durationDays: 0,
    durationLabel: "",
    issueDate: "",
    issuedBy: "VY NEXTGEN TECHNOLOGY",
    rawText: "",
    needsOcr: false,
    extractionConfidence: "high",
    status: "Needs Review",
    placement: getDefaultQrPlacement(842, 595),
  });

  const handleStartManualEntry = () => {
    const manualFingerprint = `manual-${
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
    }`;
    setPdfBytes(null);
    setPdfFileName("");
    setDuplicateCerts(null);
    setIssuedBatch(null);
    setPdfFingerprint(manualFingerprint);
    setRows([createManualRow(1)]);
    setSelectedPage(1);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleAddManualRow = () => {
    setRows((prev) => {
      const nextPage =
        prev.length > 0 ? Math.max(...prev.map((r) => r.pageNumber)) + 1 : 1;
      return [...prev, createManualRow(nextPage)];
    });
  };

  const handleRemoveManualRow = (pageNumber: number) => {
    setRows((prev) => {
      const remaining = prev
        .filter((r) => r.pageNumber !== pageNumber)
        .map((r, idx) => ({ ...r, pageNumber: idx + 1 }));
      if (remaining.length === 0) {
        setPdfFingerprint("");
      }
      return remaining;
    });
  };

  const handleConfirmAndGenerate = async () => {
    if (rows.length === 0) return;

    const incomplete = rows.filter(
      (r) =>
        !r.fullName.trim() ||
        !r.courseName.trim() ||
        !r.startDate.trim() ||
        !r.completionDate.trim() ||
        r.durationDays <= 0
    );
    if (incomplete.length > 0) {
      toast({
        title: "Review Required",
        description: `Page(s) ${incomplete.map((r) => r.pageNumber).join(", ")} are missing required student, course, or valid date fields.`,
        variant: "destructive",
      });
      return;
    }

    setIssuing(true);
    try {
      const payload = {
        items: rows.map((r) => ({
          fullName: r.fullName.trim(),
          courseName: r.courseName.trim(),
          programType: r.programType.trim() || "Internship Training",
          startDate: r.startDate.trim(),
          completionDate: r.completionDate.trim(),
          durationDays: r.durationDays,
          durationLabel: r.durationLabel || `${r.durationDays} days`,
          issueDate: r.issueDate.trim() ? r.issueDate.trim() : null,
          issuedBy: r.issuedBy.trim() || "VY NEXTGEN TECHNOLOGY",
          originalPdfPage: r.pageNumber,
          sourceFileFingerprint:
            pdfFingerprint ||
            `manual-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
          qrPlacementConfig:
            r.placement || getDefaultQrPlacement(r.pageWidth, r.pageHeight),
          publicVerificationConsent: true,
        })),
      };

      const res = await adminFetch("/api/admin/certificates/issue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Issuance Failed", description: data.message, variant: "destructive" });
        return;
      }

      const issued: CertificateWithStudent[] = data.certificates;
      setIssuedBatch(issued);
      setDuplicateCerts(null);
      setRows((prev) =>
        prev.map((row) => {
          const match = issued.find((c) => c.originalPdfPage === row.pageNumber);
          if (!match) return row;
          return {
            ...row,
            publicStudentId: match.student.publicStudentId,
            certificateId: match.certificateId,
            verificationToken: match.verificationToken,
            verificationUrl: match.verificationUrl,
            status: "Issued",
          };
        })
      );

      toast({
        title: "QR Codes & Student IDs Generated",
        description: pdfBytes
          ? `Successfully issued ${issued.length} certificate record(s). Ready to download stamped PDFs.`
          : `Successfully issued ${issued.length} certificate record(s). Ready to download QR PNGs or export.`,
      });
    } catch {
      toast({
        title: "Error",
        description: "Failed to issue certificates.",
        variant: "destructive",
      });
    } finally {
      setIssuing(false);
    }
  };

  const getStampableRecords = (): StampableRecord[] => {
    return rows
      .filter((r) => r.publicStudentId && r.verificationUrl && r.certificateId)
      .map((r) => ({
        pageNumber: r.pageNumber,
        studentName: r.fullName,
        publicStudentId: r.publicStudentId!,
        certificateId: r.certificateId!,
        verificationUrl: r.verificationUrl!,
        placement: r.placement || getDefaultQrPlacement(r.pageWidth, r.pageHeight),
      }));
  };

  const handleDownloadCompletePdf = async () => {
    if (!pdfBytes) return;
    const records = getStampableRecords();
    if (records.length === 0) return;

    const stampedBytes = await stampCompletePdf(pdfBytes, records);
    const baseName = pdfFileName.replace(/\.pdf$/i, "") || "VY_Certificates";
    triggerBlobDownload(
      new Blob([stampedBytes as unknown as BlobPart], { type: "application/pdf" }),
      `${baseName}_VY_CERTIFY_Stamped.pdf`
    );
  };

  const handleDownloadSinglePdf = async (row: ExtractedCertificateRow) => {
    if (!pdfBytes || !row.publicStudentId || !row.verificationUrl || !row.certificateId) return;
    const rec: StampableRecord = {
      pageNumber: row.pageNumber,
      studentName: row.fullName,
      publicStudentId: row.publicStudentId,
      certificateId: row.certificateId,
      verificationUrl: row.verificationUrl,
      placement: row.placement || getDefaultQrPlacement(row.pageWidth, row.pageHeight),
    };
    const singleBytes = await createSingleStampedPdf(pdfBytes, rec);
    const filename = makeSafeFilename(row.fullName, row.publicStudentId, row.certificateId, "pdf");
    triggerBlobDownload(
      new Blob([singleBytes as unknown as BlobPart], { type: "application/pdf" }),
      filename
    );
  };

  const handleDownloadQrPng = async (
    certId: number,
    fullName: string,
    publicStudentId: string
  ) => {
    try {
      const res = await adminFetch(`/api/admin/certificates/${certId}/qr`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: "Failed to fetch QR code." }));
        toast({
          title: "QR Download Failed",
          description: err.message || "Unauthorized or server error.",
          variant: "destructive",
        });
        return;
      }
      const blob = await res.blob();
      const safeName = fullName.replace(/[^a-z0-9]+/gi, "_");
      triggerBlobDownload(blob, `${safeName}_${publicStudentId}_QR.png`);
    } catch {
      toast({
        title: "QR Download Failed",
        description: "Network error while downloading QR code.",
        variant: "destructive",
      });
    }
  };

  const handleDownloadAllZip = async () => {
    if (!pdfBytes) return;
    const records = getStampableRecords();
    if (records.length === 0) return;
    setZipProgress({ done: 0, total: records.length });
    try {
      const zipBlob = await buildZipOfIndividualPdfs(pdfBytes, records, (done, total) => {
        setZipProgress({ done, total });
      });
      const baseName = pdfFileName.replace(/\.pdf$/i, "") || "VY_Certificates";
      triggerBlobDownload(zipBlob, `${baseName}_Individual_Certificates.zip`);
    } finally {
      setZipProgress(null);
    }
  };

  const handleSaveEdit = async () => {
    if (!editingCert) return;
    const dur = calculateInclusiveDuration(editForm.startDate, editForm.completionDate);
    const res = await adminFetch(`/api/admin/certificates/${editingCert.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        publicStudentId: editForm.publicStudentId,
        certificateId: editForm.certificateId,
        fullName: editForm.fullName,
        courseName: editForm.courseName,
        programType: editForm.programType,
        startDate: editForm.startDate,
        completionDate: editForm.completionDate,
        durationDays: dur.days || editingCert.durationDays,
        durationLabel: dur.label || editingCert.durationLabel,
        issueDate: editForm.issueDate.trim() ? editForm.issueDate.trim() : null,
        publicVerificationConsent: editForm.publicVerificationConsent,
      }),
    });
    if (!res.ok) {
      const d = await res.json();
      toast({ title: "Update failed", description: d.message, variant: "destructive" });
      return;
    }
    setEditingCert(null);
    await fetchManagedCerts();
    toast({
      title: "Record Updated",
      description:
        "Existing QR code continues to work. If printed PDF text changed, upload a corrected original PDF and reprocess.",
    });
  };

  const handleRevoke = async () => {
    if (!revokingCert) return;
    const res = await adminFetch(`/api/admin/certificates/${revokingCert.id}/revoke`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: revokeReason.trim() || "Revoked by administrator" }),
    });
    if (!res.ok) {
      const d = await res.json();
      toast({ title: "Revocation failed", description: d.message, variant: "destructive" });
      return;
    }
    setRevokingCert(null);
    setRevokeReason("");
    await fetchManagedCerts();
    toast({ title: "Certificate Revoked" });
  };

  const handleRestore = async (cert: CertificateWithStudent) => {
    const res = await adminFetch(`/api/admin/certificates/${cert.id}/restore`, {
      method: "POST",
    });
    if (res.ok) {
      await fetchManagedCerts();
      toast({ title: "Certificate Restored" });
    }
  };

  const handleDeleteSingleCert = async () => {
    if (!deletingCert) return;
    setDeletingCertBusy(true);
    try {
      const res = await adminFetch(`/api/admin/certificates/${deletingCert.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({
          title: "Delete Failed",
          description: data.message || "Could not delete certificate.",
          variant: "destructive",
        });
        return;
      }
      const deletedId = deletingCert.id;
      const deletedCertCode = deletingCert.certificateId;
      setDeletingCert(null);
      await fetchManagedCerts();
      setIssuedBatch((prev) =>
        prev ? prev.filter((c) => c.id !== deletedId) : null
      );
      toast({
        title: "Certificate Deleted",
        description: `Deleted ${deletedCertCode} and re-ordered remaining IDs.`,
      });
    } catch {
      toast({
        title: "Error",
        description: "Network error while deleting certificate.",
        variant: "destructive",
      });
    } finally {
      setDeletingCertBusy(false);
    }
  };

  const handleRemoveAll = async () => {
    setRemovingAll(true);
    try {
      const res = await adminFetch("/api/admin/certificates", {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          title: "Removal failed",
          description: data.message || "Could not remove issued certificates.",
          variant: "destructive",
        });
        return;
      }
      setRemoveAllOpen(false);
      setManagedCerts([]);
      setIssuedBatch(null);
      setDuplicateCerts(null);
      toast({
        title: "All Issued Certificates Removed",
        description: `Removed ${data.deletedCertificates ?? 0} certificate(s) and ${data.deletedStudents ?? 0} student record(s).`,
      });
    } catch {
      toast({
        title: "Error",
        description: "Unable to reach server.",
        variant: "destructive",
      });
    } finally {
      setRemovingAll(false);
    }
  };

  const distinctCourses = useMemo(() => {
    const set = new Set(managedCerts.map((c) => c.courseName));
    return Array.from(set).sort();
  }, [managedCerts]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-white">
        <Navigation />
        <div className="pt-32 flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-cyan-400" />
          <p className="text-sm text-slate-400">Checking administrator session...</p>
        </div>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="min-h-screen bg-slate-950 text-white">
        <Navigation />
        <div className="pt-28 pb-20 px-4 flex items-center justify-center">
          <div className="w-full max-w-md bg-slate-900/90 border border-slate-800 rounded-2xl p-8 shadow-2xl space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center">
                <ShieldCheck className="w-6 h-6 text-cyan-400" />
              </div>
              <div>
                <h1 className="text-xl font-black tracking-tight text-white">
                  VY CERTIFY Admin
                </h1>
                <p className="text-xs text-slate-400">
                  Authorized certificate issuance & management
                </p>
              </div>
            </div>

            {!adminConfigured && (
              <div className="rounded-xl bg-amber-950/50 border border-amber-500/40 p-3 text-xs text-amber-200 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>
                  Administrator credentials are not configured. Set{" "}
                  <code className="font-mono">ADMIN_PASSWORD</code> in your server environment.
                </span>
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <Label className="text-xs text-slate-300">
                  {authMode === "supabase" ? "Admin Email (Supabase Auth)" : "Username"}
                </Label>
                <Input
                  type={authMode === "supabase" ? "email" : "text"}
                  value={loginUser}
                  onChange={(e) => setLoginUser(e.target.value)}
                  placeholder={authMode === "supabase" ? "admin@vynextgentechnology.in" : "admin"}
                  required
                  className="mt-1 bg-slate-950 border-slate-700 text-white"
                />
              </div>
              <div>
                <Label className="text-xs text-slate-300">Password</Label>
                <Input
                  type="password"
                  value={loginPass}
                  onChange={(e) => setLoginPass(e.target.value)}
                  required
                  className="mt-1 bg-slate-950 border-slate-700 text-white"
                />
              </div>
              <Button
                type="submit"
                disabled={loginSubmitting || !adminConfigured}
                className="w-full bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold"
              >
                {loginSubmitting ? "Signing in..." : "Sign In to Dashboard"}
              </Button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Navigation />

      <main className="container mx-auto px-4 lg:px-8 pt-28 pb-20 space-y-8">
        {/* Header Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 text-xs font-mono mb-2">
              <QrCode className="w-3.5 h-3.5" />
              <span>VY CERTIFY • ADMIN CONSOLE</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              Certificate QR Integration & Management
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Upload externally designed certificate PDFs, extract student records, and stamp verified QR codes without altering original layouts.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-400">
              Signed in as <strong className="text-white">{adminUsername}</strong>
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={handleLogout}
              className="border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
            >
              <LogOut className="w-4 h-4 mr-1.5" />
              Logout
            </Button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2">
          <Button
            variant={activeTab === "upload" ? "default" : "outline"}
            onClick={() => setActiveTab("upload")}
            className={
              activeTab === "upload"
                ? "bg-cyan-500 text-slate-950 font-bold hover:bg-cyan-400"
                : "border-slate-800 bg-slate-900 text-slate-300"
            }
          >
            <Upload className="w-4 h-4 mr-2" />
            Upload & Stamp PDF
          </Button>
          <Button
            variant={activeTab === "manage" ? "default" : "outline"}
            onClick={() => setActiveTab("manage")}
            className={
              activeTab === "manage"
                ? "bg-cyan-500 text-slate-950 font-bold hover:bg-cyan-400"
                : "border-slate-800 bg-slate-900 text-slate-300"
            }
          >
            <FileCheck2 className="w-4 h-4 mr-2" />
            Manage Issued Certificates
          </Button>
          <Button
            variant={activeTab === "audit" ? "default" : "outline"}
            onClick={() => setActiveTab("audit")}
            className={
              activeTab === "audit"
                ? "bg-cyan-500 text-slate-950 font-bold hover:bg-cyan-400"
                : "border-slate-800 bg-slate-900 text-slate-300"
            }
          >
            <History className="w-4 h-4 mr-2" />
            Audit Logs
          </Button>
        </div>

        {/* TAB 1: UPLOAD & STAMP */}
        {activeTab === "upload" && (
          <div className="space-y-8">
            {/* Upload Box */}
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0];
                if (file) handlePdfSelected(file);
              }}
              className="border-2 border-dashed border-slate-700 hover:border-cyan-500/60 bg-slate-900/50 rounded-2xl p-8 text-center transition-colors"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,application/pdf"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handlePdfSelected(file);
                }}
              />
              <Upload className="w-10 h-10 text-cyan-400 mx-auto mb-3" />
              <h2 className="text-lg font-bold text-white">
                {pdfFileName
                  ? `Loaded: ${pdfFileName}`
                  : rows.length > 0
                  ? "Manual Certificate Entry Mode (No PDF)"
                  : "Upload Completed Certificate PDF"}
              </h2>
              <p className="text-xs text-slate-400 mt-1 max-w-lg mx-auto">
                Supports single-page and multi-page certificate PDFs (up to 50 MB), or enter certificate details manually without uploading a PDF.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                <Button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={extracting}
                  className="bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold"
                >
                  {extracting ? "Extracting..." : "Select Certificate PDF"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleStartManualEntry}
                  disabled={extracting}
                  className="border-slate-600 bg-slate-950/80 text-slate-200 hover:bg-slate-800 hover:text-white"
                >
                  <Plus className="w-4 h-4 mr-1.5" />
                  Add Manually Without PDF
                </Button>
              </div>
              {extracting && (
                <div className="mt-4 text-xs font-mono text-cyan-300">
                  Processing page {extractProgress.current} of {extractProgress.total || "?"}...
                </div>
              )}
            </div>

            {/* Duplicate PDF Warning */}
            {duplicateCerts && duplicateCerts.length > 0 && !issuedBatch && (
              <div className="rounded-2xl bg-amber-950/40 border border-amber-500/40 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-sm font-bold text-amber-200">
                      Duplicate PDF Detected ({duplicateCerts.length} existing certificate record
                      {duplicateCerts.length === 1 ? "" : "s"})
                    </h3>
                    <p className="text-xs text-amber-200/80 mt-1">
                      This exact PDF was already processed. You can reprocess it using the existing verification tokens and Student IDs, or continue to issue fresh certificates.
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  onClick={handleReprocessExisting}
                  className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold shrink-0"
                >
                  Reprocess with Existing Tokens
                </Button>
              </div>
            )}

            {/* Editable Extraction Review Table */}
            {rows.length > 0 && (
              <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-bold text-white">
                      Student Details Review ({rows.length} page{rows.length === 1 ? "" : "s"})
                    </h3>
                    <p className="text-xs text-slate-400">
                      Verify and edit extracted fields before generating permanent Student IDs and QR codes. Issue Date is left blank unless confirmed.
                    </p>
                  </div>

                  {!issuedBatch ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {!pdfBytes && (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={handleAddManualRow}
                          disabled={issuing}
                          className="border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800"
                        >
                          <Plus className="w-4 h-4 mr-1.5" />
                          Add Row
                        </Button>
                      )}
                      <Button
                        type="button"
                        onClick={handleConfirmAndGenerate}
                        disabled={issuing}
                        className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold"
                      >
                        {issuing ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            Generating...
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-4 h-4 mr-2" />
                            Confirm & Generate QR Codes
                          </>
                        )}
                      </Button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      {pdfBytes && (
                        <>
                          <Button
                            type="button"
                            onClick={handleDownloadCompletePdf}
                            className="bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold"
                          >
                            <Download className="w-4 h-4 mr-1.5" />
                            Download Complete Stamped PDF
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            onClick={handleDownloadAllZip}
                            disabled={Boolean(zipProgress)}
                            className="border-slate-700 bg-slate-950 text-white"
                          >
                            <FileArchive className="w-4 h-4 mr-1.5" />
                            {zipProgress
                              ? `Zipping ${zipProgress.done}/${zipProgress.total}...`
                              : "Download All (ZIP)"}
                          </Button>
                        </>
                      )}
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => exportCertificatesToCsv(issuedBatch)}
                        className="border-slate-700 bg-slate-950 text-white"
                      >
                        CSV
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => exportCertificatesToExcel(issuedBatch)}
                        className="border-slate-700 bg-slate-950 text-white"
                      >
                        <FileSpreadsheet className="w-4 h-4 mr-1.5" />
                        Excel
                      </Button>
                    </div>
                  )}
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 uppercase tracking-wider">
                        <th className="py-2.5 px-2">Page</th>
                        <th className="py-2.5 px-2 min-w-[170px]">Student Name</th>
                        <th className="py-2.5 px-2 min-w-[160px]">Course Name</th>
                        <th className="py-2.5 px-2 min-w-[140px]">Program Type</th>
                        <th className="py-2.5 px-2 min-w-[110px]">Start Date</th>
                        <th className="py-2.5 px-2 min-w-[110px]">Completion</th>
                        <th className="py-2.5 px-2">Duration</th>
                        <th className="py-2.5 px-2 min-w-[110px]">Issue Date</th>
                        <th className="py-2.5 px-2">Student ID</th>
                        <th className="py-2.5 px-2">Status / Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {rows.map((row) => {
                        const issuedMatch = issuedBatch?.find(
                          (c) => c.originalPdfPage === row.pageNumber
                        );
                        return (
                          <tr
                            key={row.pageNumber}
                            onClick={() => setSelectedPage(row.pageNumber)}
                            className={`hover:bg-slate-800/40 cursor-pointer ${
                              selectedPage === row.pageNumber ? "bg-cyan-950/20" : ""
                            }`}
                          >
                            <td className="py-2 px-2 font-mono font-bold text-cyan-400">
                              #{row.pageNumber}
                            </td>
                            <td className="py-2 px-2">
                              <Input
                                value={row.fullName}
                                disabled={Boolean(issuedBatch)}
                                onChange={(e) =>
                                  updateRowField(row.pageNumber, "fullName", e.target.value)
                                }
                                placeholder="Student full name"
                                className="h-8 bg-slate-950 border-slate-700 text-white text-xs"
                              />
                            </td>
                            <td className="py-2 px-2">
                              <Input
                                value={row.courseName}
                                disabled={Boolean(issuedBatch)}
                                onChange={(e) =>
                                  updateRowField(row.pageNumber, "courseName", e.target.value)
                                }
                                placeholder="Course name"
                                className="h-8 bg-slate-950 border-slate-700 text-white text-xs"
                              />
                            </td>
                            <td className="py-2 px-2">
                              <Input
                                value={row.programType}
                                disabled={Boolean(issuedBatch)}
                                onChange={(e) =>
                                  updateRowField(row.pageNumber, "programType", e.target.value)
                                }
                                className="h-8 bg-slate-950 border-slate-700 text-white text-xs"
                              />
                            </td>
                            <td className="py-2 px-2">
                              <Input
                                value={row.startDate}
                                disabled={Boolean(issuedBatch)}
                                onChange={(e) =>
                                  updateRowField(row.pageNumber, "startDate", e.target.value)
                                }
                                placeholder="DD/MM/YYYY"
                                className="h-8 bg-slate-950 border-slate-700 text-white text-xs font-mono"
                              />
                            </td>
                            <td className="py-2 px-2">
                              <Input
                                value={row.completionDate}
                                disabled={Boolean(issuedBatch)}
                                onChange={(e) =>
                                  updateRowField(row.pageNumber, "completionDate", e.target.value)
                                }
                                placeholder="DD/MM/YYYY"
                                className="h-8 bg-slate-950 border-slate-700 text-white text-xs font-mono"
                              />
                            </td>
                            <td className="py-2 px-2 whitespace-nowrap font-mono text-slate-300">
                              {row.durationLabel || "—"}
                            </td>
                            <td className="py-2 px-2">
                              <Input
                                value={row.issueDate}
                                disabled={Boolean(issuedBatch)}
                                onChange={(e) =>
                                  updateRowField(row.pageNumber, "issueDate", e.target.value)
                                }
                                placeholder="Optional"
                                className="h-8 bg-slate-950 border-slate-700 text-white text-xs font-mono"
                              />
                            </td>
                            <td className="py-2 px-2 font-mono text-cyan-300 whitespace-nowrap">
                              {row.publicStudentId || "Auto on confirm"}
                            </td>
                            <td className="py-2 px-2 whitespace-nowrap space-x-1.5">
                              <Badge
                                variant={
                                  row.status === "Issued"
                                    ? "default"
                                    : row.status === "Needs Review"
                                    ? "destructive"
                                    : "secondary"
                                }
                                className="text-[10px]"
                              >
                                {row.status}
                              </Badge>
                              {!issuedBatch && pdfBytes && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  disabled={ocrBusyPage === row.pageNumber}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleRunOcr(row.pageNumber);
                                  }}
                                  className="h-7 px-2 text-[11px] text-cyan-400"
                                  title="Run local Tesseract OCR on this page"
                                >
                                  <Sparkles className="w-3 h-3 mr-1" />
                                  {ocrBusyPage === row.pageNumber ? "OCR..." : "OCR"}
                                </Button>
                              )}
                              {!issuedBatch && !pdfBytes && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleRemoveManualRow(row.pageNumber);
                                  }}
                                  className="h-7 px-2 text-[11px] text-rose-400 hover:text-rose-300"
                                  title="Remove this manual entry"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </Button>
                              )}
                              {issuedBatch && issuedMatch && (
                                <>
                                  {pdfBytes && (
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleDownloadSinglePdf(row);
                                      }}
                                      className="h-7 px-2 text-[11px] border-slate-700 bg-slate-950 text-white"
                                    >
                                      PDF
                                    </Button>
                                  )}
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDownloadQrPng(
                                        issuedMatch.id,
                                        issuedMatch.student.fullName,
                                        issuedMatch.student.publicStudentId
                                      );
                                    }}
                                    className="h-7 px-2 text-[11px] border-slate-700 bg-slate-950 text-cyan-300 hover:bg-slate-800"
                                  >
                                    QR PNG
                                  </Button>
                                </>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Live Draggable QR Placement Preview */}
            {pdfBytes && rows.length > 0 && (
              <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 space-y-4">
                <div>
                  <h3 className="text-lg font-bold text-white">
                    Live QR Code & Student ID Placement Preview
                  </h3>
                  <p className="text-xs text-slate-400">
                    Default placement uses the lower-left blank area above company contact details (25 mm × 25 mm). Drag or adjust coordinates as needed.
                  </p>
                </div>
                <QrPlacementPreview
                  pdfBytes={pdfBytes}
                  rows={rows}
                  selectedPage={selectedPage}
                  onSelectPage={setSelectedPage}
                  applyToAllPages={applyToAllPages}
                  onToggleApplyToAll={setApplyToAllPages}
                  onUpdatePlacement={(pageNum, placement) =>
                    setRows((prev) =>
                      prev.map((r) => (r.pageNumber === pageNum ? { ...r, placement } : r))
                    )
                  }
                  onApplyPlacementToAll={(placement: QrPlacementConfig) =>
                    setRows((prev) => prev.map((r) => ({ ...r, placement })))
                  }
                />
              </div>
            )}
          </div>
        )}

        {/* TAB 2: MANAGE ISSUED CERTIFICATES */}
        {activeTab === "manage" && (
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 flex-1">
                <div>
                  <Label className="text-xs text-slate-400">Search Name / Student ID / Cert ID</Label>
                  <div className="relative mt-1">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                    <Input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="VY-STU-2026-..."
                      className="pl-8 h-9 bg-slate-950 border-slate-700 text-white text-xs"
                    />
                  </div>
                </div>
                <div>
                  <Label className="text-xs text-slate-400">Course</Label>
                  <Select value={courseFilter} onValueChange={setCourseFilter}>
                    <SelectTrigger className="mt-1 h-9 bg-slate-950 border-slate-700 text-white text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">All Courses</SelectItem>
                      {distinctCourses.map((c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs text-slate-400">Status</Label>
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="mt-1 h-9 bg-slate-950 border-slate-700 text-white text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">All Statuses</SelectItem>
                      <SelectItem value="VALID">VALID</SelectItem>
                      <SelectItem value="REVOKED">REVOKED</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs text-slate-400">Date Filter</Label>
                  <Input
                    value={dateFilter}
                    onChange={(e) => setDateFilter(e.target.value)}
                    placeholder="e.g. 06/2026"
                    className="mt-1 h-9 bg-slate-950 border-slate-700 text-white text-xs"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  onClick={fetchManagedCerts}
                  className="h-9 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs"
                >
                  Apply Filters
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => exportCertificatesToCsv(managedCerts)}
                  className="h-9 border-slate-700 bg-slate-950 text-white text-xs"
                >
                  CSV
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => exportCertificatesToExcel(managedCerts)}
                  className="h-9 border-slate-700 bg-slate-950 text-white text-xs"
                >
                  Excel
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={managedCerts.length === 0}
                  onClick={() => setRemoveAllOpen(true)}
                  className="h-9 text-xs"
                >
                  <Trash2 className="w-3.5 h-3.5 mr-1.5" />
                  Remove All
                </Button>
              </div>
            </div>

            {loadingCerts ? (
              <div className="py-12 text-center text-sm text-slate-400">
                Loading certificate records...
              </div>
            ) : managedCerts.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-400">
                No issued certificates found matching the current filters.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400 uppercase tracking-wider">
                      <th className="py-2.5 px-2">Student ID</th>
                      <th className="py-2.5 px-2">Certificate ID</th>
                      <th className="py-2.5 px-2">Student Name</th>
                      <th className="py-2.5 px-2">Course</th>
                      <th className="py-2.5 px-2">Dates</th>
                      <th className="py-2.5 px-2">Status</th>
                      <th className="py-2.5 px-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {managedCerts.map((cert) => (
                      <tr key={cert.id} className="hover:bg-slate-800/30">
                        <td className="py-2.5 px-2 font-mono text-cyan-300">
                          {cert.student.publicStudentId}
                        </td>
                        <td className="py-2.5 px-2 font-mono text-slate-300">
                          {cert.certificateId}
                        </td>
                        <td className="py-2.5 px-2 font-semibold text-white">
                          {cert.student.fullName}
                        </td>
                        <td className="py-2.5 px-2 text-slate-200">{cert.courseName}</td>
                        <td className="py-2.5 px-2 font-mono text-slate-400">
                          {cert.startDate} – {cert.completionDate} ({cert.durationLabel})
                        </td>
                        <td className="py-2.5 px-2">
                          <Badge
                            variant={cert.status === "VALID" ? "default" : "destructive"}
                            className="text-[10px]"
                          >
                            {cert.status}
                          </Badge>
                        </td>
                        <td className="py-2.5 px-2 text-right space-x-1.5 whitespace-nowrap">
                          <a
                            href={`/verify/${cert.verificationToken}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center h-7 px-2 rounded border border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800"
                          >
                            Verify
                          </a>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              handleDownloadQrPng(
                                cert.id,
                                cert.student.fullName,
                                cert.student.publicStudentId
                              )
                            }
                            className="h-7 px-2 border-slate-700 bg-slate-950 text-cyan-300 hover:bg-slate-800"
                          >
                            QR PNG
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 px-2 border-slate-700 bg-slate-950 text-white"
                            onClick={() => {
                              setEditingCert(cert);
                              setEditForm({
                                publicStudentId: cert.student.publicStudentId,
                                certificateId: cert.certificateId,
                                fullName: cert.student.fullName,
                                courseName: cert.courseName,
                                programType: cert.programType,
                                startDate: cert.startDate,
                                completionDate: cert.completionDate,
                                issueDate: cert.issueDate || "",
                                publicVerificationConsent: cert.student.publicVerificationConsent,
                              });
                            }}
                          >
                            <Edit3 className="w-3 h-3 mr-1" />
                            Edit
                          </Button>
                          {cert.status === "VALID" ? (
                            <Button
                              type="button"
                              variant="destructive"
                              size="sm"
                              className="h-7 px-2"
                              onClick={() => {
                                setRevokingCert(cert);
                                setRevokeReason("");
                              }}
                            >
                              <Ban className="w-3 h-3 mr-1" />
                              Revoke
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-7 px-2 border-emerald-500/40 text-emerald-300 bg-emerald-950/30"
                              onClick={() => handleRestore(cert)}
                            >
                              <RotateCcw className="w-3 h-3 mr-1" />
                              Restore
                            </Button>
                          )}
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 px-2 border-rose-500/40 text-rose-300 bg-rose-950/30 hover:bg-rose-900/50 hover:text-rose-200"
                            onClick={() => setDeletingCert(cert)}
                          >
                            <Trash2 className="w-3 h-3 mr-1" />
                            Delete
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: AUDIT LOGS */}
        {activeTab === "audit" && (
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Administrative Audit Logs</h3>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={fetchAuditLogs}
                className="border-slate-700 bg-slate-950 text-white"
              >
                Refresh
              </Button>
            </div>
            {loadingLogs ? (
              <div className="py-10 text-center text-sm text-slate-400">Loading logs...</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400 uppercase tracking-wider">
                      <th className="py-2 px-2">Timestamp</th>
                      <th className="py-2 px-2">Actor</th>
                      <th className="py-2 px-2">Action</th>
                      <th className="py-2 px-2">Target</th>
                      <th className="py-2 px-2">IP</th>
                      <th className="py-2 px-2">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {auditLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="py-2 px-2 font-mono text-slate-400 whitespace-nowrap">
                          {new Date(log.createdAt).toLocaleString()}
                        </td>
                        <td className="py-2 px-2 text-white font-semibold">{log.actor}</td>
                        <td className="py-2 px-2 font-mono text-cyan-300">{log.action}</td>
                        <td className="py-2 px-2 font-mono text-slate-300">
                          {log.targetType} {log.targetId ? `(${log.targetId})` : ""}
                        </td>
                        <td className="py-2 px-2 font-mono text-slate-400">{log.ipAddress || "—"}</td>
                        <td className="py-2 px-2 text-slate-400 max-w-md truncate">
                          {log.details || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Edit Modal */}
      <Dialog open={Boolean(editingCert)} onOpenChange={(o) => !o && setEditingCert(null)}>
        <DialogContent className="bg-slate-900 border-slate-800 text-white">
          <DialogHeader>
            <DialogTitle>Edit Certificate Record ({editingCert?.certificateId})</DialogTitle>
          </DialogHeader>
          <div className="rounded-lg bg-amber-950/40 border border-amber-500/30 p-3 text-xs text-amber-200">
            Existing QR code continues to work after saving. If this correction affects text printed on the PDF, upload a corrected original PDF and reprocess.
          </div>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-slate-300">Student ID</Label>
                <Input
                  value={editForm.publicStudentId}
                  onChange={(e) =>
                    setEditForm({ ...editForm, publicStudentId: e.target.value })
                  }
                  className="mt-1 bg-slate-950 border-slate-700 text-cyan-300 font-mono"
                />
              </div>
              <div>
                <Label className="text-xs text-slate-300">Certificate ID</Label>
                <Input
                  value={editForm.certificateId}
                  onChange={(e) =>
                    setEditForm({ ...editForm, certificateId: e.target.value })
                  }
                  className="mt-1 bg-slate-950 border-slate-700 text-white font-mono"
                />
              </div>
            </div>
            <div>
              <Label className="text-xs text-slate-300">Student Name</Label>
              <Input
                value={editForm.fullName}
                onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                className="mt-1 bg-slate-950 border-slate-700 text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-slate-300">Course Name</Label>
                <Input
                  value={editForm.courseName}
                  onChange={(e) => setEditForm({ ...editForm, courseName: e.target.value })}
                  className="mt-1 bg-slate-950 border-slate-700 text-white"
                />
              </div>
              <div>
                <Label className="text-xs text-slate-300">Program Type</Label>
                <Input
                  value={editForm.programType}
                  onChange={(e) => setEditForm({ ...editForm, programType: e.target.value })}
                  className="mt-1 bg-slate-950 border-slate-700 text-white"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label className="text-xs text-slate-300">Start Date</Label>
                <Input
                  value={editForm.startDate}
                  onChange={(e) => setEditForm({ ...editForm, startDate: e.target.value })}
                  className="mt-1 bg-slate-950 border-slate-700 text-white font-mono"
                />
              </div>
              <div>
                <Label className="text-xs text-slate-300">Completion Date</Label>
                <Input
                  value={editForm.completionDate}
                  onChange={(e) => setEditForm({ ...editForm, completionDate: e.target.value })}
                  className="mt-1 bg-slate-950 border-slate-700 text-white font-mono"
                />
              </div>
              <div>
                <Label className="text-xs text-slate-300">Issue Date</Label>
                <Input
                  value={editForm.issueDate}
                  onChange={(e) => setEditForm({ ...editForm, issueDate: e.target.value })}
                  placeholder="Optional"
                  className="mt-1 bg-slate-950 border-slate-700 text-white font-mono"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditingCert(null)}>
              Cancel
            </Button>
            <Button onClick={handleSaveEdit} className="bg-cyan-500 text-slate-950 font-bold">
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Revoke Modal */}
      <Dialog open={Boolean(revokingCert)} onOpenChange={(o) => !o && setRevokingCert(null)}>
        <DialogContent className="bg-slate-900 border-slate-800 text-white">
          <DialogHeader>
            <DialogTitle>Revoke Certificate ({revokingCert?.certificateId})</DialogTitle>
          </DialogHeader>
          <p className="text-xs text-slate-300">
            Revoking this certificate will immediately display <strong>REVOKED</strong> when its original QR code or Student ID is verified.
          </p>
          <div>
            <Label className="text-xs text-slate-300">Revocation Reason</Label>
            <Input
              value={revokeReason}
              onChange={(e) => setRevokeReason(e.target.value)}
              placeholder="e.g. Issued in error / Disciplinary revocation"
              className="mt-1 bg-slate-950 border-slate-700 text-white"
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setRevokingCert(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleRevoke}>
              Confirm Revocation
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Single Certificate Modal */}
      <Dialog
        open={Boolean(deletingCert)}
        onOpenChange={(o) => !o && !deletingCertBusy && setDeletingCert(null)}
      >
        <DialogContent className="bg-slate-900 border-slate-800 text-white">
          <DialogHeader>
            <DialogTitle className="text-rose-400 flex items-center gap-2">
              <Trash2 className="w-5 h-5" />
              Delete Certificate ({deletingCert?.certificateId})
            </DialogTitle>
          </DialogHeader>
          <p className="text-xs text-slate-300 leading-relaxed">
            This will permanently delete the certificate for{" "}
            <strong className="text-white">{deletingCert?.student.fullName}</strong> (
            <span className="font-mono">{deletingCert?.student.publicStudentId}</span>). Any QR
            code or verification link for this certificate will stop working.
          </p>
          <DialogFooter>
            <Button
              variant="ghost"
              disabled={deletingCertBusy}
              onClick={() => setDeletingCert(null)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deletingCertBusy}
              onClick={handleDeleteSingleCert}
            >
              {deletingCertBusy ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete Certificate"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Remove All Issued Certificates Modal */}
      <Dialog open={removeAllOpen} onOpenChange={(o) => !o && !removingAll && setRemoveAllOpen(false)}>
        <DialogContent className="bg-slate-900 border-slate-800 text-white">
          <DialogHeader>
            <DialogTitle className="text-rose-400 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5" />
              Remove All Issued Certificates
            </DialogTitle>
          </DialogHeader>
          <p className="text-xs text-slate-300 leading-relaxed">
            This will permanently delete all <strong>{managedCerts.length}</strong> issued certificate record(s) and associated student IDs from the database. Previously stamped QR codes and Student IDs will no longer verify. This action cannot be undone.
          </p>
          <DialogFooter>
            <Button variant="ghost" disabled={removingAll} onClick={() => setRemoveAllOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" disabled={removingAll} onClick={handleRemoveAll}>
              {removingAll ? "Removing..." : "Confirm Remove All"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
