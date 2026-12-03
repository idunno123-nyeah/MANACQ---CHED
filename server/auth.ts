import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { IncomingMessage } from "node:http";
import type { Role } from "../src/components/mock-data.ts";

const SESSION_COOKIE_NAME = "svms_session";
const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

let cachedSecret: string | null = null;

function getSessionSecret(): string {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16) {
    return process.env.SESSION_SECRET.trim();
  }
  if (cachedSecret) return cachedSecret;
  const secretPath = path.resolve(process.cwd(), "server", ".session-secret");
  try {
    if (fs.existsSync(secretPath)) {
      const existing = fs.readFileSync(secretPath, "utf-8").trim();
      if (existing.length >= 32) {
        cachedSecret = existing;
        return cachedSecret;
      }
    }
    const generated = crypto.randomBytes(32).toString("hex");
    fs.mkdirSync(path.dirname(secretPath), { recursive: true });
    fs.writeFileSync(secretPath, generated, { mode: 0o600 });
    cachedSecret = generated;
    return cachedSecret;
  } catch {
    cachedSecret = crypto.randomBytes(32).toString("hex");
    return cachedSecret;
  }
}

export function isHashedPassword(stored: string): boolean {
  return stored.startsWith("scrypt$");
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(
  plain: string,
  stored: string,
): { valid: boolean; needsRehash: boolean } {
  if (!stored) return { valid: false, needsRehash: false };
  if (stored.startsWith("scrypt$")) {
    const parts = stored.split("$");
    if (parts.length !== 3) return { valid: false, needsRehash: false };
    const [, salt, expectedHex] = parts;
    const derived = crypto.scryptSync(plain, salt, 64);
    const expected = Buffer.from(expectedHex, "hex");
    if (derived.length !== expected.length) {
      return { valid: false, needsRehash: false };
    }
    return {
      valid: crypto.timingSafeEqual(derived, expected),
      needsRehash: false,
    };
  }
  // Legacy plaintext compatibility: validate and signal automatic upgrade to scrypt
  const a = Buffer.from(plain, "utf-8");
  const b = Buffer.from(stored, "utf-8");
  if (a.length !== b.length) return { valid: false, needsRehash: false };
  return {
    valid: crypto.timingSafeEqual(a, b),
    needsRehash: true,
  };
}

export function defaultSeedPasswordForRole(roleName: string): string {
  const normalized = roleName.toLowerCase();
  if (normalized.includes("admin")) return "admin123";
  if (normalized.includes("student")) return "student123";
  return "officer123";
}

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  role: Role;
  roleName: string;
  studentId: string;
  phone: string;
  department: string;
  exp: number;
}

function signToken(encodedPayload: string): string {
  return crypto
    .createHmac("sha256", getSessionSecret())
    .update(encodedPayload)
    .digest("base64url");
}

export function createSessionCookie(payload: Omit<SessionPayload, "exp">): string {
  const full: SessionPayload = {
    ...payload,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(full), "utf-8").toString("base64url");
  const sig = signToken(encoded);
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  return `${SESSION_COOKIE_NAME}=${encoded}.${sig}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`;
}

export function clearSessionCookie(): string {
  return `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export function parseSessionFromRequest(req: IncomingMessage): SessionPayload | null {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return null;
  const cookies = cookieHeader.split(";");
  let rawToken: string | null = null;
  for (const part of cookies) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    if (key === SESSION_COOKIE_NAME) {
      rawToken = part.slice(eq + 1).trim();
      break;
    }
  }
  if (!rawToken) return null;
  const dot = rawToken.indexOf(".");
  if (dot === -1) return null;
  const encoded = rawToken.slice(0, dot);
  const providedSig = rawToken.slice(dot + 1);
  const expectedSig = signToken(encoded);
  const a = Buffer.from(providedSig, "utf-8");
  const b = Buffer.from(expectedSig, "utf-8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf-8"),
    ) as SessionPayload;
    if (!parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function assertValidDbName(name: string): string {
  if (!/^[A-Za-z0-9_]+$/.test(name)) {
    throw new Error(
      `Invalid DB_NAME "${name}". Only letters, numbers, and underscores are allowed.`,
    );
  }
  return name;
}
