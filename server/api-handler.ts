import type { IncomingMessage, ServerResponse } from "node:http";
import fs from "node:fs";
import path from "node:path";
import * as mysqlDb from "./mysql-db.ts";
import {
  clearSessionCookie,
  createSessionCookie,
  parseSessionFromRequest,
  type SessionPayload,
} from "./auth.ts";
import type { Role } from "../src/components/mock-data.ts";

function loadEnvFile() {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf-8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const val = trimmed.slice(eqIndex + 1).trim();
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnvFile();

const activeDb = mysqlDb;
let mysqlReady = false;

async function ensureInitialized() {
  loadEnvFile();
  if (!mysqlReady) {
    await mysqlDb.initDatabase();
    mysqlReady = true;
  }
}

function getDbClientName(): "mysql" {
  return "mysql";
}

function readJsonBody(req: IncomingMessage): Promise<Record<string, any>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
    req.on("end", () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        const text = Buffer.concat(chunks).toString("utf-8");
        resolve(text ? JSON.parse(text) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
}

async function resolveActiveSession(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<mysqlDb.AuthenticatedUser | null> {
  const token: SessionPayload | null = parseSessionFromRequest(req);
  if (!token) {
    sendJson(res, 401, { error: "Authentication required. Please sign in." });
    return null;
  }
  const user = await activeDb.getSessionUserById(token.userId);
  if (!user || user.inactive) {
    res.setHeader("Set-Cookie", clearSessionCookie());
    sendJson(res, 401, {
      error: "Your session has expired or this account is inactive. Please sign in again.",
    });
    return null;
  }
  return user;
}

function requireRole(
  sessionUser: mysqlDb.AuthenticatedUser,
  allowed: Role[],
  res: ServerResponse,
): boolean {
  if (!allowed.includes(sessionUser.role)) {
    sendJson(res, 403, {
      error: "You do not have permission to perform this action.",
    });
    return false;
  }
  return true;
}

function scopeFor(user: mysqlDb.AuthenticatedUser): mysqlDb.BootstrapScope {
  return {
    role: user.role,
    studentId: user.studentId,
    userName: user.name,
    email: user.email,
  };
}

export async function handleApiRequest(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<boolean> {
  const rawUrl = req.url || "";
  if (!rawUrl.startsWith("/api/")) {
    return false;
  }

  const url = new URL(rawUrl, "http://localhost");
  const pathname = url.pathname;
  const method = (req.method || "GET").toUpperCase();

  try {
    try {
      await ensureInitialized();
    } catch (dbErr) {
      const host = process.env.DB_HOST || "127.0.0.1";
      const port = process.env.DB_PORT || "3306";
      const dbName = process.env.DB_NAME || "chmsu_svms";
      const detail =
        dbErr instanceof Error ? dbErr.message : "Connection refused";
      sendJson(res, 503, {
        ok: false,
        dbClient: "mysql",
        error: `Cannot connect to MySQL database (${dbName} at ${host}:${port}). Please start MySQL in XAMPP / MySQL Server and try again. (${detail})`,
      });
      return true;
    }

    // Public health endpoint
    if (method === "GET" && pathname === "/api/health") {
      sendJson(res, 200, {
        ok: true,
        dbClient: getDbClientName(),
        database: process.env.DB_NAME || "chmsu_svms",
      });
      return true;
    }

    // Public login endpoint (supports 8-digit Student ID or CHMSU email)
    if (method === "POST" && pathname === "/api/auth/login") {
      const body = await readJsonBody(req);
      const result = await activeDb.authenticateUser(
        String(body.identifier || body.email || ""),
        String(body.password || ""),
      );
      if (!result) {
        sendJson(res, 401, {
          error:
            "Invalid Student ID, email, or password. Please check your CHMSU credentials and try again.",
        });
        return true;
      }
      if (result.inactive) {
        sendJson(res, 403, {
          error:
            "This CHMSU account is currently inactive. Please contact the System Administrator.",
        });
        return true;
      }
      res.setHeader(
        "Set-Cookie",
        createSessionCookie({
          userId: result.id,
          email: result.email,
          name: result.name,
          role: result.role,
          roleName: result.roleName,
          studentId: result.studentId,
          phone: result.phone,
          department: result.department,
        }),
      );
      sendJson(res, 200, {
        user: result,
        bootstrap: await activeDb.getBootstrapData(scopeFor(result)),
        dbClient: getDbClientName(),
      });
      return true;
    }

    // Session restore endpoint
    if (method === "GET" && pathname === "/api/auth/me") {
      const sessionUser = await resolveActiveSession(req, res);
      if (!sessionUser) return true;
      sendJson(res, 200, {
        user: sessionUser,
        bootstrap: await activeDb.getBootstrapData(scopeFor(sessionUser)),
        dbClient: getDbClientName(),
      });
      return true;
    }

    // Logout endpoint
    if (method === "POST" && pathname === "/api/auth/logout") {
      const token = parseSessionFromRequest(req);
      if (token?.name) {
        await activeDb.addActivityLog(
          token.name,
          "Signed out of CHMSU SVMS",
          "login",
        );
      }
      res.setHeader("Set-Cookie", clearSessionCookie());
      sendJson(res, 200, { ok: true });
      return true;
    }

    // All remaining /api/* endpoints require an authenticated session
    const sessionUser = await resolveActiveSession(req, res);
    if (!sessionUser) return true;
    const scope = scopeFor(sessionUser);

    if (method === "GET" && pathname === "/api/bootstrap") {
      sendJson(res, 200, await activeDb.getBootstrapData(scope));
      return true;
    }

    if (
      (method === "POST" || method === "PUT") &&
      pathname.startsWith("/api/violations")
    ) {
      if (!requireRole(sessionUser, ["admin", "discipline_officer"], res)) {
        return true;
      }
      const body = await readJsonBody(req);
      if (Array.isArray(body.violations)) {
        await activeDb.upsertViolationsBatch(
          body.violations,
          sessionUser.name,
        );
      } else if (body.violation) {
        await activeDb.upsertViolation(body.violation, sessionUser.name);
      }
      sendJson(res, 200, await activeDb.getBootstrapData(scope));
      return true;
    }

    if (
      (method === "POST" || method === "PUT") &&
      pathname.startsWith("/api/appeals")
    ) {
      const body = await readJsonBody(req);
      if (body.appeal) {
        if (sessionUser.role === "student") {
          if (body.appeal.studentId !== sessionUser.studentId) {
            sendJson(res, 403, {
              error: "Students may only submit appeals for their own cases.",
            });
            return true;
          }
          const sanitizedAppeal = {
            ...body.appeal,
            studentId: sessionUser.studentId,
            studentName: sessionUser.name,
            status: "Submitted" as const,
            filedWithin48Hours: undefined,
            escalationNotes: undefined,
            decision: undefined,
            decisionReason: undefined,
            decidedAt: undefined,
          };
          await activeDb.upsertAppeal(sanitizedAppeal, sessionUser.name, {
            isStudentSubmission: true,
          });
        } else {
          if (
            !requireRole(sessionUser, ["admin", "discipline_officer"], res)
          ) {
            return true;
          }
          await activeDb.upsertAppeal(body.appeal, sessionUser.name, {
            modifiedSanction:
              typeof body.modifiedSanction === "string"
                ? body.modifiedSanction
                : undefined,
          });
        }
      }
      sendJson(res, 200, await activeDb.getBootstrapData(scope));
      return true;
    }

    // Exact 8-digit Student ID lookup (returns minimal safe fields only — no private contact/case data)
    if (method === "GET" && pathname.startsWith("/api/students/lookup/")) {
      const studentNo = decodeURIComponent(
        pathname.replace("/api/students/lookup/", ""),
      ).trim();
      if (!/^\d{8}$/.test(studentNo)) {
        sendJson(res, 400, {
          error: "Student ID must be an official 8-digit CHMSU number.",
        });
        return true;
      }
      const match = await activeDb.lookupStudentByNumber(studentNo);
      if (!match) {
        sendJson(res, 404, { error: "No enrolled student found for this ID." });
        return true;
      }
      sendJson(res, 200, { student: match });
      return true;
    }

    // Student Directory CRUD + CSV Import
    if (method === "POST" && pathname === "/api/students/import") {
      if (!requireRole(sessionUser, ["admin", "discipline_officer"], res)) {
        return true;
      }
      const body = await readJsonBody(req);
      const list = Array.isArray(body.students) ? body.students : [];
      const summary = await activeDb.importStudents(list, sessionUser.name);
      sendJson(res, 200, {
        summary,
        bootstrap: await activeDb.getBootstrapData(scope),
      });
      return true;
    }

    if (method === "POST" && pathname === "/api/students") {
      if (!requireRole(sessionUser, ["admin", "discipline_officer"], res)) {
        return true;
      }
      const body = await readJsonBody(req);
      await activeDb.upsertStudent(
        body.student,
        sessionUser.name,
        Boolean(body.createPortalAccount),
      );
      sendJson(res, 200, await activeDb.getBootstrapData(scope));
      return true;
    }

    if (method === "DELETE" && pathname.startsWith("/api/students/")) {
      if (!requireRole(sessionUser, ["admin", "discipline_officer"], res)) {
        return true;
      }
      const id = decodeURIComponent(pathname.replace("/api/students/", ""));
      await activeDb.removeStudent(id, sessionUser.name);
      sendJson(res, 200, await activeDb.getBootstrapData(scope));
      return true;
    }

    // Atomic Incident Report -> Official Violation(s) conversion
    if (method === "POST" && pathname === "/api/incidents/convert") {
      if (!requireRole(sessionUser, ["admin", "discipline_officer"], res)) {
        return true;
      }
      const body = await readJsonBody(req);
      const incidentId = String(body.incidentId || "").trim();
      const studentId = String(body.studentId || "").trim();
      const offenseIds = Array.isArray(body.offenseIds)
        ? body.offenseIds.map((v: unknown) => String(v || "").trim()).filter(Boolean)
        : [];
      const resolutionNotes =
        typeof body.resolutionNotes === "string" ? body.resolutionNotes : undefined;
      const createdViolationIds = await activeDb.convertIncidentToViolations(
        incidentId,
        studentId,
        offenseIds,
        resolutionNotes,
        sessionUser.name,
      );
      sendJson(res, 200, {
        createdViolationIds,
        bootstrap: await activeDb.getBootstrapData(scope),
      });
      return true;
    }

    // Incident Reports (2-stage Student Intake -> OSAS Verification)
    if (method === "POST" && pathname === "/api/incidents") {
      const body = await readJsonBody(req);
      if (body.incident) {
        if (sessionUser.role === "student") {
          const sanitized = {
            ...body.incident,
            reporterStudentId: sessionUser.studentId,
            reporterName: sessionUser.name,
            status: "Pending Verification" as const,
            reviewedBy: undefined,
            notificationDate: undefined,
            meetingDate: undefined,
            promissoryAgreementNotes: undefined,
            preliminaryInquiryDate: undefined,
            writtenNoticeDate: undefined,
            hearingDate: undefined,
            hearingFindings: undefined,
            resolutionNotes: undefined,
            convertedViolationId: undefined,
          };
          // Always force automatic server-side severity classification & block overwrites for student reports
          await activeDb.upsertIncident(sanitized, sessionUser.name, true, true);
        } else {
          if (
            !requireRole(sessionUser, ["admin", "discipline_officer"], res)
          ) {
            return true;
          }
          await activeDb.upsertIncident(body.incident, sessionUser.name, false, false);
        }
      }
      sendJson(res, 200, await activeDb.getBootstrapData(scope));
      return true;
    }

    if (method === "POST" && pathname === "/api/offenses") {
      if (!requireRole(sessionUser, ["admin", "discipline_officer"], res)) {
        return true;
      }
      const body = await readJsonBody(req);
      await activeDb.upsertOffense(body.offense, sessionUser.name);
      sendJson(res, 200, await activeDb.getBootstrapData(scope));
      return true;
    }

    if (method === "DELETE" && pathname.startsWith("/api/offenses/")) {
      if (!requireRole(sessionUser, ["admin", "discipline_officer"], res)) {
        return true;
      }
      const id = decodeURIComponent(pathname.replace("/api/offenses/", ""));
      await activeDb.removeOffense(id, sessionUser.name);
      sendJson(res, 200, await activeDb.getBootstrapData(scope));
      return true;
    }

    if (method === "POST" && pathname === "/api/sanctions") {
      if (!requireRole(sessionUser, ["admin", "discipline_officer"], res)) {
        return true;
      }
      const body = await readJsonBody(req);
      await activeDb.upsertSanction(body.sanction, sessionUser.name);
      sendJson(res, 200, await activeDb.getBootstrapData(scope));
      return true;
    }

    if (method === "DELETE" && pathname.startsWith("/api/sanctions/")) {
      if (!requireRole(sessionUser, ["admin", "discipline_officer"], res)) {
        return true;
      }
      const id = decodeURIComponent(pathname.replace("/api/sanctions/", ""));
      await activeDb.removeSanction(id, sessionUser.name);
      sendJson(res, 200, await activeDb.getBootstrapData(scope));
      return true;
    }

    if (method === "POST" && pathname === "/api/users") {
      if (!requireRole(sessionUser, ["admin"], res)) {
        return true;
      }
      const body = await readJsonBody(req);
      await activeDb.upsertUser(body.user, sessionUser.name, sessionUser.id);
      sendJson(res, 200, await activeDb.getBootstrapData(scope));
      return true;
    }

    if (method === "DELETE" && pathname.startsWith("/api/users/")) {
      if (!requireRole(sessionUser, ["admin"], res)) {
        return true;
      }
      const id = decodeURIComponent(pathname.replace("/api/users/", ""));
      if (id === sessionUser.id) {
        sendJson(res, 400, {
          error: "You cannot delete your own currently signed-in account.",
        });
        return true;
      }
      await activeDb.removeUser(id, sessionUser.name);
      sendJson(res, 200, await activeDb.getBootstrapData(scope));
      return true;
    }

    if (method === "POST" && pathname === "/api/roles") {
      if (!requireRole(sessionUser, ["admin"], res)) {
        return true;
      }
      const body = await readJsonBody(req);
      await activeDb.upsertRole(body.role, sessionUser.name);
      sendJson(res, 200, await activeDb.getBootstrapData(scope));
      return true;
    }

    if (method === "DELETE" && pathname.startsWith("/api/roles/")) {
      if (!requireRole(sessionUser, ["admin"], res)) {
        return true;
      }
      const id = decodeURIComponent(pathname.replace("/api/roles/", ""));
      await activeDb.removeRole(id, sessionUser.name);
      sendJson(res, 200, await activeDb.getBootstrapData(scope));
      return true;
    }

    if (method === "POST" && pathname === "/api/profile") {
      const body = await readJsonBody(req);
      // Always scope profile update to the authenticated user's own email
      await activeDb.updateProfileInfo(sessionUser.email, body.updates);
      const refreshed = await activeDb.getSessionUserById(sessionUser.id);
      if (refreshed && !refreshed.inactive) {
        res.setHeader(
          "Set-Cookie",
          createSessionCookie({
            userId: refreshed.id,
            email: refreshed.email,
            name: refreshed.name,
            role: refreshed.role,
            roleName: refreshed.roleName,
            studentId: refreshed.studentId,
            phone: refreshed.phone,
            department: refreshed.department,
          }),
        );
        sendJson(res, 200, {
          user: refreshed,
          bootstrap: await activeDb.getBootstrapData(scopeFor(refreshed)),
        });
        return true;
      }
      sendJson(res, 200, await activeDb.getBootstrapData(scope));
      return true;
    }

    if (method === "POST" && pathname === "/api/profile/password") {
      const body = await readJsonBody(req);
      // Always scope password update to the authenticated user's own account
      await activeDb.updateUserPassword(
        sessionUser.email,
        String(body.oldPassword || ""),
        String(body.newPassword || ""),
      );
      sendJson(res, 200, {
        ok: true,
        bootstrap: await activeDb.getBootstrapData(scope),
      });
      return true;
    }

    if (method === "POST" && pathname === "/api/logs") {
      const body = await readJsonBody(req);
      await activeDb.addActivityLog(
        sessionUser.name,
        String(body.action || ""),
        body.type || "violation",
      );
      sendJson(res, 200, await activeDb.getBootstrapData(scope));
      return true;
    }

    sendJson(res, 404, { error: "API endpoint not found" });
    return true;
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unexpected server error";
    sendJson(res, 400, { error: message });
    return true;
  }
}
