import mysql, {
  type Pool,
  type PoolConnection,
  type RowDataPacket,
} from "mysql2/promise";
import {
  generateUniqueRecordId,
  getPhTodayIso,
  getResponsibleAuthority,
  mockActivityLogs,
  mockAppeals,
  mockIncidentReports,
  mockOffenses,
  mockRoles,
  mockSanctions,
  mockStudents,
  mockUsers,
  mockViolations,
  type ActivityLog,
  type Appeal,
  type AppealDecision,
  type AppealStatus,
  type IncidentReport,
  type IncidentStatus,
  type Offense,
  type OffenseCategory,
  type OffenseNature,
  type Role,
  type Sanction,
  type Student,
  type SystemRole,
  type SystemUser,
  type TalisayCollege,
  type Violation,
} from "../src/components/mock-data.ts";
import {
  assertValidDbName,
  defaultSeedPasswordForRole,
  hashPassword,
  isHashedPassword,
  verifyPassword,
} from "./auth.ts";
import {
  sanitizeText,
  validateAppealInput,
  validateIncidentInput,
  validateOffenseInput,
  validateProfileUpdates,
  validateRoleInput,
  validateSanctionInput,
  validateStudentInput,
  validateUserInput,
  validateViolationInput,
} from "./validation.ts";
export interface AuthenticatedUser {
  inactive: false;
  id: string;
  name: string;
  email: string;
  role: Role;
  roleName: string;
  studentId: string;
  phone: string;
  department: string;
}

export interface BootstrapScope {
  role: Role;
  studentId?: string;
  userName: string;
  email?: string;
}

let pool: Pool | null = null;

function getMysqlConfig() {
  return {
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD ?? "",
    database: assertValidDbName(process.env.DB_NAME || "chmsu_svms"),
  };
}

function getPool(): Pool {
  if (!pool) {
    const cfg = getMysqlConfig();
    pool = mysql.createPool({
      host: cfg.host,
      port: cfg.port,
      user: cfg.user,
      password: cfg.password,
      database: cfg.database,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
    });
  }
  return pool;
}

async function withTransaction<T>(
  fn: (conn: PoolConnection) => Promise<T>,
): Promise<T> {
  const conn = await getPool().getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    try {
      await conn.rollback();
    } catch {
      // Ignore rollback failure
    }
    throw err;
  } finally {
    conn.release();
  }
}

function formatNow(): string {
  const now = new Date();
  const datePart = now.toISOString().slice(0, 10);
  const timePart = now.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${datePart} ${timePart}`;
}

function mapRoleLabelToRoleKey(roleLabel: string): Role {
  const normalized = roleLabel.toLowerCase();
  if (normalized.includes("admin")) return "admin";
  if (normalized.includes("student")) return "student";
  return "discipline_officer";
}

function normalizeClearance(raw: string): "Active Hold" | "Cleared" {
  const lower = String(raw || "").toLowerCase();
  if (lower === "cleared") return "Cleared";
  return "Active Hold";
}

async function safeAlter(db: Pool, sql: string) {
  try {
    await db.query(sql);
  } catch {
    // Column / index already exists
  }
}

export async function initDatabase() {
  const cfg = getMysqlConfig();
  const bootstrapConn = await mysql.createConnection({
    host: cfg.host,
    port: cfg.port,
    user: cfg.user,
    password: cfg.password,
  });

  await bootstrapConn.query(
    `CREATE DATABASE IF NOT EXISTS \`${cfg.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
  );
  await bootstrapConn.end();

  const db = getPool();

  await db.query(`
    CREATE TABLE IF NOT EXISTS students (
      id VARCHAR(64) NOT NULL,
      studentId CHAR(8) NOT NULL,
      name VARCHAR(150) NOT NULL,
      college VARCHAR(100) NULL,
      course VARCHAR(150) NOT NULL,
      section VARCHAR(50) NOT NULL,
      year VARCHAR(30) NOT NULL,
      email VARCHAR(150) NOT NULL,
      phone VARCHAR(40) NOT NULL,
      address TEXT NOT NULL,
      guardianName VARCHAR(150) NULL,
      guardianPhone VARCHAR(40) NULL,
      clearanceStatus VARCHAR(40) NOT NULL,
      PRIMARY KEY (id),
      UNIQUE KEY uq_students_studentId (studentId),
      KEY idx_students_college (college),
      KEY idx_students_clearance (clearanceStatus)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS violations (
      id VARCHAR(64) NOT NULL,
      studentId VARCHAR(64) NOT NULL,
      studentName VARCHAR(150) NOT NULL,
      studentNo CHAR(8) NOT NULL,
      offense VARCHAR(255) NOT NULL,
      offenseCategory VARCHAR(40) NOT NULL,
      status VARCHAR(50) NOT NULL,
      date VARCHAR(30) NOT NULL,
      time VARCHAR(30) NOT NULL,
      location VARCHAR(150) NOT NULL,
      recordedBy VARCHAR(150) NOT NULL,
      notes TEXT NULL,
      proofBasis VARCHAR(150) NULL,
      proofReference VARCHAR(200) NULL,
      sanction VARCHAR(150) NULL,
      ruleSection VARCHAR(150) NOT NULL,
      completionDate VARCHAR(40) NULL,
      completionVerifier VARCHAR(150) NULL,
      completionNotes TEXT NULL,
      PRIMARY KEY (id),
      KEY idx_violations_studentId (studentId),
      KEY idx_violations_studentNo (studentNo),
      KEY idx_violations_status_date (status, date),
      KEY idx_violations_category (offenseCategory),
      CONSTRAINT fk_violations_student
        FOREIGN KEY (studentId) REFERENCES students (id)
        ON DELETE CASCADE ON UPDATE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS appeals (
      id VARCHAR(64) NOT NULL,
      violationId VARCHAR(64) NOT NULL,
      studentId VARCHAR(64) NOT NULL,
      studentName VARCHAR(150) NOT NULL,
      submittedAt VARCHAR(50) NOT NULL,
      reason VARCHAR(255) NOT NULL,
      details TEXT NOT NULL,
      attachment VARCHAR(255) NULL,
      status VARCHAR(60) NOT NULL,
      filedWithin48Hours TINYINT(1) NULL,
      escalationNotes TEXT NULL,
      decision VARCHAR(40) NULL,
      decisionReason TEXT NULL,
      decidedAt VARCHAR(50) NULL,
      PRIMARY KEY (id),
      KEY idx_appeals_violationId (violationId),
      KEY idx_appeals_studentId (studentId),
      KEY idx_appeals_status (status),
      CONSTRAINT fk_appeals_violation
        FOREIGN KEY (violationId) REFERENCES violations (id)
        ON DELETE CASCADE ON UPDATE CASCADE,
      CONSTRAINT fk_appeals_student
        FOREIGN KEY (studentId) REFERENCES students (id)
        ON DELETE CASCADE ON UPDATE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS incident_reports (
      id VARCHAR(64) NOT NULL,
      reporterStudentId VARCHAR(64) NOT NULL,
      reporterName VARCHAR(150) NOT NULL,
      reporterStudentNo CHAR(8) NOT NULL,
      incidentType TEXT NULL,
      category VARCHAR(40) NOT NULL,
      incidentDate VARCHAR(30) NOT NULL,
      incidentTime VARCHAR(30) NOT NULL,
      location VARCHAR(150) NOT NULL,
      reportedStudentNo CHAR(8) NULL,
      involvedPerson VARCHAR(255) NOT NULL,
      remedySought VARCHAR(500) NULL,
      proofBasis VARCHAR(150) NULL,
      proofReference VARCHAR(200) NULL,
      witness VARCHAR(150) NULL,
      description TEXT NOT NULL,
      status VARCHAR(60) NOT NULL,
      reviewedBy VARCHAR(150) NULL,
      notificationDate VARCHAR(30) NULL,
      meetingDate VARCHAR(30) NULL,
      promissoryAgreementNotes TEXT NULL,
      preliminaryInquiryDate VARCHAR(30) NULL,
      writtenNoticeDate VARCHAR(30) NULL,
      hearingDate VARCHAR(30) NULL,
      hearingFindings TEXT NULL,
      resolutionNotes TEXT NULL,
      convertedViolationId VARCHAR(64) NULL,
      submittedAt VARCHAR(50) NOT NULL,
      updatedAt VARCHAR(50) NULL,
      PRIMARY KEY (id),
      KEY idx_incidents_reporter (reporterStudentId),
      KEY idx_incidents_status (status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS offenses (
      id VARCHAR(64) NOT NULL,
      handbookNo INT NULL,
      name VARCHAR(255) NOT NULL,
      category VARCHAR(40) NOT NULL,
      nature VARCHAR(40) NULL,
      description TEXT NOT NULL,
      isDefault TINYINT(1) NOT NULL DEFAULT 0,
      isActive TINYINT(1) NOT NULL DEFAULT 1,
      PRIMARY KEY (id),
      KEY idx_offenses_category (category)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS sanctions (
      id VARCHAR(64) NOT NULL,
      name VARCHAR(255) NOT NULL,
      description TEXT NOT NULL,
      duration VARCHAR(100) NULL,
      isActive TINYINT(1) NOT NULL DEFAULT 1,
      PRIMARY KEY (id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS users (
      id VARCHAR(64) NOT NULL,
      name VARCHAR(150) NOT NULL,
      email VARCHAR(150) NOT NULL,
      password VARCHAR(255) NOT NULL,
      role VARCHAR(80) NOT NULL,
      status VARCHAR(40) NOT NULL,
      lastLogin VARCHAR(50) NOT NULL,
      createdAt VARCHAR(50) NOT NULL,
      phone VARCHAR(40) NULL,
      department VARCHAR(150) NULL,
      PRIMARY KEY (id),
      UNIQUE KEY uq_users_email (email)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS roles (
      id VARCHAR(64) NOT NULL,
      name VARCHAR(80) NOT NULL,
      description TEXT NOT NULL,
      permissionsJson LONGTEXT NOT NULL,
      userCount INT NOT NULL DEFAULT 0,
      isActive TINYINT(1) NOT NULL DEFAULT 1,
      PRIMARY KEY (id),
      UNIQUE KEY uq_roles_name (name)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS activity_logs (
      seq BIGINT NOT NULL AUTO_INCREMENT,
      id VARCHAR(64) NOT NULL,
      user VARCHAR(150) NOT NULL,
      action TEXT NOT NULL,
      time VARCHAR(50) NOT NULL,
      type VARCHAR(40) NOT NULL,
      PRIMARY KEY (id),
      UNIQUE KEY uq_activity_logs_seq (seq),
      KEY idx_activity_logs_type (type)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  // Safe schema upgrades for pre-existing MySQL databases
  await safeAlter(db, "ALTER TABLE students ADD COLUMN guardianName VARCHAR(150) NULL");
  await safeAlter(db, "ALTER TABLE students ADD COLUMN guardianPhone VARCHAR(40) NULL");
  await safeAlter(db, "ALTER TABLE violations ADD COLUMN proofBasis VARCHAR(150) NULL");
  await safeAlter(db, "ALTER TABLE violations ADD COLUMN proofReference VARCHAR(200) NULL");
  await safeAlter(db, "ALTER TABLE incident_reports ADD COLUMN incidentType TEXT NULL");
  await safeAlter(db, "ALTER TABLE incident_reports MODIFY COLUMN incidentType TEXT NULL");
  await safeAlter(db, "ALTER TABLE incident_reports MODIFY COLUMN status VARCHAR(60) NOT NULL");
  await safeAlter(db, "ALTER TABLE incident_reports ADD COLUMN reportedStudentNo CHAR(8) NULL");
  await safeAlter(db, "ALTER TABLE incident_reports ADD COLUMN remedySought VARCHAR(500) NULL");
  await safeAlter(db, "ALTER TABLE incident_reports ADD COLUMN notificationDate VARCHAR(30) NULL");
  await safeAlter(db, "ALTER TABLE incident_reports ADD COLUMN meetingDate VARCHAR(30) NULL");
  await safeAlter(db, "ALTER TABLE incident_reports ADD COLUMN promissoryAgreementNotes TEXT NULL");
  await safeAlter(db, "ALTER TABLE incident_reports ADD COLUMN preliminaryInquiryDate VARCHAR(30) NULL");
  await safeAlter(db, "ALTER TABLE incident_reports ADD COLUMN writtenNoticeDate VARCHAR(30) NULL");
  await safeAlter(db, "ALTER TABLE incident_reports ADD COLUMN hearingDate VARCHAR(30) NULL");
  await safeAlter(db, "ALTER TABLE incident_reports ADD COLUMN hearingFindings TEXT NULL");
  await safeAlter(db, "ALTER TABLE appeals MODIFY COLUMN status VARCHAR(60) NOT NULL");
  await safeAlter(db, "ALTER TABLE appeals ADD COLUMN filedWithin48Hours TINYINT(1) NULL");
  await safeAlter(db, "ALTER TABLE appeals ADD COLUMN escalationNotes TEXT NULL");
  await safeAlter(db, "ALTER TABLE offenses ADD COLUMN handbookNo INT NULL");
  await safeAlter(db, "ALTER TABLE offenses ADD COLUMN nature VARCHAR(40) NULL");
  await safeAlter(
    db,
    "ALTER TABLE activity_logs ADD COLUMN seq BIGINT NOT NULL AUTO_INCREMENT UNIQUE KEY FIRST",
  );

  const [countRows] = await db.query<RowDataPacket[]>(
    "SELECT COUNT(*) as count FROM students",
  );

  if (Number(countRows[0]?.count ?? 0) === 0) {
    await withTransaction(async (conn) => {
      for (const s of mockStudents) {
        await conn.execute(
          `INSERT INTO students (
             id, studentId, name, college, course, section, year, email, phone,
             address, guardianName, guardianPhone, clearanceStatus
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            s.id,
            s.studentId,
            s.name,
            s.college ?? null,
            s.course,
            s.section,
            s.year,
            s.email,
            s.phone,
            s.address,
            s.guardianName ?? null,
            s.guardianPhone ?? null,
            normalizeClearance(s.clearanceStatus),
          ],
        );
      }
      for (const v of mockViolations) {
        await conn.execute(
          `INSERT INTO violations (
             id, studentId, studentName, studentNo, offense, offenseCategory, status,
             date, time, location, recordedBy, notes, proofBasis, proofReference,
             sanction, ruleSection, completionDate, completionVerifier, completionNotes
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            v.id,
            v.studentId,
            v.studentName,
            v.studentNo,
            v.offense,
            v.offenseCategory,
            v.status,
            v.date,
            v.time,
            v.location,
            v.recordedBy,
            v.notes ?? null,
            v.proofBasis ?? null,
            v.proofReference ?? null,
            v.sanction ?? null,
            v.ruleSection,
            v.sanctionCompletion?.date ?? null,
            v.sanctionCompletion?.verifier ?? null,
            v.sanctionCompletion?.notes ?? null,
          ],
        );
      }
      for (const a of mockAppeals) {
        await conn.execute(
          `INSERT INTO appeals (
             id, violationId, studentId, studentName, submittedAt, reason, details,
             attachment, status, decision, decisionReason, decidedAt
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            a.id,
            a.violationId,
            a.studentId,
            a.studentName,
            a.submittedAt,
            a.reason,
            a.details,
            a.attachment ?? null,
            a.status,
            a.decision ?? null,
            a.decisionReason ?? null,
            a.decidedAt ?? null,
          ],
        );
      }
      for (const inc of mockIncidentReports) {
        await conn.execute(
          `INSERT INTO incident_reports (
             id, reporterStudentId, reporterName, reporterStudentNo, incidentType, category,
             incidentDate, incidentTime, location, involvedPerson, proofBasis,
             proofReference, witness, description, status, reviewedBy,
             resolutionNotes, convertedViolationId, submittedAt, updatedAt
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            inc.id,
            inc.reporterStudentId,
            inc.reporterName,
            inc.reporterStudentNo,
            inc.incidentType ?? null,
            inc.category,
            inc.incidentDate,
            inc.incidentTime,
            inc.location,
            inc.involvedPerson,
            inc.proofBasis ?? null,
            inc.proofReference ?? null,
            inc.witness ?? null,
            inc.description,
            inc.status,
            inc.reviewedBy ?? null,
            inc.resolutionNotes ?? null,
            inc.convertedViolationId ?? null,
            inc.submittedAt,
            inc.updatedAt ?? null,
          ],
        );
      }
      for (const o of mockOffenses) {
        await conn.execute(
          `INSERT INTO offenses (id, handbookNo, name, category, nature, description, isDefault, isActive)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            o.id,
            o.handbookNo ?? null,
            o.name,
            o.category,
            o.nature ?? "Administrative",
            o.description,
            o.isDefault ? 1 : 0,
            o.isActive ? 1 : 0,
          ],
        );
      }
      for (const s of mockSanctions) {
        await conn.execute(
          `INSERT INTO sanctions (id, name, description, duration, isActive)
           VALUES (?, ?, ?, ?, ?)`,
          [s.id, s.name, s.description, s.duration ?? null, s.isActive ? 1 : 0],
        );
      }
      for (const u of mockUsers) {
        await conn.execute(
          `INSERT INTO users (id, name, email, password, role, status, lastLogin, createdAt, phone, department)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            u.id,
            u.name,
            u.email,
            hashPassword(defaultSeedPasswordForRole(u.role)),
            u.role,
            u.status,
            u.lastLogin,
            u.createdAt,
            u.phone ?? "09123456789",
            u.department ?? "Office of Student Affairs and Services (OSAS)",
          ],
        );
      }
      await conn.execute("DELETE FROM users WHERE id IN ('U003', 'U004')");
      await conn.execute("UPDATE users SET role = 'OSAS Discipline Officer' WHERE LOWER(role) IN ('staff', 'college dean / executive director', 'program chairperson', 'sgdt member')");
      await conn.execute("DELETE FROM roles WHERE id IN ('R003', 'R004', 'R006', 'R007', 'R008')");

      for (const r of mockRoles) {
        await conn.execute(
          `INSERT INTO roles (id, name, description, permissionsJson, userCount, isActive)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            r.id,
            r.name,
            r.description,
            JSON.stringify(r.permissions),
            r.userCount,
            r.isActive ? 1 : 0,
          ],
        );
      }
      for (const l of mockActivityLogs) {
        await conn.execute(
          `INSERT INTO activity_logs (id, user, action, time, type)
           VALUES (?, ?, ?, ?, ?)`,
          [l.id, l.user, l.action, l.time, l.type],
        );
      }
      await syncAllDerivedDataConn(conn);
    });
  } else {
    await withTransaction(async (conn) => {
      await conn.execute(
        "UPDATE students SET clearanceStatus = 'Active Hold' WHERE LOWER(clearanceStatus) = 'pending'",
      );
      await conn.execute(
        "UPDATE students SET clearanceStatus = 'Cleared' WHERE LOWER(clearanceStatus) = 'cleared'",
      );
      await conn.execute(
        "UPDATE violations SET offenseCategory = 'Major' WHERE offenseCategory = 'Grave'",
      );
      await conn.execute(
        "UPDATE offenses SET category = 'Major' WHERE category = 'Grave'",
      );
      await conn.execute(
        "UPDATE incident_reports SET category = 'Major' WHERE category = 'Grave'",
      );

      for (const o of mockOffenses) {
        await conn.execute(
          `INSERT IGNORE INTO offenses (id, handbookNo, name, category, nature, description, isDefault, isActive)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            o.id,
            o.handbookNo ?? null,
            o.name,
            o.category,
            o.nature ?? "Administrative",
            o.description,
            o.isDefault ? 1 : 0,
            o.isActive ? 1 : 0,
          ],
        );
      }

      for (const s of mockSanctions) {
        await conn.execute(
          `INSERT IGNORE INTO sanctions (id, name, description, duration, isActive)
           VALUES (?, ?, ?, ?, ?)`,
          [s.id, s.name, s.description, s.duration ?? null, s.isActive ? 1 : 0],
        );
      }

      await conn.execute("DELETE FROM users WHERE id IN ('U003', 'U004')");
      await conn.execute("UPDATE users SET role = 'OSAS Discipline Officer' WHERE LOWER(role) IN ('staff', 'college dean / executive director', 'program chairperson', 'sgdt member')");
      await conn.execute("DELETE FROM roles WHERE id IN ('R003', 'R004', 'R006', 'R007', 'R008')");

      for (const r of mockRoles) {
        await conn.execute(
          `INSERT IGNORE INTO roles (id, name, description, permissionsJson, userCount, isActive)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            r.id,
            r.name,
            r.description,
            JSON.stringify(r.permissions),
            r.userCount,
            r.isActive ? 1 : 0,
          ],
        );
      }

      for (const roleId of ["R001", "R002"]) {
        const [rows] = await conn.query<RowDataPacket[]>(
          "SELECT permissionsJson FROM roles WHERE id = ?",
          [roleId],
        );
        if (rows[0]) {
          try {
            const perms = JSON.parse(
              String(rows[0].permissionsJson || "[]"),
            ) as string[];
            let changed = false;
            for (const reqPerm of ["Students Directory", "Incident Reports"]) {
              if (!perms.includes(reqPerm)) {
                perms.push(reqPerm);
                changed = true;
              }
            }
            if (changed) {
              await conn.execute(
                "UPDATE roles SET permissionsJson = ? WHERE id = ?",
                [JSON.stringify(perms), roleId],
              );
            }
          } catch {
            // Keep existing JSON
          }
        }
      }

      const [incCount] = await conn.query<RowDataPacket[]>(
        "SELECT COUNT(*) as count FROM incident_reports",
      );
      if (Number(incCount[0]?.count ?? 0) === 0) {
        for (const inc of mockIncidentReports) {
          await conn.execute(
            `INSERT INTO incident_reports (
               id, reporterStudentId, reporterName, reporterStudentNo, incidentType, category,
               incidentDate, incidentTime, location, involvedPerson, proofBasis,
               proofReference, witness, description, status, reviewedBy,
               resolutionNotes, convertedViolationId, submittedAt, updatedAt
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              inc.id,
              inc.reporterStudentId,
              inc.reporterName,
              inc.reporterStudentNo,
              inc.incidentType ?? null,
              inc.category,
              inc.incidentDate,
              inc.incidentTime,
              inc.location,
              inc.involvedPerson,
              inc.proofBasis ?? null,
              inc.proofReference ?? null,
              inc.witness ?? null,
              inc.description,
              inc.status,
              inc.reviewedBy ?? null,
              inc.resolutionNotes ?? null,
              inc.convertedViolationId ?? null,
              inc.submittedAt,
              inc.updatedAt ?? null,
            ],
          );
        }
      }

      await syncAllDerivedDataConn(conn);
    });
  }
}

async function addActivityLogConn(
  conn: Pool | PoolConnection,
  user: string,
  action: string,
  type: ActivityLog["type"] = "violation",
): Promise<ActivityLog> {
  const cleanUser = sanitizeText(user, 150) || "System User";
  const cleanAction = sanitizeText(action, 1000);
  if (!cleanAction) {
    throw new Error("Activity log action cannot be empty.");
  }
  const log: ActivityLog = {
    id: `LOG-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    user: cleanUser,
    action: cleanAction,
    time: formatNow(),
    type,
  };
  await conn.execute(
    "INSERT INTO activity_logs (id, user, action, time, type) VALUES (?, ?, ?, ?, ?)",
    [log.id, log.user, log.action, log.time, log.type],
  );
  return log;
}

export async function addActivityLog(
  user: string,
  action: string,
  type: ActivityLog["type"] = "violation",
): Promise<ActivityLog> {
  return addActivityLogConn(getPool(), user, action, type);
}

export async function getBootstrapData(scope?: BootstrapScope) {
  const db = getPool();
  const [studentRows] = await db.query<RowDataPacket[]>(
    "SELECT * FROM students",
  );
  const [violationRows] = await db.query<RowDataPacket[]>(
    "SELECT * FROM violations",
  );
  const [appealRows] = await db.query<RowDataPacket[]>("SELECT * FROM appeals");
  const [incidentRows] = await db.query<RowDataPacket[]>(
    "SELECT * FROM incident_reports ORDER BY submittedAt DESC",
  );
  const [offenseRows] = await db.query<RowDataPacket[]>(
    "SELECT * FROM offenses ORDER BY COALESCE(handbookNo, 999), id",
  );
  const [sanctionRows] = await db.query<RowDataPacket[]>(
    "SELECT * FROM sanctions",
  );
  const [userRows] = await db.query<RowDataPacket[]>("SELECT * FROM users");
  const [roleRows] = await db.query<RowDataPacket[]>("SELECT * FROM roles");

  let logRows: RowDataPacket[];
  try {
    const [ordered] = await db.query<RowDataPacket[]>(
      "SELECT id, user, action, time, type FROM activity_logs ORDER BY seq DESC",
    );
    logRows = ordered;
  } catch {
    const [fallback] = await db.query<RowDataPacket[]>(
      "SELECT id, user, action, time, type FROM activity_logs",
    );
    logRows = fallback;
  }

  let students: Student[] = studentRows.map((row) => ({
    id: String(row.id),
    studentId: String(row.studentId),
    name: String(row.name),
    college: (String(row.college || "CIT") as TalisayCollege),
    course: String(row.course),
    section: String(row.section),
    year: String(row.year),
    email: String(row.email),
    phone: String(row.phone),
    address: String(row.address),
    guardianName: row.guardianName ? String(row.guardianName) : undefined,
    guardianPhone: row.guardianPhone ? String(row.guardianPhone) : undefined,
    clearanceStatus: normalizeClearance(String(row.clearanceStatus)),
  }));

  let violations: Violation[] = violationRows.map((row) => ({
    id: String(row.id),
    studentId: String(row.studentId),
    studentName: String(row.studentName),
    studentNo: String(row.studentNo),
    offense: String(row.offense),
    offenseCategory: row.offenseCategory as OffenseCategory,
    status: row.status as Violation["status"],
    date: String(row.date),
    time: String(row.time),
    location: String(row.location),
    recordedBy: String(row.recordedBy),
    notes: row.notes ? String(row.notes) : undefined,
    proofBasis: row.proofBasis ? String(row.proofBasis) : undefined,
    proofReference: row.proofReference ? String(row.proofReference) : undefined,
    sanction: row.sanction ? String(row.sanction) : undefined,
    ruleSection: String(row.ruleSection),
    sanctionCompletion: row.completionDate
      ? {
          date: String(row.completionDate),
          verifier: String(row.completionVerifier ?? ""),
          notes: row.completionNotes ? String(row.completionNotes) : undefined,
        }
      : undefined,
  }));

  let appeals: Appeal[] = appealRows.map((row) => ({
    id: String(row.id),
    violationId: String(row.violationId),
    studentId: String(row.studentId),
    studentName: String(row.studentName),
    submittedAt: String(row.submittedAt),
    reason: String(row.reason),
    details: String(row.details),
    attachment: row.attachment ? String(row.attachment) : undefined,
    status: row.status as AppealStatus,
    filedWithin48Hours:
      row.filedWithin48Hours !== null && row.filedWithin48Hours !== undefined
        ? Boolean(row.filedWithin48Hours)
        : undefined,
    escalationNotes: row.escalationNotes
      ? String(row.escalationNotes)
      : undefined,
    decision: row.decision ? (row.decision as AppealDecision) : undefined,
    decisionReason: row.decisionReason ? String(row.decisionReason) : undefined,
    decidedAt: row.decidedAt ? String(row.decidedAt) : undefined,
  }));

  let incidents: IncidentReport[] = incidentRows.map((row) => ({
    id: String(row.id),
    reporterStudentId: String(row.reporterStudentId),
    reporterName: String(row.reporterName),
    reporterStudentNo: String(row.reporterStudentNo),
    incidentType: row.incidentType ? String(row.incidentType) : undefined,
    category: row.category as OffenseCategory,
    incidentDate: String(row.incidentDate),
    incidentTime: String(row.incidentTime),
    location: String(row.location),
    reportedStudentNo: row.reportedStudentNo
      ? String(row.reportedStudentNo)
      : undefined,
    involvedPerson: String(row.involvedPerson),
    remedySought: row.remedySought ? String(row.remedySought) : undefined,
    proofBasis: row.proofBasis ? String(row.proofBasis) : undefined,
    proofReference: row.proofReference ? String(row.proofReference) : undefined,
    witness: row.witness ? String(row.witness) : undefined,
    description: String(row.description),
    status: row.status as IncidentStatus,
    reviewedBy: row.reviewedBy ? String(row.reviewedBy) : undefined,
    notificationDate: row.notificationDate
      ? String(row.notificationDate)
      : undefined,
    meetingDate: row.meetingDate ? String(row.meetingDate) : undefined,
    promissoryAgreementNotes: row.promissoryAgreementNotes
      ? String(row.promissoryAgreementNotes)
      : undefined,
    preliminaryInquiryDate: row.preliminaryInquiryDate
      ? String(row.preliminaryInquiryDate)
      : undefined,
    writtenNoticeDate: row.writtenNoticeDate
      ? String(row.writtenNoticeDate)
      : undefined,
    hearingDate: row.hearingDate ? String(row.hearingDate) : undefined,
    hearingFindings: row.hearingFindings
      ? String(row.hearingFindings)
      : undefined,
    resolutionNotes: row.resolutionNotes
      ? String(row.resolutionNotes)
      : undefined,
    convertedViolationId: row.convertedViolationId
      ? String(row.convertedViolationId)
      : undefined,
    submittedAt: String(row.submittedAt),
    updatedAt: row.updatedAt ? String(row.updatedAt) : undefined,
  }));

  const offenses: Offense[] = offenseRows.map((row) => ({
    id: String(row.id),
    handbookNo:
      row.handbookNo !== null && row.handbookNo !== undefined
        ? Number(row.handbookNo)
        : undefined,
    name: String(row.name),
    category: (String(row.category) === "Minor" ? "Minor" : "Major") as OffenseCategory,
    nature: row.nature ? (String(row.nature) as OffenseNature) : "Administrative",
    description: String(row.description),
    isDefault: Boolean(row.isDefault),
    isActive: Boolean(row.isActive),
  }));

  const sanctions: Sanction[] = sanctionRows.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    description: String(row.description),
    duration: row.duration ? String(row.duration) : undefined,
    isActive: Boolean(row.isActive),
  }));

  const allUsers: SystemUser[] = userRows.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    role: String(row.role),
    status: row.status as "active" | "inactive",
    lastLogin: String(row.lastLogin),
    createdAt: String(row.createdAt),
    phone: row.phone ? String(row.phone) : undefined,
    department: row.department ? String(row.department) : undefined,
  }));

  const roles: SystemRole[] = roleRows.map((row) => {
    const roleName = String(row.name);
    const liveUserCount = allUsers.filter(
      (u) => u.role.toLowerCase() === roleName.toLowerCase(),
    ).length;
    return {
      id: String(row.id),
      name: roleName,
      description: String(row.description),
      permissions: JSON.parse(String(row.permissionsJson || "[]")) as string[],
      userCount: liveUserCount,
      isActive: Boolean(row.isActive),
    };
  });

  let logs: ActivityLog[] = logRows.map((row) => ({
    id: String(row.id),
    user: String(row.user),
    action: String(row.action),
    time: String(row.time),
    type: row.type as ActivityLog["type"],
  }));

  let users: SystemUser[] = allUsers;

  if (scope?.role === "student") {
    const sid = scope.studentId;
    students = students.filter(
      (s) =>
        (sid && s.id === sid) ||
        (scope.email && s.email.toLowerCase() === scope.email.toLowerCase()),
    );
    const ownIds = new Set(students.map((s) => s.id));
    if (sid) ownIds.add(sid);
    violations = violations.filter(
      (v) => ownIds.has(v.studentId) && v.status !== "deleted",
    );
    appeals = appeals.filter((a) => ownIds.has(a.studentId));
    incidents = incidents.filter((inc) => ownIds.has(inc.reporterStudentId));
    logs = logs.filter(
      (l) => l.user.toLowerCase() === scope.userName.toLowerCase(),
    );
    users = [];
  } else if (scope && scope.role !== "admin") {
    users = [];
  }

  return {
    students,
    violations,
    appeals,
    incidents,
    offenses,
    sanctions,
    users,
    roles,
    logs,
  };
}

async function syncRoleUserCountsConn(conn: Pool | PoolConnection) {
  await conn.execute(`
    UPDATE roles r
    SET r.userCount = (
      SELECT COUNT(*) FROM users u WHERE LOWER(u.role) = LOWER(r.name)
    )
  `);
}

async function syncAllDerivedDataConn(conn: PoolConnection) {
  await conn.execute("UPDATE students SET year = '1st Year' WHERE LOWER(TRIM(year)) IN ('first year', '1', '1st')");
  await conn.execute("UPDATE students SET year = '2nd Year' WHERE LOWER(TRIM(year)) IN ('second year', '2', '2nd')");
  await conn.execute("UPDATE students SET year = '3rd Year' WHERE LOWER(TRIM(year)) IN ('third year', '3', '3rd')");
  await conn.execute("UPDATE students SET year = '4th Year' WHERE LOWER(TRIM(year)) IN ('fourth year', '4', '4th')");
  await conn.execute("UPDATE students SET year = '5th Year' WHERE LOWER(TRIM(year)) IN ('fifth year', '5', '5th')");

  await conn.execute(`
    UPDATE violations
    SET status = 'cleared'
    WHERE status = 'pending'
      AND completionDate IS NOT NULL
      AND TRIM(completionDate) != ''
  `);

  await conn.execute(`
    UPDATE violations v
    INNER JOIN appeals a
      ON a.violationId = v.id AND a.status = 'Decided' AND a.decision = 'Dismissed'
    SET v.status = 'cleared',
        v.sanction = COALESCE(NULLIF(TRIM(v.sanction), ''), 'Dismissed on appeal'),
        v.completionDate = COALESCE(NULLIF(TRIM(v.completionDate), ''), a.decidedAt, v.date)
    WHERE v.status = 'pending'
  `);

  const [stuRows] = await conn.query<RowDataPacket[]>(
    "SELECT id FROM students",
  );
  for (const s of stuRows) {
    await syncStudentClearanceStatusConn(conn, String(s.id));
  }

  await syncRoleUserCountsConn(conn);
}

async function syncStudentClearanceStatusConn(
  conn: Pool | PoolConnection,
  studentId: string,
) {
  const [rows] = await conn.query<RowDataPacket[]>(
    `SELECT COUNT(*) as count
     FROM violations
     WHERE studentId = ?
       AND status != 'deleted'
       AND status != 'cleared'
       AND (completionDate IS NULL OR TRIM(completionDate) = '')`,
    [studentId],
  );
  const nextStatus =
    Number(rows[0]?.count ?? 0) > 0 ? "Active Hold" : "Cleared";
  await conn.execute("UPDATE students SET clearanceStatus = ? WHERE id = ?", [
    nextStatus,
    studentId,
  ]);
}

async function buildAuthenticatedUser(
  row: RowDataPacket,
): Promise<AuthenticatedUser | { inactive: true }> {
  if (row.status === "inactive") {
    return { inactive: true };
  }
  const db = getPool();
  const [roleRows] = await db.query<RowDataPacket[]>(
    "SELECT isActive FROM roles WHERE LOWER(name) = LOWER(?)",
    [String(row.role)],
  );
  if (roleRows[0] && !roleRows[0].isActive) {
    return { inactive: true };
  }

  let [studentMatches] = await db.query<RowDataPacket[]>(
    "SELECT id FROM students WHERE LOWER(email) = LOWER(?)",
    [String(row.email)],
  );
  if (
    !studentMatches[0] &&
    mapRoleLabelToRoleKey(String(row.role)) === "student"
  ) {
    [studentMatches] = await db.query<RowDataPacket[]>(
      "SELECT id FROM students WHERE LOWER(name) = LOWER(?)",
      [String(row.name)],
    );
  }

  return {
    inactive: false,
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    role: mapRoleLabelToRoleKey(String(row.role)),
    roleName: String(row.role),
    studentId: studentMatches[0]?.id ? String(studentMatches[0].id) : "",
    phone: row.phone ? String(row.phone) : "09123456789",
    department: row.department
      ? String(row.department)
      : "Office of Student Affairs and Services (OSAS)",
  };
}

export async function getSessionUserById(
  id: string,
): Promise<AuthenticatedUser | { inactive: true } | null> {
  const db = getPool();
  const [rows] = await db.query<RowDataPacket[]>(
    "SELECT * FROM users WHERE id = ?",
    [id],
  );
  if (!rows[0]) return null;
  return buildAuthenticatedUser(rows[0]);
}

export async function authenticateUser(identifier: string, password: string) {
  const db = getPool();
  const cleanId = identifier.trim();
  const [rows] = await db.query<RowDataPacket[]>(
    "SELECT * FROM users WHERE LOWER(email) = LOWER(?)",
    [cleanId],
  );
  let row: RowDataPacket | undefined = rows[0];

  // Also allow Admin / Officer / User username sign-in without typing the email domain (e.g. "admin" or "officer")
  if (!row && cleanId && !cleanId.includes("@") && !/^\d{8}$/.test(cleanId)) {
    const [prefixRows] = await db.query<RowDataPacket[]>(
      "SELECT * FROM users WHERE LOWER(email) LIKE LOWER(?)",
      [`${cleanId}@%`],
    );
    if (prefixRows.length === 1) {
      row = prefixRows[0];
    }
  }

  if (!row && /^\d{8}$/.test(cleanId)) {
    const [studentRows] = await db.query<RowDataPacket[]>(
      "SELECT * FROM students WHERE studentId = ?",
      [cleanId],
    );
    const studentRow = studentRows[0];
    if (studentRow) {
      const [byEmail] = await db.query<RowDataPacket[]>(
        "SELECT * FROM users WHERE LOWER(email) = LOWER(?)",
        [String(studentRow.email || "")],
      );
      row = byEmail[0];

      if (!row) {
        const [byName] = await db.query<RowDataPacket[]>(
          "SELECT * FROM users WHERE LOWER(name) = LOWER(?) AND LOWER(role) LIKE '%student%'",
          [String(studentRow.name || "")],
        );
        row = byName[0];
      }

      if (!row && password === "student123") {
        const newUserId = `U-STU-${cleanId}`;
        const studentEmail =
          String(studentRow.email || "").trim() || `${cleanId}@gmail.com`;
        await db.execute(
          `INSERT INTO users (
             id, name, email, password, role, status, lastLogin, createdAt, phone, department
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            newUserId,
            String(studentRow.name),
            studentEmail,
            hashPassword(password),
            "Student",
            "active",
            "Never",
            new Date().toISOString().slice(0, 10),
            String(studentRow.phone || "09123456789"),
            `${String(studentRow.college || "CHMSU")} — ${String(studentRow.course || "Student")}`,
          ],
        );
        const [created] = await db.query<RowDataPacket[]>(
          "SELECT * FROM users WHERE id = ?",
          [newUserId],
        );
        row = created[0];
        await syncRoleUserCountsConn(db);
      }
    }
  }

  if (!row) {
    return null;
  }

  const check = verifyPassword(password, String(row.password || ""));
  if (!check.valid) {
    return null;
  }

  const built = await buildAuthenticatedUser(row);
  if (built.inactive) {
    return built;
  }

  const lastLogin = `Today, ${new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  })}`;

  if (check.needsRehash) {
    await db.execute("UPDATE users SET password = ?, lastLogin = ? WHERE id = ?", [
      hashPassword(password),
      lastLogin,
      String(row.id),
    ]);
  } else {
    await db.execute("UPDATE users SET lastLogin = ? WHERE id = ?", [
      lastLogin,
      String(row.id),
    ]);
  }

  await addActivityLog(String(row.name), "Logged in to CHMSU SVMS", "login");
  return built;
}

async function upsertViolationConn(
  conn: PoolConnection,
  rawViolation: Violation,
  actorName?: string,
) {
  const violation = validateViolationInput(rawViolation);
  const [stuRows] = await conn.query<RowDataPacket[]>(
    "SELECT id FROM students WHERE id = ?",
    [violation.studentId],
  );
  if (!stuRows[0]) {
    throw new Error(
      "Cannot save violation: referenced student does not exist in the directory.",
    );
  }
  const [existingRows] = await conn.query<RowDataPacket[]>(
    "SELECT id, studentId, status, sanction, completionDate FROM violations WHERE id = ?",
    [violation.id],
  );
  const existing = existingRows[0];

  if (existing) {
    const [openAppealRows] = await conn.query<RowDataPacket[]>(
      "SELECT id, status FROM appeals WHERE violationId = ? AND status != 'Decided'",
      [violation.id],
    );
    if (openAppealRows[0]) {
      throw new Error(
        `Cannot update, clear, or delete violation ${violation.id} while appeal ${openAppealRows[0].id} (${openAppealRows[0].status}) is still open. Decide the appeal in Appeals Management first.`,
      );
    }
  } else {
    const [dupRows] = await conn.query<RowDataPacket[]>(
      `SELECT id FROM violations
       WHERE studentId = ? AND LOWER(offense) = LOWER(?) AND date = ? AND time = ? AND LOWER(location) = LOWER(?) AND status != 'deleted'`,
      [
        violation.studentId,
        violation.offense,
        violation.date,
        violation.time,
        violation.location,
      ],
    );
    if (dupRows[0]) {
      throw new Error(
        `A duplicate violation record (${dupRows[0].id}) already exists for this student, offense, date, time, and location.`,
      );
    }
  }

  await conn.execute(
    `INSERT INTO violations (
       id, studentId, studentName, studentNo, offense, offenseCategory, status,
       date, time, location, recordedBy, notes, proofBasis, proofReference,
       sanction, ruleSection, completionDate, completionVerifier, completionNotes
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       studentId = VALUES(studentId),
       studentName = VALUES(studentName),
       studentNo = VALUES(studentNo),
       offense = VALUES(offense),
       offenseCategory = VALUES(offenseCategory),
       status = VALUES(status),
       date = VALUES(date),
       time = VALUES(time),
       location = VALUES(location),
       recordedBy = VALUES(recordedBy),
       notes = VALUES(notes),
       proofBasis = VALUES(proofBasis),
       proofReference = VALUES(proofReference),
       sanction = VALUES(sanction),
       ruleSection = VALUES(ruleSection),
       completionDate = VALUES(completionDate),
       completionVerifier = VALUES(completionVerifier),
       completionNotes = VALUES(completionNotes)`,
    [
      violation.id,
      violation.studentId,
      violation.studentName,
      violation.studentNo,
      violation.offense,
      violation.offenseCategory,
      violation.status,
      violation.date,
      violation.time,
      violation.location,
      violation.recordedBy,
      violation.notes ?? null,
      violation.proofBasis ?? null,
      violation.proofReference ?? null,
      violation.sanction ?? null,
      violation.ruleSection,
      violation.sanctionCompletion?.date ?? null,
      violation.sanctionCompletion?.verifier ?? null,
      violation.sanctionCompletion?.notes ?? null,
    ],
  );

  const actor = actorName || violation.recordedBy || "OSAS Officer";
  if (!existing) {
    await addActivityLogConn(
      conn,
      actor,
      `Recorded violation for ${violation.studentName} (${violation.id} — ${violation.offense})`,
      "violation",
    );
  } else if (violation.status === "deleted" && existing.status !== "deleted") {
    await addActivityLogConn(
      conn,
      actor,
      `Deleted violation record ${violation.id} (${violation.offense} - ${violation.studentName})`,
      "delete",
    );
  } else if (existing.status === "deleted" && violation.status !== "deleted") {
    await addActivityLogConn(
      conn,
      actor,
      `Recovered violation record ${violation.id} (${violation.studentName})`,
      "violation",
    );
  } else if (violation.sanctionCompletion && !existing.completionDate) {
    await addActivityLogConn(
      conn,
      actor,
      `Verified sanction completion for ${violation.studentName} (${violation.id})`,
      "sanction",
    );
  } else if (violation.sanction && violation.sanction !== existing.sanction) {
    await addActivityLogConn(
      conn,
      actor,
      `Applied sanction: ${violation.sanction} to ${violation.studentName} (${violation.id})`,
      "sanction",
    );
  }
  await syncStudentClearanceStatusConn(conn, violation.studentId);
  if (existing && String(existing.studentId) !== violation.studentId) {
    await syncStudentClearanceStatusConn(conn, String(existing.studentId));
  }
}

export async function upsertViolation(violation: Violation, actorName?: string) {
  await withTransaction(async (conn) => {
    await upsertViolationConn(conn, violation, actorName);
  });
}

export async function upsertViolationsBatch(
  violations: Violation[],
  actorName?: string,
) {
  await withTransaction(async (conn) => {
    for (const item of violations) {
      await upsertViolationConn(conn, item, actorName);
    }
  });
}

export async function upsertAppeal(
  rawAppeal: Appeal,
  actorName?: string,
  options?: { isStudentSubmission?: boolean; modifiedSanction?: string },
) {
  const appeal = validateAppealInput(rawAppeal);
  await withTransaction(async (conn) => {
    const [vioRows] = await conn.query<RowDataPacket[]>(
      "SELECT id, studentId, date, status, completionDate FROM violations WHERE id = ?",
      [appeal.violationId],
    );
    const violationRow = vioRows[0];
    if (!violationRow) {
      throw new Error("Referenced violation record does not exist.");
    }
    if (String(violationRow.studentId) !== appeal.studentId) {
      throw new Error(
        "Appeals can only be linked to violations belonging to the appealing student.",
      );
    }

    const [existingRows] = await conn.query<RowDataPacket[]>(
      "SELECT id, status, filedWithin48Hours FROM appeals WHERE id = ?",
      [appeal.id],
    );
    const existing = existingRows[0];

    if (options?.isStudentSubmission && existing) {
      throw new Error(
        "An appeal with this reference ID already exists and cannot be overwritten.",
      );
    }
    if (existing && String(existing.status) === "Decided") {
      throw new Error(
        "This appeal has already been decided and can no longer be modified.",
      );
    }

    if (!existing) {
      if (
        String(violationRow.status) === "deleted" ||
        String(violationRow.status) === "cleared" ||
        (violationRow.completionDate &&
          String(violationRow.completionDate).trim() !== "")
      ) {
        throw new Error(
          "Only active pending violation cases can be appealed.",
        );
      }
      const [dupApl] = await conn.query<RowDataPacket[]>(
        "SELECT id FROM appeals WHERE violationId = ?",
        [appeal.violationId],
      );
      if (dupApl[0]) {
        throw new Error(
          `An appeal (${dupApl[0].id}) has already been filed for violation ${appeal.violationId}.`,
        );
      }
    }

    let within48 = appeal.filedWithin48Hours;
    if (within48 === undefined) {
      if (
        existing &&
        existing.filedWithin48Hours !== null &&
        existing.filedWithin48Hours !== undefined
      ) {
        within48 = Boolean(existing.filedWithin48Hours);
      } else {
        const refMs = new Date(
          `${String(violationRow.date).slice(0, 10)}T00:00:00Z`,
        ).getTime();
        const subMs = new Date(
          `${appeal.submittedAt.slice(0, 10)}T00:00:00Z`,
        ).getTime();
        const diffHours = (subMs - refMs) / 3600000;
        within48 =
          Number.isNaN(refMs) || Number.isNaN(subMs)
            ? true
            : diffHours >= 0 && diffHours <= 48;
      }
    }

    const cleanModifiedSanction = options?.modifiedSanction
      ? sanitizeText(options.modifiedSanction, 150)
      : undefined;
    if (appeal.status === "Decided" && appeal.decision === "Modified") {
      if (!cleanModifiedSanction) {
        throw new Error(
          "A modified sanction must be selected when deciding an appeal as Modified.",
        );
      }
      if (String(violationRow.status) === "deleted") {
        throw new Error(
          "Cannot apply a modified sanction to a deleted violation record.",
        );
      }
    }

    await conn.execute(
      `INSERT INTO appeals (
         id, violationId, studentId, studentName, submittedAt, reason, details,
         attachment, status, filedWithin48Hours, escalationNotes, decision, decisionReason, decidedAt
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         violationId = VALUES(violationId),
         studentId = VALUES(studentId),
         studentName = VALUES(studentName),
         submittedAt = VALUES(submittedAt),
         reason = VALUES(reason),
         details = VALUES(details),
         attachment = VALUES(attachment),
         status = VALUES(status),
         filedWithin48Hours = VALUES(filedWithin48Hours),
         escalationNotes = VALUES(escalationNotes),
         decision = VALUES(decision),
         decisionReason = VALUES(decisionReason),
         decidedAt = VALUES(decidedAt)`,
      [
        appeal.id,
        appeal.violationId,
        appeal.studentId,
        appeal.studentName,
        appeal.submittedAt,
        appeal.reason,
        appeal.details,
        appeal.attachment ?? null,
        appeal.status,
        within48 ? 1 : 0,
        appeal.escalationNotes ?? null,
        appeal.decision ?? null,
        appeal.decisionReason ?? null,
        appeal.decidedAt ?? null,
      ],
    );

    const actor = actorName || appeal.studentName;
    if (!existing) {
      await addActivityLogConn(
        conn,
        actor,
        `Submitted appeal ${appeal.id} for violation ${appeal.violationId}`,
        "violation",
      );
    } else if (appeal.status === "Decided" && existing.status !== "Decided") {
      if (appeal.decision === "Dismissed") {
        await conn.execute(
          `UPDATE violations
           SET status = 'cleared',
               sanction = 'Dismissed on appeal',
               completionDate = ?,
               completionVerifier = ?,
               completionNotes = ?
           WHERE id = ? AND status != 'deleted'`,
          [
            appeal.decidedAt || getPhTodayIso(),
            actor,
            appeal.decisionReason || "Violation dismissed on appeal.",
            appeal.violationId,
          ],
        );
        await syncStudentClearanceStatusConn(conn, String(violationRow.studentId));
      } else if (appeal.decision === "Modified" && cleanModifiedSanction) {
        await conn.execute(
          `UPDATE violations
           SET status = 'pending',
               sanction = ?,
               completionDate = NULL,
               completionVerifier = NULL,
               completionNotes = NULL
           WHERE id = ? AND status != 'deleted'`,
          [cleanModifiedSanction, appeal.violationId],
        );
        await syncStudentClearanceStatusConn(conn, String(violationRow.studentId));
      }
      await addActivityLogConn(
        conn,
        actor,
        `Decided appeal ${appeal.id} (${appeal.decision}) for ${appeal.studentName}`,
        "sanction",
      );
    } else if (existing && appeal.status !== String(existing.status)) {
      await addActivityLogConn(
        conn,
        actor,
        `Updated appeal ${appeal.id} (${appeal.studentName}) to ${appeal.status}`,
        "violation",
      );
    }
  });
}

export async function upsertStudent(
  rawStudent: Student,
  actorName = "System Administrator",
  createPortalAccount = false,
) {
  const student = validateStudentInput(rawStudent);
  const cleanStudentId = student.studentId;
  const cleanName = student.name;

  await withTransaction(async (conn) => {
    const [dupRows] = await conn.query<RowDataPacket[]>(
      "SELECT id FROM students WHERE studentId = ? AND id != ?",
      [cleanStudentId, student.id],
    );
    if (dupRows[0]) {
      throw new Error(
        `Student ID ${cleanStudentId} is already assigned to another student.`,
      );
    }
    const [dupEmailRows] = await conn.query<RowDataPacket[]>(
      "SELECT id FROM students WHERE LOWER(email) = LOWER(?) AND id != ?",
      [student.email.trim(), student.id],
    );
    if (dupEmailRows[0]) {
      throw new Error(
        `Email address ${student.email.trim()} is already assigned to another student.`,
      );
    }

    const [existingRows] = await conn.query<RowDataPacket[]>(
      "SELECT id, name, studentId, email, phone FROM students WHERE id = ?",
      [student.id],
    );
    const existing = existingRows[0];

    await conn.execute(
      `INSERT INTO students (
         id, studentId, name, college, course, section, year, email, phone,
         address, guardianName, guardianPhone, clearanceStatus
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         studentId = VALUES(studentId),
         name = VALUES(name),
         college = VALUES(college),
         course = VALUES(course),
         section = VALUES(section),
         year = VALUES(year),
         email = VALUES(email),
         phone = VALUES(phone),
         address = VALUES(address),
         guardianName = VALUES(guardianName),
         guardianPhone = VALUES(guardianPhone)`,
      [
        student.id,
        cleanStudentId,
        cleanName,
        student.college || "CIT",
        student.course || "",
        student.section || "",
        student.year || "1st Year",
        String(student.email || "").trim(),
        String(student.phone || "").trim(),
        String(student.address || "").trim(),
        student.guardianName?.trim() || null,
        student.guardianPhone?.trim() || null,
        normalizeClearance(student.clearanceStatus || "Cleared"),
      ],
    );

    if (existing) {
      if (
        String(existing.name) !== cleanName ||
        String(existing.studentId) !== cleanStudentId
      ) {
        await conn.execute(
          "UPDATE violations SET studentName = ?, studentNo = ? WHERE studentId = ?",
          [cleanName, cleanStudentId, student.id],
        );
        await conn.execute(
          "UPDATE appeals SET studentName = ? WHERE studentId = ?",
          [cleanName, student.id],
        );
        await conn.execute(
          "UPDATE incident_reports SET reporterName = ?, reporterStudentNo = ? WHERE reporterStudentId = ?",
          [cleanName, cleanStudentId, student.id],
        );
      }
      if (String(existing.studentId) !== cleanStudentId) {
        await conn.execute(
          "UPDATE incident_reports SET reportedStudentNo = ? WHERE reportedStudentNo = ?",
          [cleanStudentId, String(existing.studentId)],
        );
      }
      if (
        String(existing.email).toLowerCase() !==
          student.email.trim().toLowerCase() ||
        String(existing.name) !== cleanName ||
        String(existing.phone) !== student.phone.trim()
      ) {
        await conn.execute(
          `UPDATE users SET name = ?, email = ?, phone = ?, department = ?
           WHERE LOWER(email) = LOWER(?) AND LOWER(role) LIKE '%student%'`,
          [
            cleanName,
            student.email.trim(),
            student.phone.trim(),
            `${student.college || "CHMSU"} — ${student.course || "Student"}`,
            String(existing.email),
          ],
        );
      }
    }

    await syncStudentClearanceStatusConn(conn, student.id);

    if (createPortalAccount && student.email?.trim()) {
      const [existingUsers] = await conn.query<RowDataPacket[]>(
        "SELECT id FROM users WHERE LOWER(email) = LOWER(?)",
        [student.email.trim()],
      );
      if (!existingUsers[0]) {
        const userId = `U-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
        await conn.execute(
          `INSERT INTO users (
             id, name, email, password, role, status, lastLogin, createdAt, phone, department
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            userId,
            cleanName,
            student.email.trim(),
            hashPassword("student123"),
            "Student",
            "active",
            "Never",
            new Date().toISOString().slice(0, 10),
            student.phone?.trim() || "09123456789",
            `${student.college || "CHMSU"} — ${student.course || "Student"}`,
          ],
        );
        await syncRoleUserCountsConn(conn);
      }
    }

    await addActivityLogConn(
      conn,
      actorName,
      `${existing ? "Updated" : "Added"} student directory record: ${cleanName} (${cleanStudentId})`,
      "user",
    );
  });
}

export async function importStudents(
  students: Student[],
  actorName = "System Administrator",
): Promise<{ imported: number; updated: number; skipped: number }> {
  let imported = 0;
  let updated = 0;
  let skipped = 0;

  await withTransaction(async (conn) => {
    for (const raw of students) {
      let s: Student;
      try {
        const cleanId = sanitizeText(raw.studentId, 16);
        s = validateStudentInput({
          ...raw,
          id: raw.id || `STU-${cleanId}`,
          studentId: cleanId,
          email: raw.email || `${cleanId}@gmail.com`,
          phone: raw.phone || "09000000000",
          address: raw.address || "Talisay City, Negros Occidental",
        });
      } catch {
        skipped++;
        continue;
      }

      const cleanStudentId = s.studentId;
      const cleanName = s.name;

      const [existingRows] = await conn.query<RowDataPacket[]>(
        "SELECT id, name, email FROM students WHERE studentId = ?",
        [cleanStudentId],
      );
      const existing = existingRows[0];
      const targetId =
        (existing?.id ? String(existing.id) : "") ||
        s.id ||
        `STU-${cleanStudentId}-${Math.random().toString(36).slice(2, 5)}`;

      const [dupImportEmail] = await conn.query<RowDataPacket[]>(
        "SELECT id FROM students WHERE LOWER(email) = LOWER(?) AND id != ?",
        [s.email.trim(), targetId],
      );
      if (dupImportEmail[0]) {
        skipped++;
        continue;
      }

      await conn.execute(
        `INSERT INTO students (
           id, studentId, name, college, course, section, year, email, phone,
           address, guardianName, guardianPhone, clearanceStatus
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           name = VALUES(name),
           college = VALUES(college),
           course = VALUES(course),
           section = VALUES(section),
           year = VALUES(year),
           email = VALUES(email),
           phone = VALUES(phone),
           address = VALUES(address),
           guardianName = COALESCE(VALUES(guardianName), guardianName),
           guardianPhone = COALESCE(VALUES(guardianPhone), guardianPhone)`,
        [
          targetId,
          cleanStudentId,
          cleanName,
          s.college || "CIT",
          s.course || "BS Information Systems",
          s.section || "1A",
          s.year || "1st Year",
          String(s.email || `${cleanStudentId}@gmail.com`).trim(),
          String(s.phone || "09000000000").trim(),
          String(s.address || "Talisay City, Negros Occidental").trim(),
          s.guardianName?.trim() || null,
          s.guardianPhone?.trim() || null,
          "Cleared",
        ],
      );

      if (
        existing &&
        (String(existing.name) !== cleanName ||
          String(existing.email).toLowerCase() !== s.email.trim().toLowerCase())
      ) {
        await conn.execute(
          "UPDATE violations SET studentName = ? WHERE studentId = ?",
          [cleanName, targetId],
        );
        await conn.execute(
          "UPDATE appeals SET studentName = ? WHERE studentId = ?",
          [cleanName, targetId],
        );
        await conn.execute(
          "UPDATE incident_reports SET reporterName = ? WHERE reporterStudentId = ?",
          [cleanName, targetId],
        );
        await conn.execute(
          "UPDATE users SET name = ?, email = ? WHERE LOWER(email) = LOWER(?) AND LOWER(role) LIKE '%student%'",
          [cleanName, s.email.trim(), String(existing.email)],
        );
      }

      await syncStudentClearanceStatusConn(conn, targetId);
      if (existing) {
        updated++;
      } else {
        imported++;
      }
    }

    await addActivityLogConn(
      conn,
      actorName,
      `Imported student roster via CSV (${imported} added, ${updated} updated, ${skipped} skipped)`,
      "user",
    );
  });

  return { imported, updated, skipped };
}

export async function removeStudent(
  id: string,
  actorName = "System Administrator",
) {
  await withTransaction(async (conn) => {
    const [rows] = await conn.query<RowDataPacket[]>(
      "SELECT name, studentId, email FROM students WHERE id = ?",
      [id],
    );
    const row = rows[0];
    if (!row) {
      throw new Error("Student record not found.");
    }
    const [caseRows] = await conn.query<RowDataPacket[]>(
      "SELECT COUNT(*) as count FROM violations WHERE studentId = ? AND status != 'deleted'",
      [id],
    );
    const activeCases = Number(caseRows[0]?.count ?? 0);
    if (activeCases > 0) {
      throw new Error(
        `Cannot delete ${row.name} while ${activeCases} active violation record(s) exist. Archive or remove their violation records first.`,
      );
    }
    await conn.execute("DELETE FROM incident_reports WHERE reporterStudentId = ?", [id]);
    if (row.email) {
      await conn.execute(
        "DELETE FROM users WHERE LOWER(email) = LOWER(?) AND LOWER(role) LIKE '%student%'",
        [String(row.email)],
      );
    }
    await conn.execute("DELETE FROM students WHERE id = ?", [id]);
    await syncRoleUserCountsConn(conn);
    await addActivityLogConn(
      conn,
      actorName,
      `Deleted student directory record: ${row.name} (${row.studentId})`,
      "delete",
    );
  });
}

export async function upsertIncident(
  rawIncident: IncidentReport,
  actorName?: string,
  forceAutoSeverity = false,
  isStudentSubmission = false,
) {
  const db = getPool();
  const [offenseRows] = await db.query<RowDataPacket[]>(
    "SELECT name, category FROM offenses WHERE isActive = 1",
  );
  const catalog = offenseRows.map((o) => ({
    name: String(o.name),
    category: o.category as OffenseCategory,
  }));
  const incident = validateIncidentInput(
    rawIncident,
    catalog,
    forceAutoSeverity,
  );

  await withTransaction(async (conn) => {
    const [existingRows] = await conn.query<RowDataPacket[]>(
      "SELECT id, status, convertedViolationId FROM incident_reports WHERE id = ?",
      [incident.id],
    );
    const existing = existingRows[0];
    if (isStudentSubmission && existing) {
      throw new Error(
        "An incident report with this reference ID already exists and cannot be overwritten.",
      );
    }
    if (
      existing &&
      String(existing.status) === "Converted to Violation" &&
      incident.status !== "Converted to Violation"
    ) {
      throw new Error(
        "This incident report has already been converted to an official violation and cannot be reverted.",
      );
    }
    const nowStamp = formatNow();

    await conn.execute(
      `INSERT INTO incident_reports (
         id, reporterStudentId, reporterName, reporterStudentNo, incidentType, category,
         incidentDate, incidentTime, location, reportedStudentNo, involvedPerson, remedySought, proofBasis,
         proofReference, witness, description, status, reviewedBy, notificationDate,
         meetingDate, promissoryAgreementNotes, preliminaryInquiryDate, writtenNoticeDate,
         hearingDate, hearingFindings, resolutionNotes, convertedViolationId, submittedAt, updatedAt
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         incidentType = VALUES(incidentType),
         category = VALUES(category),
         incidentDate = VALUES(incidentDate),
         incidentTime = VALUES(incidentTime),
         location = VALUES(location),
         reportedStudentNo = VALUES(reportedStudentNo),
         involvedPerson = VALUES(involvedPerson),
         remedySought = VALUES(remedySought),
         proofBasis = VALUES(proofBasis),
         proofReference = VALUES(proofReference),
         witness = VALUES(witness),
         description = VALUES(description),
         status = VALUES(status),
         reviewedBy = VALUES(reviewedBy),
         notificationDate = VALUES(notificationDate),
         meetingDate = VALUES(meetingDate),
         promissoryAgreementNotes = VALUES(promissoryAgreementNotes),
         preliminaryInquiryDate = VALUES(preliminaryInquiryDate),
         writtenNoticeDate = VALUES(writtenNoticeDate),
         hearingDate = VALUES(hearingDate),
         hearingFindings = VALUES(hearingFindings),
         resolutionNotes = VALUES(resolutionNotes),
         convertedViolationId = VALUES(convertedViolationId),
         updatedAt = VALUES(updatedAt)`,
      [
        incident.id,
        incident.reporterStudentId,
        incident.reporterName,
        incident.reporterStudentNo,
        incident.incidentType ?? null,
        incident.category,
        incident.incidentDate,
        incident.incidentTime,
        incident.location,
        incident.reportedStudentNo ?? null,
        incident.involvedPerson,
        incident.remedySought ?? null,
        incident.proofBasis ?? null,
        incident.proofReference ?? null,
        incident.witness ?? null,
        incident.description,
        incident.status,
        incident.reviewedBy ?? null,
        incident.notificationDate ?? null,
        incident.meetingDate ?? null,
        incident.promissoryAgreementNotes ?? null,
        incident.preliminaryInquiryDate ?? null,
        incident.writtenNoticeDate ?? null,
        incident.hearingDate ?? null,
        incident.hearingFindings ?? null,
        incident.resolutionNotes ?? null,
        incident.convertedViolationId ?? null,
        incident.submittedAt || nowStamp,
        nowStamp,
      ],
    );

    const actor = actorName || incident.reporterName || "OSAS Officer";
    if (!existing) {
      await addActivityLogConn(
        conn,
        actor,
        `Submitted incident report ${incident.id} (${incident.incidentType || "General"} — Auto-flagged: ${incident.category})`,
        "violation",
      );
    } else if (
      incident.status === "Converted to Violation" &&
      existing.status !== "Converted to Violation"
    ) {
      await addActivityLogConn(
        conn,
        actor,
        `Converted incident report ${incident.id} into official violation ${incident.convertedViolationId || ""}`.trim(),
        "violation",
      );
    } else {
      await addActivityLogConn(
        conn,
        actor,
        `Updated incident report ${incident.id} status to ${incident.status}`,
        "violation",
      );
    }
  });
}

export async function convertIncidentToViolations(
  incidentId: string,
  studentId: string,
  offenseIds: string[],
  resolutionNotes: string | undefined,
  actorName: string,
): Promise<string[]> {
  const createdIds: string[] = [];
  await withTransaction(async (conn) => {
    const [incRows] = await conn.query<RowDataPacket[]>(
      "SELECT * FROM incident_reports WHERE id = ?",
      [incidentId],
    );
    const inc = incRows[0];
    if (!inc) {
      throw new Error("Incident report not found.");
    }
    if (
      String(inc.status) === "Converted to Violation" ||
      (inc.convertedViolationId && String(inc.convertedViolationId).trim() !== "")
    ) {
      throw new Error(
        "This incident report has already been converted into an official violation.",
      );
    }

    const [stuRows] = await conn.query<RowDataPacket[]>(
      "SELECT id, studentId, name FROM students WHERE id = ?",
      [studentId],
    );
    const student = stuRows[0];
    if (!student) {
      throw new Error("Selected student respondent does not exist in the directory.");
    }

    const uniqueOffenseIds = [...new Set(offenseIds.filter(Boolean))];
    if (uniqueOffenseIds.length === 0) {
      throw new Error("At least one official CHMSU Handbook offense is required.");
    }

    const cleanNote = resolutionNotes ? sanitizeText(resolutionNotes, 2000, true) : "";
    const nowStamp = formatNow();

    for (const offId of uniqueOffenseIds) {
      const [offRows] = await conn.query<RowDataPacket[]>(
        "SELECT id, handbookNo, name, category, nature FROM offenses WHERE id = ?",
        [offId],
      );
      const offRow = offRows[0];
      if (!offRow) {
        throw new Error(`Referenced offense (${offId}) does not exist.`);
      }

      const violationId = generateUniqueRecordId("VIO");
      const category = (String(offRow.category) === "Minor" ? "Minor" : "Major") as OffenseCategory;
      const nature = (offRow.nature ? String(offRow.nature) : "Administrative") as OffenseNature;
      const authority = getResponsibleAuthority(nature, category);
      const ruleSection = offRow.handbookNo
        ? `CHMSU Handbook — ${category} Offense #${offRow.handbookNo} (${authority})`
        : `CHMSU Student Handbook (${authority})`;

      const newViolation: Violation = {
        id: violationId,
        studentId: String(student.id),
        studentName: String(student.name),
        studentNo: String(student.studentId),
        offense: String(offRow.name),
        offenseCategory: category,
        status: "pending",
        date: String(inc.incidentDate),
        time: String(inc.incidentTime),
        location: String(inc.location),
        recordedBy: actorName,
        proofBasis: inc.proofBasis
          ? String(inc.proofBasis)
          : "Witness / Student Incident Report",
        proofReference: inc.proofReference ? String(inc.proofReference) : String(inc.id),
        notes: `Verified from student incident report ${inc.id} (Reported by ${inc.reporterName}, ${inc.reporterStudentNo}). ${inc.description}${
          cleanNote ? ` | OSAS Verification: ${cleanNote}` : ""
        }`,
        ruleSection,
      };
      await upsertViolationConn(conn, newViolation, actorName);
      createdIds.push(violationId);
    }

    const joinedIds = createdIds.join(", ");
    await conn.execute(
      `UPDATE incident_reports
       SET status = 'Converted to Violation',
           reviewedBy = ?,
           resolutionNotes = ?,
           convertedViolationId = ?,
           updatedAt = ?
       WHERE id = ?`,
      [
        actorName,
        cleanNote || `Verified by OSAS and logged as official violation ${joinedIds}.`,
        joinedIds,
        nowStamp,
        incidentId,
      ],
    );

    await addActivityLogConn(
      conn,
      actorName,
      `Verified incident ${incidentId} and created official violation(s): ${joinedIds}`,
      "violation",
    );
  });
  return createdIds;
}

export async function upsertOffense(
  rawOffense: Offense,
  actorName = "System Administrator",
) {
  const offense = validateOffenseInput(rawOffense);
  await withTransaction(async (conn) => {
    const [dupRows] = await conn.query<RowDataPacket[]>(
      "SELECT id FROM offenses WHERE LOWER(name) = LOWER(?) AND id != ?",
      [offense.name.trim(), offense.id],
    );
    if (dupRows[0]) {
      throw new Error("An offense with that exact title already exists.");
    }

    const [existingRows] = await conn.query<RowDataPacket[]>(
      "SELECT id, name, category FROM offenses WHERE id = ?",
      [offense.id],
    );
    const existing = existingRows[0];

    await conn.execute(
      `INSERT INTO offenses (id, handbookNo, name, category, nature, description, isDefault, isActive)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         handbookNo = VALUES(handbookNo),
         name = VALUES(name),
         category = VALUES(category),
         nature = VALUES(nature),
         description = VALUES(description),
         isDefault = VALUES(isDefault),
         isActive = VALUES(isActive)`,
      [
        offense.id,
        offense.handbookNo ?? null,
        offense.name.trim(),
        offense.category,
        offense.nature ?? "Administrative",
        offense.description,
        offense.isDefault ? 1 : 0,
        offense.isActive ? 1 : 0,
      ],
    );

    if (
      existing &&
      (String(existing.name) !== offense.name.trim() ||
        String(existing.category) !== offense.category)
    ) {
      await conn.execute(
        "UPDATE violations SET offense = ?, offenseCategory = ? WHERE offense = ?",
        [offense.name.trim(), offense.category, String(existing.name)],
      );
      if (String(existing.name) !== offense.name.trim()) {
        const [incRows] = await conn.query<RowDataPacket[]>(
          "SELECT id, incidentType FROM incident_reports WHERE incidentType LIKE ?",
          [`%${String(existing.name)}%`],
        );
        for (const r of incRows) {
          const updatedType = String(r.incidentType)
            .split("|")
            .map((part) =>
              part.trim().toLowerCase() === String(existing.name).toLowerCase()
                ? offense.name.trim()
                : part.trim(),
            )
            .join(" | ");
          await conn.execute(
            "UPDATE incident_reports SET incidentType = ? WHERE id = ?",
            [updatedType, String(r.id)],
          );
        }
      }
    }

    await addActivityLogConn(
      conn,
      actorName,
      `${existing ? "Updated" : "Added"} offense: ${offense.name}`,
      "offense",
    );
  });
}

export async function removeOffense(
  id: string,
  actorName = "System Administrator",
) {
  await withTransaction(async (conn) => {
    const [rows] = await conn.query<RowDataPacket[]>(
      "SELECT name, isDefault FROM offenses WHERE id = ?",
      [id],
    );
    const row = rows[0];
    if (row?.isDefault) {
      throw new Error("Official CHMSU Handbook offenses cannot be deleted.");
    }
    if (row) {
      const [refRows] = await conn.query<RowDataPacket[]>(
        "SELECT COUNT(*) as count FROM violations WHERE LOWER(offense) = LOWER(?) AND status != 'deleted'",
        [String(row.name)],
      );
      const count = Number(refRows[0]?.count ?? 0);
      if (count > 0) {
        throw new Error(
          `Cannot delete "${row.name}" because it is linked to ${count} active violation record(s). Deactivate it instead.`,
        );
      }
    }
    await conn.execute("DELETE FROM offenses WHERE id = ?", [id]);
    if (row) {
      await addActivityLogConn(
        conn,
        actorName,
        `Deleted offense: ${row.name}`,
        "delete",
      );
    }
  });
}

const OFFICIAL_SANCTION_IDS = new Set(["1", "2", "3", "4", "5", "6"]);

export async function upsertSanction(
  rawSanction: Sanction,
  actorName = "System Administrator",
) {
  const sanction = validateSanctionInput(rawSanction);
  await withTransaction(async (conn) => {
    const [dupRows] = await conn.query<RowDataPacket[]>(
      "SELECT id FROM sanctions WHERE LOWER(name) = LOWER(?) AND id != ?",
      [sanction.name.trim(), sanction.id],
    );
    if (dupRows[0]) {
      throw new Error("A sanction with that exact name already exists.");
    }

    const [existingRows] = await conn.query<RowDataPacket[]>(
      "SELECT id, name FROM sanctions WHERE id = ?",
      [sanction.id],
    );
    const existing = existingRows[0];

    await conn.execute(
      `INSERT INTO sanctions (id, name, description, duration, isActive)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         name = VALUES(name),
         description = VALUES(description),
         duration = VALUES(duration),
         isActive = VALUES(isActive)`,
      [
        sanction.id,
        sanction.name.trim(),
        sanction.description,
        sanction.duration ?? null,
        sanction.isActive ? 1 : 0,
      ],
    );

    if (existing && String(existing.name) !== sanction.name.trim()) {
      await conn.execute(
        "UPDATE violations SET sanction = ? WHERE sanction = ?",
        [sanction.name.trim(), String(existing.name)],
      );
    }

    await addActivityLogConn(
      conn,
      actorName,
      `${existing ? "Updated" : "Added"} sanction: ${sanction.name}`,
      "sanction",
    );
  });
}

export async function removeSanction(
  id: string,
  actorName = "System Administrator",
) {
  await withTransaction(async (conn) => {
    if (OFFICIAL_SANCTION_IDS.has(id)) {
      throw new Error(
        "Official CHMSU Handbook sanctions cannot be deleted. You may deactivate them instead.",
      );
    }
    const [rows] = await conn.query<RowDataPacket[]>(
      "SELECT name FROM sanctions WHERE id = ?",
      [id],
    );
    if (rows[0]) {
      const [refRows] = await conn.query<RowDataPacket[]>(
        "SELECT COUNT(*) as count FROM violations WHERE LOWER(sanction) = LOWER(?) AND status != 'deleted'",
        [String(rows[0].name)],
      );
      const count = Number(refRows[0]?.count ?? 0);
      if (count > 0) {
        throw new Error(
          `Cannot delete "${rows[0].name}" while it is assigned to ${count} active violation record(s). Deactivate it instead.`,
        );
      }
    }
    await conn.execute("DELETE FROM sanctions WHERE id = ?", [id]);
    if (rows[0]) {
      await addActivityLogConn(
        conn,
        actorName,
        `Deleted sanction: ${rows[0].name}`,
        "delete",
      );
    }
  });
}

export async function upsertUser(
  rawUser: SystemUser,
  actorName = "System Administrator",
  currentActorUserId?: string,
) {
  const user = validateUserInput(rawUser);
  await withTransaction(async (conn) => {
    const [dupRows] = await conn.query<RowDataPacket[]>(
      "SELECT id FROM users WHERE LOWER(email) = LOWER(?) AND id != ?",
      [user.email.trim(), user.id],
    );
    if (dupRows[0]) {
      throw new Error("A user account with that email address already exists.");
    }

    const [existingRows] = await conn.query<RowDataPacket[]>(
      "SELECT id, role, status, password, phone, department FROM users WHERE id = ?",
      [user.id],
    );
    const existing = existingRows[0];

    const isSelf = Boolean(currentActorUserId && currentActorUserId === user.id);
    const nextIsAdmin = mapRoleLabelToRoleKey(user.role) === "admin";
    const wasActiveAdmin =
      Boolean(existing) &&
      mapRoleLabelToRoleKey(String(existing.role)) === "admin" &&
      String(existing.status) === "active";

    if (isSelf && user.status !== "active") {
      throw new Error("You cannot deactivate your own currently signed-in account.");
    }
    if (isSelf && !nextIsAdmin) {
      throw new Error(
        "You cannot remove System Administrator access from your own account.",
      );
    }
    if (wasActiveAdmin && (!nextIsAdmin || user.status !== "active")) {
      const [adminRows] = await conn.query<RowDataPacket[]>(
        "SELECT COUNT(*) as count FROM users WHERE id != ? AND status = 'active' AND LOWER(role) LIKE '%admin%'",
        [user.id],
      );
      if (Number(adminRows[0]?.count ?? 0) === 0) {
        throw new Error(
          "Cannot deactivate or demote the last active System Administrator.",
        );
      }
    }

    let passwordToSave: string;
    if (user.password && user.password.trim().length > 0) {
      const trimmed = user.password.trim();
      passwordToSave = isHashedPassword(trimmed)
        ? trimmed
        : hashPassword(trimmed);
    } else if (existing?.password) {
      passwordToSave = String(existing.password);
    } else {
      passwordToSave = hashPassword(defaultSeedPasswordForRole(user.role));
    }

    await conn.execute(
      `INSERT INTO users (id, name, email, password, role, status, lastLogin, createdAt, phone, department)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         name = VALUES(name),
         email = VALUES(email),
         password = VALUES(password),
         role = VALUES(role),
         status = VALUES(status),
         lastLogin = VALUES(lastLogin),
         createdAt = VALUES(createdAt),
         phone = VALUES(phone),
         department = VALUES(department)`,
      [
        user.id,
        user.name,
        user.email.trim(),
        passwordToSave,
        user.role,
        user.status,
        user.lastLogin,
        user.createdAt,
        user.phone ?? existing?.phone ?? "09123456789",
        user.department ??
          existing?.department ??
          "Office of Student Affairs and Services (OSAS)",
      ],
    );
    await syncRoleUserCountsConn(conn);
    await addActivityLogConn(
      conn,
      actorName,
      `${existing ? "Updated" : "Created"} user: ${user.name}`,
      "user",
    );
  });
}

export async function removeUser(
  id: string,
  actorName = "System Administrator",
) {
  await withTransaction(async (conn) => {
    const [rows] = await conn.query<RowDataPacket[]>(
      "SELECT name, role, status FROM users WHERE id = ?",
      [id],
    );
    const row = rows[0];
    if (
      row &&
      mapRoleLabelToRoleKey(String(row.role)) === "admin" &&
      String(row.status) === "active"
    ) {
      const [adminRows] = await conn.query<RowDataPacket[]>(
        "SELECT COUNT(*) as count FROM users WHERE id != ? AND status = 'active' AND LOWER(role) LIKE '%admin%'",
        [id],
      );
      if (Number(adminRows[0]?.count ?? 0) === 0) {
        throw new Error("Cannot delete the last active System Administrator.");
      }
    }
    await conn.execute("DELETE FROM users WHERE id = ?", [id]);
    await syncRoleUserCountsConn(conn);
    if (row) {
      await addActivityLogConn(
        conn,
        actorName,
        `Deleted user: ${row.name}`,
        "delete",
      );
    }
  });
}

export async function upsertRole(
  rawRole: SystemRole,
  actorName = "System Administrator",
) {
  const role = validateRoleInput(rawRole);
  await withTransaction(async (conn) => {
    const [dupRows] = await conn.query<RowDataPacket[]>(
      "SELECT id FROM roles WHERE LOWER(name) = LOWER(?) AND id != ?",
      [role.name.trim(), role.id],
    );
    if (dupRows[0]) {
      throw new Error("A system role with that name already exists.");
    }

    const [existingRows] = await conn.query<RowDataPacket[]>(
      "SELECT id, name FROM roles WHERE id = ?",
      [role.id],
    );
    const existing = existingRows[0];

    const isSystemAdminRole =
      role.id === "R001" ||
      (existing && String(existing.name).toLowerCase().includes("admin"));
    if (isSystemAdminRole) {
      if (!role.isActive) {
        throw new Error("The System Administrator role cannot be deactivated.");
      }
      if (!role.name.toLowerCase().includes("admin")) {
        throw new Error(
          'The System Administrator role name must keep "Admin" so administrator access is preserved.',
        );
      }
      if (
        !role.permissions.includes("Users Management") ||
        !role.permissions.includes("System Roles")
      ) {
        throw new Error(
          "The System Administrator role must retain Users Management and System Roles permissions.",
        );
      }
    }

    await conn.execute(
      `INSERT INTO roles (id, name, description, permissionsJson, userCount, isActive)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         name = VALUES(name),
         description = VALUES(description),
         permissionsJson = VALUES(permissionsJson),
         userCount = VALUES(userCount),
         isActive = VALUES(isActive)`,
      [
        role.id,
        role.name.trim(),
        role.description,
        JSON.stringify(role.permissions),
        role.userCount,
        role.isActive ? 1 : 0,
      ],
    );

    if (
      existing &&
      String(existing.name).toLowerCase() !== role.name.trim().toLowerCase()
    ) {
      await conn.execute(
        "UPDATE users SET role = ? WHERE LOWER(role) = LOWER(?)",
        [role.name.trim(), String(existing.name)],
      );
    }

    await syncRoleUserCountsConn(conn);

    await addActivityLogConn(
      conn,
      actorName,
      `${existing ? "Updated" : "Created"} system role: ${role.name}`,
      "user",
    );
  });
}

export async function removeRole(
  id: string,
  actorName = "System Administrator",
) {
  await withTransaction(async (conn) => {
    const [rows] = await conn.query<RowDataPacket[]>(
      "SELECT name FROM roles WHERE id = ?",
      [id],
    );
    const row = rows[0];
    if (row) {
      const [countRows] = await conn.query<RowDataPacket[]>(
        "SELECT COUNT(*) as count FROM users WHERE LOWER(role) = LOWER(?)",
        [String(row.name)],
      );
      if (Number(countRows[0]?.count ?? 0) > 0) {
        throw new Error("Cannot delete a role that has assigned users.");
      }
    }
    await conn.execute("DELETE FROM roles WHERE id = ?", [id]);
    if (row) {
      await addActivityLogConn(
        conn,
        actorName,
        `Deleted system role: ${row.name}`,
        "delete",
      );
    }
  });
}

export async function updateProfileInfo(
  currentEmail: string,
  rawUpdates: { name: string; email: string; phone: string; department: string },
) {
  const updates = validateProfileUpdates(rawUpdates);
  await withTransaction(async (conn) => {
    const [dupRows] = await conn.query<RowDataPacket[]>(
      "SELECT id FROM users WHERE LOWER(email) = LOWER(?) AND LOWER(email) != LOWER(?)",
      [updates.email.trim(), currentEmail.trim()],
    );
    if (dupRows[0]) {
      throw new Error("That email address is already assigned to another account.");
    }

    await conn.execute(
      `UPDATE users
       SET name = ?, email = ?, phone = ?, department = ?
       WHERE LOWER(email) = LOWER(?)`,
      [
        updates.name,
        updates.email.trim(),
        updates.phone,
        updates.department,
        currentEmail,
      ],
    );
    await conn.execute(
      `UPDATE students
       SET email = ?, phone = ?
       WHERE LOWER(email) = LOWER(?)`,
      [updates.email.trim(), updates.phone, currentEmail],
    );
    await addActivityLogConn(
      conn,
      updates.name,
      "Updated personal profile information",
      "user",
    );
  });
}

export async function lookupStudentByNumber(studentNo: string): Promise<{
  studentId: string;
  name: string;
  college: string;
  course: string;
  section: string;
} | null> {
  const clean = String(studentNo || "").trim();
  if (!/^\d{8}$/.test(clean)) return null;
  const db = getPool();
  const [rows] = await db.query<RowDataPacket[]>(
    "SELECT studentId, name, college, course, section FROM students WHERE studentId = ?",
    [clean],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    studentId: String(row.studentId),
    name: String(row.name),
    college: String(row.college || ""),
    course: String(row.course || ""),
    section: String(row.section || ""),
  };
}

export async function updateUserPassword(
  email: string,
  oldPassword: string,
  newPassword: string,
) {
  if (newPassword.trim().length < 8) {
    throw new Error("New password must be at least 8 characters long.");
  }
  const db = getPool();
  const [rows] = await db.query<RowDataPacket[]>(
    "SELECT id, name, password FROM users WHERE LOWER(email) = LOWER(?)",
    [email],
  );
  const row = rows[0];
  if (!row) {
    throw new Error("User account not found.");
  }
  const check = verifyPassword(oldPassword, String(row.password || ""));
  if (!check.valid) {
    throw new Error("Current password is incorrect.");
  }
  await db.execute("UPDATE users SET password = ? WHERE id = ?", [
    hashPassword(newPassword),
    row.id,
  ]);
  await addActivityLog(String(row.name), "Changed account password", "user");
}
