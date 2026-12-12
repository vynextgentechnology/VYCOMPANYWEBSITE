import { useEffect, useRef, useState } from "react";
import { useRoute, useLocation } from "wouter";
import { Navigation } from "@/components/Navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import logoImg from "@assets/vy_nextgen_logo.webp";
import type { PublicVerificationCertificate } from "@shared/schema";
import {
  ShieldCheck,
  ShieldAlert,
  Search,
  Camera,
  Upload,
  X,
  RefreshCw,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ExternalLink,
  Award,
  Calendar,
  Clock,
  Building2,
} from "lucide-react";

type VerifyState = "IDLE" | "LOADING" | "VALID" | "REVOKED" | "NOT_FOUND" | "ERROR";

const TRUSTED_HOSTS = new Set([
  "vynextgentechnology.in",
  "www.vynextgentechnology.in",
  typeof window !== "undefined" ? window.location.hostname : "localhost",
]);

/**
 * Safely extracts a verification token ONLY from trusted company verification URLs
 * or direct token strings. Never redirects to arbitrary decoded URLs.
 */
function extractTrustedToken(rawPayload: string): string | null {
  const trimmed = rawPayload.trim();
  if (!trimmed) return null;

  // Direct token
  if (/^[A-Za-z0-9_-]{16,128}$/.test(trimmed)) {
    return trimmed;
  }

  // Relative /verify/<token>
  const relMatch = trimmed.match(/^\/verify\/([A-Za-z0-9_-]{16,128})$/);
  if (relMatch) return relMatch[1];

  // Full URL: validate origin/hostname against trusted hosts
  try {
    const parsed = new URL(trimmed);
    if (!TRUSTED_HOSTS.has(parsed.hostname.toLowerCase())) {
      return null;
    }
    const pathMatch = parsed.pathname.match(/^\/verify\/([A-Za-z0-9_-]{16,128})$/);
    return pathMatch ? pathMatch[1] : null;
  } catch {
    return null;
  }
}

export default function VerifyCertificate() {
  const [, params] = useRoute("/verify/:verificationToken");
  const [, setLocation] = useLocation();
  const routeToken = params?.verificationToken;

  const [state, setState] = useState<VerifyState>("IDLE");
  const [certificate, setCertificate] = useState<PublicVerificationCertificate | null>(null);
  const [studentCerts, setStudentCerts] = useState<PublicVerificationCertificate[]>([]);
  const [errorMessage, setErrorMessage] = useState("");

  // Method C: Student ID input
  const [studentIdInput, setStudentIdInput] = useState("");

  // Method A: Camera QR Scanner
  const [scannerOpen, setScannerOpen] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [cameras, setCameras] = useState<Array<{ id: string; label: string }>>([]);
  const [activeCameraIdx, setActiveCameraIdx] = useState(0);
  const html5QrRef = useRef<any>(null);
  const scannerRegionId = "vy-certify-qr-reader";

  // Method B: Upload QR Image
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [imageDecoding, setImageDecoding] = useState(false);

  const verifyByToken = async (token: string) => {
    setState("LOADING");
    setErrorMessage("");
    setStudentCerts([]);
    try {
      const res = await fetch(`/api/verify/token/${encodeURIComponent(token)}`);
      if (res.status === 404) {
        setCertificate(null);
        setState("NOT_FOUND");
        return;
      }
      if (!res.ok) {
        setCertificate(null);
        setState("ERROR");
        setErrorMessage("Verification service is temporarily unavailable.");
        return;
      }
      const data = await res.json();
      setCertificate(data.certificate);
      setState(data.state === "REVOKED" ? "REVOKED" : "VALID");
    } catch {
      setCertificate(null);
      setState("ERROR");
      setErrorMessage("Unable to reach verification server.");
    }
  };

  useEffect(() => {
    if (routeToken) {
      verifyByToken(routeToken);
    }
  }, [routeToken]);

  const stopCameraScanner = async () => {
    if (html5QrRef.current) {
      try {
        if (html5QrRef.current.isScanning) {
          await html5QrRef.current.stop();
        }
        await html5QrRef.current.clear();
      } catch {
        // Ignore cleanup errors
      }
      html5QrRef.current = null;
    }
  };

  // Ensure all camera tracks are stopped when leaving the page or closing scanner
  useEffect(() => {
    return () => {
      stopCameraScanner();
    };
  }, []);

  const startCameraScanner = async (cameraIndex = 0) => {
    setCameraError("");
    setScannerOpen(true);

    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      await stopCameraScanner();

      // Wait a tick for the DOM container to mount
      await new Promise((r) => setTimeout(r, 80));
      const scanner = new Html5Qrcode(scannerRegionId);
      html5QrRef.current = scanner;

      let cameraConfig: string | { facingMode: string } = { facingMode: "environment" };
      try {
        const available = await Html5Qrcode.getCameras();
        if (available && available.length > 0) {
          setCameras(available);
          if (cameraIndex > 0 && available[cameraIndex]) {
            cameraConfig = available[cameraIndex].id;
          } else {
            const rear = available.find((c) => /back|rear|environment/i.test(c.label));
            if (rear) {
              cameraConfig = rear.id;
              setActiveCameraIdx(available.indexOf(rear));
            }
          }
        }
      } catch {
        // Fallback to facingMode: environment
      }

      await scanner.start(
        cameraConfig,
        {
          fps: 10,
          qrbox: { width: 240, height: 240 },
          aspectRatio: 1.0,
        },
        async (decodedText: string) => {
          const token = extractTrustedToken(decodedText);
          await stopCameraScanner();
          setScannerOpen(false);
          if (!token) {
            setCertificate(null);
            setState("NOT_FOUND");
            setErrorMessage(
              "The scanned QR code is not a recognized VY NextGen Technology certificate."
            );
            return;
          }
          setLocation(`/verify/${token}`);
          verifyByToken(token);
        },
        () => {
          // Ignore per-frame scan misses
        }
      );
    } catch (err: any) {
      const msg = String(err?.message || err || "");
      if (/permission|notallowed|denied/i.test(msg)) {
        setCameraError(
          "Camera permission was denied. Please allow camera access in your browser settings or upload a QR image instead."
        );
      } else if (/notfound|no camera|requested device not found/i.test(msg)) {
        setCameraError("No camera device was detected on this device.");
      } else {
        setCameraError("Unable to start camera scanner. Ensure HTTPS is enabled or try uploading a QR image.");
      }
    }
  };

  const handleCloseScanner = async () => {
    await stopCameraScanner();
    setScannerOpen(false);
  };

  const handleSwitchCamera = async () => {
    if (cameras.length <= 1) return;
    const nextIdx = (activeCameraIdx + 1) % cameras.length;
    setActiveCameraIdx(nextIdx);
    await startCameraScanner(nextIdx);
  };

  const handleQrImageUpload = async (file: File) => {
    const validTypes = ["image/png", "image/jpeg", "image/jpg", "image/webp"];
    if (!validTypes.includes(file.type)) {
      setState("ERROR");
      setErrorMessage("Unsupported image format. Please upload PNG, JPG, JPEG, or WebP.");
      return;
    }

    setImageDecoding(true);
    setErrorMessage("");
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const tempId = "vy-certify-file-qr-temp";
      let tempEl = document.getElementById(tempId);
      if (!tempEl) {
        tempEl = document.createElement("div");
        tempEl.id = tempId;
        tempEl.style.display = "none";
        document.body.appendChild(tempEl);
      }
      const scanner = new Html5Qrcode(tempId);
      const decodedText = await scanner.scanFile(file, false);
      await scanner.clear();

      const token = extractTrustedToken(decodedText);
      if (!token) {
        setCertificate(null);
        setState("NOT_FOUND");
        setErrorMessage("The uploaded QR image does not match a trusted VY NextGen certificate.");
        return;
      }
      setLocation(`/verify/${token}`);
      await verifyByToken(token);
    } catch {
      setCertificate(null);
      setState("NOT_FOUND");
      setErrorMessage("Could not detect a valid QR code in the uploaded image.");
    } finally {
      setImageDecoding(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleStudentIdLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = studentIdInput.trim().toUpperCase();
    if (!id) return;

    setState("LOADING");
    setErrorMessage("");
    setCertificate(null);
    setStudentCerts([]);

    try {
      const res = await fetch(`/api/verify/student/${encodeURIComponent(id)}`);
      if (res.status === 404) {
        setState("NOT_FOUND");
        return;
      }
      if (!res.ok) {
        setState("ERROR");
        setErrorMessage("Verification temporarily unavailable.");
        return;
      }
      const data = await res.json();
      const list: PublicVerificationCertificate[] = data.certificates || [];
      if (list.length === 0) {
        setState("NOT_FOUND");
        return;
      }
      setStudentCerts(list);
      const first = list[0];
      setCertificate(first);
      setState(first.status === "REVOKED" ? "REVOKED" : "VALID");
    } catch {
      setState("ERROR");
      setErrorMessage("Unable to reach verification server.");
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Navigation />

      <main className="container mx-auto px-4 lg:px-8 pt-28 pb-20 max-w-5xl space-y-10">
        {/* Hero Header */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 text-xs font-mono">
            <ShieldCheck className="w-4 h-4" />
            <span>VY CERTIFY • OFFICIAL VERIFICATION PORTAL</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
            Verify VY NextGen Certificate
          </h1>
          <p className="text-sm text-slate-400 max-w-2xl mx-auto">
            Authenticate internship and training certificates issued by VY NextGen Technology using QR camera scan, QR image upload, or Student ID.
          </p>
        </div>

        {/* Three Verification Methods */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {/* A. Scan QR Code via Camera */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center">
                <Camera className="w-5 h-5 text-cyan-400" />
              </div>
              <h2 className="text-base font-bold text-white">Scan QR Code</h2>
              <p className="text-xs text-slate-400">
                Use your phone or laptop camera to scan the QR code printed on the certificate.
              </p>
            </div>
            <Button
              type="button"
              onClick={() => startCameraScanner(0)}
              className="w-full bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold"
            >
              <Camera className="w-4 h-4 mr-2" />
              Scan QR Code
            </Button>
          </div>

          {/* B. Upload QR Image */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/30 flex items-center justify-center">
                <Upload className="w-5 h-5 text-blue-400" />
              </div>
              <h2 className="text-base font-bold text-white">Upload QR Image</h2>
              <p className="text-xs text-slate-400">
                Upload a photo or screenshot of the certificate QR code (PNG, JPG, WebP). Decoded locally.
              </p>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleQrImageUpload(file);
              }}
            />
            <Button
              type="button"
              variant="outline"
              disabled={imageDecoding}
              onClick={() => fileInputRef.current?.click()}
              className="w-full border-slate-700 bg-slate-950 text-white hover:bg-slate-800"
            >
              <Upload className="w-4 h-4 mr-2" />
              {imageDecoding ? "Decoding..." : "Upload QR Image"}
            </Button>
          </div>

          {/* C. Enter Student ID */}
          <form
            onSubmit={handleStudentIdLookup}
            className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 flex flex-col justify-between space-y-4 sm:col-span-2 lg:col-span-1"
          >
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center">
                <Search className="w-5 h-5 text-emerald-400" />
              </div>
              <h2 className="text-base font-bold text-white">Enter Student ID</h2>
              <p className="text-xs text-slate-400">
                Enter the Student ID printed below the QR code (e.g. VY-STU-2026-000001).
              </p>
            </div>
            <div className="flex gap-2">
              <Input
                value={studentIdInput}
                onChange={(e) => setStudentIdInput(e.target.value)}
                placeholder="VY-STU-2026-000001"
                className="bg-slate-950 border-slate-700 text-white font-mono text-xs"
              />
              <Button
                type="submit"
                className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold shrink-0"
              >
                Verify
              </Button>
            </div>
          </form>
        </div>

        {/* Camera Scanner Modal / Inline Box */}
        {scannerOpen && (
          <div className="bg-slate-900 border border-cyan-500/40 rounded-2xl p-6 space-y-4 max-w-lg mx-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Camera className="w-4 h-4 text-cyan-400" />
                Live QR Camera Scanner
              </h3>
              <div className="flex items-center gap-2">
                {cameras.length > 1 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleSwitchCamera}
                    className="h-8 text-xs border-slate-700 bg-slate-950 text-slate-200"
                  >
                    <RefreshCw className="w-3.5 h-3.5 mr-1" />
                    Switch
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={handleCloseScanner}
                  className="h-8 text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>

            {cameraError ? (
              <div className="rounded-xl bg-rose-950/50 border border-rose-500/40 p-4 text-xs text-rose-200">
                {cameraError}
              </div>
            ) : (
              <div
                id={scannerRegionId}
                className="w-full overflow-hidden rounded-xl bg-black min-h-[280px]"
              />
            )}
          </div>
        )}

        {/* Multiple Certificates Selector (when Student ID has >1 certificate) */}
        {studentCerts.length > 1 && (
          <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 space-y-3">
            <p className="text-xs font-semibold text-slate-300">
              Multiple certificates found for{" "}
              <span className="font-mono text-cyan-300">
                {studentCerts[0].publicStudentId}
              </span>
              . Select a course to inspect:
            </p>
            <div className="flex flex-wrap gap-2">
              {studentCerts.map((c) => (
                <Button
                  key={c.certificateId}
                  type="button"
                  size="sm"
                  variant={certificate?.certificateId === c.certificateId ? "default" : "outline"}
                  onClick={() => {
                    setCertificate(c);
                    setState(c.status === "REVOKED" ? "REVOKED" : "VALID");
                  }}
                  className={
                    certificate?.certificateId === c.certificateId
                      ? "bg-cyan-500 text-slate-950 font-bold"
                      : "border-slate-700 bg-slate-950 text-slate-200"
                  }
                >
                  {c.courseName} ({c.certificateId})
                </Button>
              ))}
            </div>
          </div>
        )}

        {/* Verification Result */}
        {state === "LOADING" && (
          <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-12 text-center space-y-3">
            <div className="w-10 h-10 border-2 border-cyan-500/30 border-t-cyan-400 rounded-full animate-spin mx-auto" />
            <p className="text-sm font-mono text-cyan-300">Verifying certificate record...</p>
          </div>
        )}

        {state === "NOT_FOUND" && (
          <div className="bg-slate-900/80 border border-slate-700 rounded-2xl p-8 text-center space-y-3 max-w-2xl mx-auto">
            <XCircle className="w-12 h-12 text-slate-400 mx-auto" />
            <h2 className="text-xl font-bold text-white">Certificate Not Found</h2>
            <p className="text-sm text-slate-400">
              {errorMessage ||
                "No active or matching certificate record was found for this QR token or Student ID."}
            </p>
          </div>
        )}

        {state === "ERROR" && (
          <div className="bg-amber-950/30 border border-amber-500/40 rounded-2xl p-8 text-center space-y-3 max-w-2xl mx-auto">
            <AlertTriangle className="w-12 h-12 text-amber-400 mx-auto" />
            <h2 className="text-xl font-bold text-amber-200">
              Verification Temporarily Unavailable
            </h2>
            <p className="text-sm text-amber-200/80">
              {errorMessage || "Please try again in a few moments."}
            </p>
          </div>
        )}

        {(state === "VALID" || state === "REVOKED") && certificate && (
          <div
            className={`rounded-2xl border p-6 sm:p-8 shadow-2xl space-y-6 max-w-3xl mx-auto ${
              state === "VALID"
                ? "bg-slate-900/90 border-emerald-500/40"
                : "bg-rose-950/20 border-rose-500/50"
            }`}
          >
            {/* Header with Company Logo & Status Badge */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-5">
              <div className="flex items-center gap-3">
                <div className="h-11 px-2.5 py-1 bg-[#041d57] rounded-xl border border-blue-900/50 flex items-center justify-center">
                  <img
                    src={logoImg}
                    alt="VY NextGen Technology Logo"
                    className="h-full w-auto object-contain"
                  />
                </div>
                <div>
                  <p className="text-sm font-black text-white">VY NextGen Technology</p>
                  <a
                    href={certificate.officialWebsite}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-cyan-400 hover:underline inline-flex items-center gap-1"
                  >
                    {certificate.officialWebsite}
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              {state === "VALID" ? (
                <Badge className="bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 px-3.5 py-1.5 text-xs font-bold gap-1.5 self-start sm:self-auto">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  VALID — Certificate Verified
                </Badge>
              ) : (
                <Badge className="bg-rose-500/20 text-rose-300 border border-rose-500/50 px-3.5 py-1.5 text-xs font-bold gap-1.5 self-start sm:self-auto">
                  <ShieldAlert className="w-4 h-4 text-rose-400" />
                  REVOKED — Certificate Revoked
                </Badge>
              )}
            </div>

            {state === "REVOKED" && certificate.revocationReason && (
              <div className="rounded-xl bg-rose-950/50 border border-rose-500/40 p-3.5 text-xs text-rose-200">
                <strong>Revocation Reason:</strong> {certificate.revocationReason}
              </div>
            )}

            {/* Certificate Details Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-4">
                <p className="text-xs text-slate-400 uppercase tracking-wider">Student Full Name</p>
                <p className="text-base font-bold text-white mt-1">{certificate.studentName}</p>
              </div>

              <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-4">
                <p className="text-xs text-slate-400 uppercase tracking-wider">Student ID</p>
                <p className="text-base font-mono font-bold text-cyan-300 mt-1">
                  {certificate.publicStudentId}
                </p>
              </div>

              <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-4">
                <p className="text-xs text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5 text-cyan-400" />
                  Course Name
                </p>
                <p className="text-base font-semibold text-white mt-1">{certificate.courseName}</p>
              </div>

              <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-4">
                <p className="text-xs text-slate-400 uppercase tracking-wider">Program Type</p>
                <p className="text-base font-semibold text-slate-200 mt-1">
                  {certificate.programType}
                </p>
              </div>

              <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-4">
                <p className="text-xs text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-cyan-400" />
                  Training Period
                </p>
                <p className="text-sm font-mono text-slate-200 mt-1">
                  {certificate.startDate} to {certificate.completionDate}
                </p>
              </div>

              <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-4">
                <p className="text-xs text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-cyan-400" />
                  Duration
                </p>
                <p className="text-sm font-semibold text-slate-200 mt-1">
                  {certificate.durationLabel}
                </p>
              </div>

              <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-4">
                <p className="text-xs text-slate-400 uppercase tracking-wider">Certificate ID</p>
                <p className="text-sm font-mono text-slate-200 mt-1">
                  {certificate.certificateId}
                </p>
              </div>

              <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-4">
                <p className="text-xs text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-cyan-400" />
                  Issued By
                </p>
                <p className="text-sm font-semibold text-slate-200 mt-1">
                  {certificate.issuedBy}
                </p>
              </div>

              {certificate.issueDate && (
                <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-4 sm:col-span-2">
                  <p className="text-xs text-slate-400 uppercase tracking-wider">
                    Certificate Issue Date
                  </p>
                  <p className="text-sm font-mono text-slate-200 mt-1">
                    {certificate.issueDate}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
