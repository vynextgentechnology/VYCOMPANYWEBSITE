import crypto from "crypto";
import type { Request, Response, NextFunction } from "express";
import { rateLimit } from "express-rate-limit";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const COOKIE_NAME = "vy_admin_session";
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

// Ephemeral fallback secret for local development only if SESSION_SECRET is not set
const DEV_EPHEMERAL_SECRET = crypto.randomBytes(32).toString("hex");

function getSessionSecret(): string {
  return process.env.SESSION_SECRET || DEV_EPHEMERAL_SECRET;
}

let cachedSupabaseServer: SupabaseClient | null = null;

export function isSupabaseAuthConfigured(): boolean {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  return Boolean(url && url.trim() && key && key.trim());
}

function getSupabaseServerClient(): SupabaseClient | null {
  if (!isSupabaseAuthConfigured()) return null;
  if (!cachedSupabaseServer) {
    const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL)!.trim();
    const key = (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY)!.trim();
    cachedSupabaseServer = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cachedSupabaseServer;
}

export function isAdminConfigured(): boolean {
  return (
    isSupabaseAuthConfigured() ||
    Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length > 0)
  );
}

export function getAdminUsername(): string {
  return (process.env.ADMIN_USERNAME || "admin").trim();
}

function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyAdminCredentials(username: string, password: string): boolean {
  if (!process.env.ADMIN_PASSWORD || !process.env.ADMIN_PASSWORD.trim()) return false;
  const expectedUser = getAdminUsername();
  const expectedPass = process.env.ADMIN_PASSWORD.trim();
  return timingSafeEqualStr(username.trim(), expectedUser) && timingSafeEqualStr(password, expectedPass);
}

interface SessionPayload {
  sub: string;
  exp: number;
}

export function createSessionToken(username: string): string {
  const payload: SessionPayload = {
    sub: username,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");

  if (!timingSafeEqualStr(sig, expectedSig)) return null;

  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SessionPayload;
    if (!payload.sub || typeof payload.exp !== "number" || Date.now() > payload.exp) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const cookies: Record<string, string> = {};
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

/**
 * Verifies a Supabase JWT from `Authorization: Bearer <token>`.
 * Uses `app_metadata.role === 'admin'` (never `user_metadata`).
 */
export async function verifySupabaseBearerAdmin(req: Request): Promise<string | null> {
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

  if (role === "admin" || (allowlistedEmail && userEmail === allowlistedEmail)) {
    return data.user.email || data.user.id;
  }
  return null;
}

export async function getAuthenticatedAdmin(req: Request): Promise<string | null> {
  // 1. Check Supabase Bearer JWT if configured
  if (isSupabaseAuthConfigured()) {
    const supaAdmin = await verifySupabaseBearerAdmin(req);
    if (supaAdmin) return supaAdmin;
  }

  // 2. Fallback to signed HTTP-only local admin cookie
  const cookies = parseCookies(req.headers.cookie);
  const payload = verifySessionToken(cookies[COOKIE_NAME]);
  return payload ? payload.sub : null;
}

export function setAdminSessionCookie(res: Response, username: string) {
  const token = createSessionToken(username);
  const isProd = process.env.NODE_ENV === "production";
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    maxAge: SESSION_TTL_MS,
    path: "/",
  });
}

export function clearAdminSessionCookie(res: Response) {
  res.clearCookie(COOKIE_NAME, { path: "/" });
}

export async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    const adminUser = await getAuthenticatedAdmin(req);
    if (!adminUser) {
      return res.status(401).json({ message: "Unauthorized. Administrator login required." });
    }
    (req as any).adminUser = adminUser;
    next();
  } catch {
    return res.status(401).json({ message: "Unauthorized. Invalid or expired session." });
  }
}

export const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many login attempts. Please try again later." },
});

export const verifyRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many verification requests. Please wait a moment and try again." },
});
