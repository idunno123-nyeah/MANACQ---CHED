import type {
  ActivityLog,
  Appeal,
  IncidentReport,
  Offense,
  Role,
  Sanction,
  Student,
  SystemRole,
  SystemUser,
  Violation,
} from "./components/mock-data";

export interface BootstrapPayload {
  students: Student[];
  violations: Violation[];
  appeals: Appeal[];
  incidents: IncidentReport[];
  offenses: Offense[];
  sanctions: Sanction[];
  users: SystemUser[];
  roles: SystemRole[];
  logs: ActivityLog[];
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  roleName?: string;
  studentId: string;
  phone: string;
  department: string;
}

export interface HealthResponse {
  ok: boolean;
  dbClient: "mysql";
  database?: string;
}

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const text = await response.text();
  let data: Record<string, any> = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      throw new Error("Invalid server response format.");
    }
  }
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data as T;
}

export const api = {
  getHealth: () => requestJson<HealthResponse>("/api/health"),
  getMe: () =>
    requestJson<{
      user: AuthUser;
      bootstrap: BootstrapPayload;
      dbClient: "mysql";
    }>("/api/auth/me"),
  logout: () =>
    requestJson<{ ok: boolean }>("/api/auth/logout", {
      method: "POST",
    }),
  getBootstrap: () => requestJson<BootstrapPayload>("/api/bootstrap"),
  login: (identifier: string, password: string) =>
    requestJson<{
      user: AuthUser;
      bootstrap: BootstrapPayload;
      dbClient?: "mysql";
    }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ identifier, email: identifier, password }),
    }),
  saveViolation: (violation: Violation, actorName?: string) =>
    requestJson<BootstrapPayload>("/api/violations", {
      method: "POST",
      body: JSON.stringify({ violation, actorName }),
    }),
  saveViolations: (violations: Violation[], actorName?: string) =>
    requestJson<BootstrapPayload>("/api/violations", {
      method: "POST",
      body: JSON.stringify({ violations, actorName }),
    }),
  saveAppeal: (
    appeal: Appeal,
    actorName?: string,
    modifiedSanction?: string,
  ) =>
    requestJson<BootstrapPayload>("/api/appeals", {
      method: "POST",
      body: JSON.stringify({ appeal, actorName, modifiedSanction }),
    }),
  saveStudent: (student: Student, createPortalAccount = false) =>
    requestJson<BootstrapPayload>("/api/students", {
      method: "POST",
      body: JSON.stringify({ student, createPortalAccount }),
    }),
  lookupStudentByNo: async (
    studentNo: string,
  ): Promise<{
    studentId: string;
    name: string;
    college: string;
    course: string;
    section: string;
  } | null> => {
    const response = await fetch(
      `/api/students/lookup/${encodeURIComponent(studentNo)}`,
      { credentials: "same-origin" },
    );
    if (response.status === 404) return null;
    const text = await response.text();
    const data = text ? JSON.parse(text) : {};
    if (!response.ok) {
      throw new Error(data.error || `Lookup failed (${response.status})`);
    }
    return data.student ?? null;
  },
  importStudents: (students: Student[]) =>
    requestJson<{
      summary: { imported: number; updated: number; skipped: number };
      bootstrap: BootstrapPayload;
    }>("/api/students/import", {
      method: "POST",
      body: JSON.stringify({ students }),
    }),
  deleteStudent: (id: string) =>
    requestJson<BootstrapPayload>(`/api/students/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
  saveIncident: (incident: IncidentReport) =>
    requestJson<BootstrapPayload>("/api/incidents", {
      method: "POST",
      body: JSON.stringify({ incident }),
    }),
  convertIncident: (payload: {
    incidentId: string;
    studentId: string;
    offenseIds: string[];
    resolutionNotes?: string;
  }) =>
    requestJson<{
      createdViolationIds: string[];
      bootstrap: BootstrapPayload;
    }>("/api/incidents/convert", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  saveOffense: (offense: Offense, actorName?: string) =>
    requestJson<BootstrapPayload>("/api/offenses", {
      method: "POST",
      body: JSON.stringify({ offense, actorName }),
    }),
  deleteOffense: (id: string, actorName?: string) =>
    requestJson<BootstrapPayload>(
      `/api/offenses/${encodeURIComponent(id)}?actor=${encodeURIComponent(actorName || "System Administrator")}`,
      { method: "DELETE" },
    ),
  saveSanction: (sanction: Sanction, actorName?: string) =>
    requestJson<BootstrapPayload>("/api/sanctions", {
      method: "POST",
      body: JSON.stringify({ sanction, actorName }),
    }),
  deleteSanction: (id: string, actorName?: string) =>
    requestJson<BootstrapPayload>(
      `/api/sanctions/${encodeURIComponent(id)}?actor=${encodeURIComponent(actorName || "System Administrator")}`,
      { method: "DELETE" },
    ),
  saveUser: (user: SystemUser, actorName?: string) =>
    requestJson<BootstrapPayload>("/api/users", {
      method: "POST",
      body: JSON.stringify({ user, actorName }),
    }),
  deleteUser: (id: string, actorName?: string) =>
    requestJson<BootstrapPayload>(
      `/api/users/${encodeURIComponent(id)}?actor=${encodeURIComponent(actorName || "System Administrator")}`,
      { method: "DELETE" },
    ),
  saveRole: (role: SystemRole, actorName?: string) =>
    requestJson<BootstrapPayload>("/api/roles", {
      method: "POST",
      body: JSON.stringify({ role, actorName }),
    }),
  deleteRole: (id: string, actorName?: string) =>
    requestJson<BootstrapPayload>(
      `/api/roles/${encodeURIComponent(id)}?actor=${encodeURIComponent(actorName || "System Administrator")}`,
      { method: "DELETE" },
    ),
  updateProfile: (
    currentEmail: string,
    updates: { name: string; email: string; phone: string; department: string },
  ) =>
    requestJson<{ user?: AuthUser; bootstrap?: BootstrapPayload } & Partial<BootstrapPayload>>(
      "/api/profile",
      {
        method: "POST",
        body: JSON.stringify({ currentEmail, updates }),
      },
    ),
  changePassword: (email: string, oldPassword: string, newPassword: string) =>
    requestJson<{ ok: boolean; bootstrap: BootstrapPayload }>(
      "/api/profile/password",
      {
        method: "POST",
        body: JSON.stringify({ email, oldPassword, newPassword }),
      },
    ),
  addLog: (user: string, action: string, type?: ActivityLog["type"]) =>
    requestJson<BootstrapPayload>("/api/logs", {
      method: "POST",
      body: JSON.stringify({ user, action, type }),
    }),
};
