import type {
  Appeal,
  IncidentReport,
  IncidentStatus,
  Offense,
  OffenseCategory,
  OffenseNature,
  Sanction,
  Student,
  SystemRole,
  SystemUser,
  TalisayCollege,
  Violation,
} from "../src/components/mock-data.ts";

const VALID_COLLEGES = new Set<TalisayCollege>([
  "COENG",
  "CIT",
  "COED",
  "CAS",
  "CBMA",
]);
const VALID_CATEGORIES = new Set<OffenseCategory>(["Minor", "Major"]);
const VALID_NATURES = new Set<OffenseNature>([
  "Personal",
  "Academic",
  "Administrative",
]);
const VALID_VIOLATION_STATUS = new Set(["pending", "cleared", "deleted"]);
const VALID_APPEAL_STATUS = new Set([
  "Submitted",
  "Under Review",
  "Arbitration / Settlement",
  "Referred to Legal Office",
  "Decided",
]);
const VALID_APPEAL_DECISIONS = new Set(["Upheld", "Modified", "Dismissed"]);
const VALID_INCIDENT_STATUS = new Set<IncidentStatus>([
  "Pending Verification",
  "Under Review",
  "Resolved via Promissory Agreement",
  "Preliminary Inquiry",
  "Written Notice Issued",
  "Elevated to SGDT",
  "Converted to Violation",
  "Closed",
]);
const VALID_USER_STATUS = new Set(["active", "inactive"]);

const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const PHONE_REGEX = /^[0-9+\-\s()]{7,20}$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * Strips control characters, zero-width characters, raw HTML/script tags,
 * and collapses excess whitespace so no dirty or injected markup enters the DB.
 */
export function sanitizeText(
  value: unknown,
  maxLength = 500,
  preserveNewlines = false,
): string {
  if (value === null || value === undefined) return "";
  let s = String(value)
    // Remove script/style blocks completely
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    // Strip any remaining HTML tags
    .replace(/<[^>]*>/g, "")
    // Remove control characters and zero-width characters
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200D\uFEFF]/g, "");

  if (preserveNewlines) {
    s = s
      .replace(/\r\n/g, "\n")
      .replace(/[ \t]+/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  } else {
    s = s.replace(/\s+/g, " ").trim();
  }
  return s.slice(0, maxLength);
}

export function sanitizeOptional(
  value: unknown,
  maxLength = 500,
  preserveNewlines = false,
): string | undefined {
  const cleaned = sanitizeText(value, maxLength, preserveNewlines);
  return cleaned.length > 0 ? cleaned : undefined;
}

export function isValidCalendarDate(dateStr: string): boolean {
  if (!DATE_REGEX.test(dateStr)) return false;
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function isFutureDate(dateStr: string): boolean {
  // Allow today in UTC+8 (Philippines time)
  const phNow = new Date(Date.now() + 8 * 60 * 60 * 1000);
  const todayPh = phNow.toISOString().slice(0, 10);
  return dateStr > todayPh;
}

function isLowQualitySpamText(text: string): boolean {
  const compact = text.replace(/\s+/g, "");
  if (compact.length === 0) return true;
  // Reject repeated single character like "aaaaaaaaaa" or ".........."
  if (/^(.)\1{4,}$/.test(compact)) return true;
  // Must contain at least 2 alphanumeric characters
  const alphaNum = compact.replace(/[^A-Za-z0-9]/g, "");
  return alphaNum.length < 3;
}

const MAJOR_ESCALATION_KEYWORDS = [
  /\bweapon\b/i,
  /\bknife\b/i,
  /\bblades?\b/i,
  /\bgun\b/i,
  /\bfirearm\b/i,
  /\bexplosive\b/i,
  /\bassault\b/i,
  /\bviolence\b/i,
  /\bpunch(ed|ing)?\b/i,
  /\bfight(ing)?\b/i,
  /\bbrawl\b/i,
  /\bthreat(en|ened|ening|s)?\b/i,
  /\bkill\b/i,
  /\bdrugs?\b/i,
  /\bmarijuana\b/i,
  /\bshabu\b/i,
  /\balcohol\b/i,
  /\bliquor\b/i,
  /\bdrunk(en)?\b/i,
  /\bintoxicat\w*\b/i,
  /\bvandal(ism|iz\w*)?\b/i,
  /\bdestroy(ed|ing)?\b/i,
  /\bfire\s*(extinguisher|alarm)\b/i,
  /\barson\b/i,
  /\bharass(ment|ed|ing)?\b/i,
  /\brape\b/i,
  /\blascivious\w*\b/i,
  /\bpornograph\w*\b/i,
  /\bstalk(ing|ed)?\b/i,
  /\bextort(ion|ing)?\b/i,
  /\btheft\b/i,
  /\bstole(n)?\b/i,
  /\bsteal(ing)?\b/i,
  /\brob(bery|bed|bing)?\b/i,
  /\bhazing\b/i,
  /\bfalsif(y|ied|ication)\b/i,
  /\bforg(e|ed|ery|ing)\b/i,
  /\btamper(ed|ing)?\b/i,
  /\bcheat(ed|ing)?\b/i,
  /\bplagiar(ism|iz\w*)?\b/i,
  /\bbriber(y|ies)\b/i,
  /\bbull(y|ied|ying)\b/i,
  /\bcyberbull\w*\b/i,
  /\bslander\b/i,
  /\blibel\b/i,
  /\bswindl\w*\b/i,
  /\bfraud\b/i,
  /\bmalversation\b/i,
  /\bdiscourtes(y|ies)\b/i,
  /\btrespass(ed|ing)?\b/i,
];

/**
 * Deterministically classifies incident severity strictly as Minor or Major
 * per the official CHMSU Student Handbook (Items 1–18 Minor, Items 19–49 Major):
 * 1) Handbook offenses catalog lookup by incidentType
 * 2) Safety-net keyword escalation on incidentType + narrative description
 */
export function classifyIncidentSeverity(
  incidentType: string,
  description: string,
  offensesCatalog: Pick<Offense, "name" | "category">[],
): OffenseCategory {
  let detected: OffenseCategory = "Minor";

  const selectedTypes = sanitizeText(incidentType, 1200)
    .split("|")
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean);

  for (const cleanType of selectedTypes) {
    const matched = offensesCatalog.find(
      (o) => o.name.trim().toLowerCase() === cleanType,
    );
    if (matched && VALID_CATEGORIES.has(matched.category)) {
      if (matched.category === "Major") {
        detected = "Major";
      }
    }
  }

  const combined = `${incidentType} ${description}`;
  if (MAJOR_ESCALATION_KEYWORDS.some((rx) => rx.test(combined))) {
    detected = "Major";
  }

  return detected;
}

export function validateStudentInput(raw: Student): Student {
  const id = sanitizeText(raw.id, 64);
  if (!id) throw new Error("Student record ID is required.");

  const studentId = sanitizeText(raw.studentId, 16);
  if (!/^\d{8}$/.test(studentId)) {
    throw new Error(
      "Student ID must be an official 8-digit CHMSU number (e.g., 20210831).",
    );
  }

  const name = sanitizeText(raw.name, 150);
  if (name.length < 2 || isLowQualitySpamText(name)) {
    throw new Error("Please enter a valid student full name (at least 2 characters).");
  }

  const collegeUpper = sanitizeText(raw.college, 20).toUpperCase() as TalisayCollege;
  if (!VALID_COLLEGES.has(collegeUpper)) {
    throw new Error(
      "College must be a valid CHMSU Talisay Campus college (COENG, CIT, COED, CAS, or CBMA).",
    );
  }

  const course = sanitizeText(raw.course, 150);
  if (course.length < 2) {
    throw new Error("Academic course / degree program is required.");
  }

  const section = sanitizeText(raw.section, 50) || "1A";
  const year = sanitizeText(raw.year, 30) || "1st Year";

  const email = sanitizeText(raw.email, 150).toLowerCase();
  if (!EMAIL_REGEX.test(email)) {
    throw new Error("Please provide a valid student email address.");
  }

  const phone = sanitizeText(raw.phone, 40) || "09000000000";
  if (!PHONE_REGEX.test(phone)) {
    throw new Error("Phone number contains invalid characters or length.");
  }

  const address = sanitizeText(raw.address, 300) || "Talisay City, Negros Occidental";

  const guardianName = sanitizeOptional(raw.guardianName, 150);
  const guardianPhone = sanitizeOptional(raw.guardianPhone, 40);
  if (guardianPhone && !PHONE_REGEX.test(guardianPhone)) {
    throw new Error("Guardian phone number contains invalid characters or length.");
  }

  const clearanceStatus =
    String(raw.clearanceStatus || "").toLowerCase() === "active hold" ||
    String(raw.clearanceStatus || "").toLowerCase() === "pending"
      ? "Active Hold"
      : "Cleared";

  return {
    id,
    studentId,
    name,
    college: collegeUpper,
    course,
    section,
    year,
    email,
    phone,
    address,
    guardianName,
    guardianPhone,
    clearanceStatus,
  };
}

export function validateViolationInput(raw: Violation): Violation {
  const id = sanitizeText(raw.id, 64);
  if (!id) throw new Error("Violation ID is required.");

  const studentId = sanitizeText(raw.studentId, 64);
  const studentName = sanitizeText(raw.studentName, 150);
  const studentNo = sanitizeText(raw.studentNo, 16);
  if (!studentId || !studentName || !/^\d{8}$/.test(studentNo)) {
    throw new Error(
      "A valid enrolled student with an 8-digit Student ID is required.",
    );
  }

  const offense = sanitizeText(raw.offense, 255);
  if (offense.length < 2) {
    throw new Error("Offense title is required.");
  }

  const offenseCategory = raw.offenseCategory;
  if (!VALID_CATEGORIES.has(offenseCategory)) {
    throw new Error(
      "Offense category must be Minor or Major per the CHMSU Student Handbook.",
    );
  }

  const status = raw.status;
  if (!VALID_VIOLATION_STATUS.has(status)) {
    throw new Error("Invalid violation status.");
  }

  const date = sanitizeText(raw.date, 30);
  if (!isValidCalendarDate(date)) {
    throw new Error("Violation date must be a valid YYYY-MM-DD date.");
  }
  if (isFutureDate(date)) {
    throw new Error("Violation date cannot be set in the future.");
  }

  const time = sanitizeText(raw.time, 30);
  if (!TIME_REGEX.test(time)) {
    throw new Error("Violation time must be in valid HH:MM (24-hour) format.");
  }
  if (time < "06:00" || time > "19:00") {
    throw new Error(
      "Violation time must be within CHMSU campus hours (6:00 AM – 7:00 PM).",
    );
  }

  const location = sanitizeText(raw.location, 150);
  if (location.length < 2) {
    throw new Error("Talisay Campus location is required.");
  }

  const recordedBy = sanitizeText(raw.recordedBy, 150) || "OSAS Officer";
  const ruleSection =
    sanitizeText(raw.ruleSection, 150) || "CHMSU Student Handbook";

  let sanctionCompletion = raw.sanctionCompletion;
  if (sanctionCompletion) {
    const compDate = sanitizeText(sanctionCompletion.date, 30);
    if (!isValidCalendarDate(compDate)) {
      throw new Error("Sanction completion date must be a valid YYYY-MM-DD date.");
    }
    if (isFutureDate(compDate)) {
      throw new Error("Sanction completion date cannot be in the future.");
    }
    if (compDate < date) {
      throw new Error(
        "Sanction completion date cannot be earlier than the violation date.",
      );
    }
    sanctionCompletion = {
      date: compDate,
      verifier: sanitizeText(sanctionCompletion.verifier, 150) || "OSAS Officer",
      notes: sanitizeOptional(sanctionCompletion.notes, 1000, true),
    };
  }

  return {
    id,
    studentId,
    studentName,
    studentNo,
    offense,
    offenseCategory,
    status,
    date,
    time,
    location,
    recordedBy,
    notes: sanitizeOptional(raw.notes, 2000, true),
    proofBasis: sanitizeOptional(raw.proofBasis, 150),
    proofReference: sanitizeOptional(raw.proofReference, 200),
    sanction: sanitizeOptional(raw.sanction, 150),
    ruleSection,
    sanctionCompletion,
  };
}

export function validateAppealInput(raw: Appeal): Appeal {
  const id = sanitizeText(raw.id, 64);
  const violationId = sanitizeText(raw.violationId, 64);
  const studentId = sanitizeText(raw.studentId, 64);
  const studentName = sanitizeText(raw.studentName, 150);
  if (!id || !violationId || !studentId || !studentName) {
    throw new Error("Appeal must reference a valid violation and student.");
  }

  const reason = sanitizeText(raw.reason, 255);
  if (reason.length < 5 || isLowQualitySpamText(reason)) {
    throw new Error(
      "Appeal summary / grounds must be at least 5 meaningful characters.",
    );
  }

  const details = sanitizeText(raw.details, 2000, true);
  if (details.length < 15 || isLowQualitySpamText(details)) {
    throw new Error(
      "Detailed written statement must be at least 15 meaningful characters.",
    );
  }

  const status = raw.status;
  if (!VALID_APPEAL_STATUS.has(status)) {
    throw new Error("Invalid appeal status.");
  }

  const decision = raw.decision;
  if (decision && !VALID_APPEAL_DECISIONS.has(decision)) {
    throw new Error("Invalid appeal decision.");
  }

  const decisionReason = sanitizeOptional(raw.decisionReason, 2000, true);
  if (status === "Decided") {
    if (!decision) {
      throw new Error("A decision (Upheld, Modified, or Dismissed) is required.");
    }
    if (!decisionReason || decisionReason.length < 10) {
      throw new Error(
        "Written decision reasoning must be at least 10 characters.",
      );
    }
  }

  const phToday = new Date(Date.now() + 8 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  const submittedAt = sanitizeText(raw.submittedAt, 30) || phToday;
  if (!isValidCalendarDate(submittedAt)) {
    throw new Error("Appeal submission date is invalid.");
  }
  if (isFutureDate(submittedAt)) {
    throw new Error("Appeal submission date cannot be in the future.");
  }

  const decidedAt = sanitizeOptional(raw.decidedAt, 30);
  if (decidedAt) {
    if (!isValidCalendarDate(decidedAt)) {
      throw new Error("Appeal decision date is invalid.");
    }
    if (isFutureDate(decidedAt)) {
      throw new Error("Appeal decision date cannot be in the future.");
    }
    if (decidedAt < submittedAt) {
      throw new Error(
        "Appeal decision date cannot be earlier than the submission date.",
      );
    }
  }

  const escalationNotes = sanitizeOptional(raw.escalationNotes, 2000, true);
  if (
    status === "Referred to Legal Office" &&
    (!escalationNotes || escalationNotes.length < 10)
  ) {
    throw new Error(
      "Please enter referral notes (at least 10 characters) when elevating an appeal to the Legal Office.",
    );
  }

  return {
    id,
    violationId,
    studentId,
    studentName,
    submittedAt,
    reason,
    details,
    attachment: sanitizeOptional(raw.attachment, 255),
    status,
    filedWithin48Hours:
      typeof raw.filedWithin48Hours === "boolean"
        ? raw.filedWithin48Hours
        : undefined,
    escalationNotes,
    decision,
    decisionReason,
    decidedAt,
  };
}

export function validateIncidentInput(
  raw: IncidentReport,
  offensesCatalog: Pick<Offense, "name" | "category">[],
  forceAutoSeverity: boolean,
): IncidentReport {
  const id = sanitizeText(raw.id, 64);
  if (!id) throw new Error("Incident report ID is required.");

  const reporterStudentId = sanitizeText(raw.reporterStudentId, 64);
  const reporterName = sanitizeText(raw.reporterName, 150);
  const reporterStudentNo = sanitizeText(raw.reporterStudentNo, 16);
  if (!reporterStudentId || !reporterName) {
    throw new Error("Reporter student information is required.");
  }

  const rawIncidentTypes = sanitizeText(raw.incidentType, 1200)
    .split("|")
    .map((part) => part.trim())
    .filter(Boolean);
  if (rawIncidentTypes.length > 5) {
    throw new Error("Please select at most 5 incident types per report.");
  }
  const incidentType =
    rawIncidentTypes.length > 0
      ? [...new Set(rawIncidentTypes)].join(" | ")
      : "Other / General Safety Concern";

  const incidentDate = sanitizeText(raw.incidentDate, 30);
  if (!isValidCalendarDate(incidentDate)) {
    throw new Error("Incident date must be a valid YYYY-MM-DD date.");
  }
  if (isFutureDate(incidentDate)) {
    throw new Error("Incident date cannot be in the future.");
  }

  const incidentTime = sanitizeText(raw.incidentTime, 30);
  if (!TIME_REGEX.test(incidentTime)) {
    throw new Error("Incident time must be in valid HH:MM (24-hour) format.");
  }
  if (incidentTime < "06:00" || incidentTime > "19:00") {
    throw new Error(
      "Incident time must be within CHMSU campus hours (6:00 AM – 7:00 PM).",
    );
  }

  const location = sanitizeText(raw.location, 150);
  if (location.length < 2) {
    throw new Error("Talisay Campus facility location is required.");
  }

  const reportedStudentNo = sanitizeOptional(raw.reportedStudentNo, 16);
  if (reportedStudentNo && !/^\d{8}$/.test(reportedStudentNo)) {
    throw new Error(
      "Reported Student ID must be an official 8-digit CHMSU number (e.g., 20210831).",
    );
  }

  const involvedPerson = sanitizeText(raw.involvedPerson, 255);
  if (involvedPerson.length < 3 || isLowQualitySpamText(involvedPerson)) {
    throw new Error(
      "Please provide the reported student's ID/name or a clear identifying description (at least 3 characters).",
    );
  }

  const description = sanitizeText(raw.description, 2000, true);
  if (description.length < 15 || isLowQualitySpamText(description)) {
    throw new Error(
      "Incident details must be at least 15 meaningful characters so OSAS can verify the report.",
    );
  }

  const status = raw.status;
  if (!VALID_INCIDENT_STATUS.has(status)) {
    throw new Error("Invalid incident report status.");
  }

  const category: OffenseCategory =
    forceAutoSeverity || !VALID_CATEGORIES.has(raw.category)
      ? classifyIncidentSeverity(incidentType, description, offensesCatalog)
      : raw.category;

  const submittedAt =
    sanitizeText(raw.submittedAt, 50) || new Date().toISOString().slice(0, 10);

  const validateOptDate = (val: unknown, label: string): string | undefined => {
    const cleaned = sanitizeOptional(val, 30);
    if (cleaned && !isValidCalendarDate(cleaned)) {
      throw new Error(`${label} must be a valid YYYY-MM-DD date.`);
    }
    return cleaned;
  };

  const notificationDate = validateOptDate(
    raw.notificationDate,
    "OSAS notification date",
  );
  const meetingDate = validateOptDate(raw.meetingDate, "Informal meeting date");
  const preliminaryInquiryDate = validateOptDate(
    raw.preliminaryInquiryDate,
    "Preliminary inquiry date",
  );
  const writtenNoticeDate = validateOptDate(
    raw.writtenNoticeDate,
    "Written notice date",
  );
  const hearingDate = validateOptDate(raw.hearingDate, "SGDT hearing date");

  return {
    id,
    reporterStudentId,
    reporterName,
    reporterStudentNo,
    incidentType,
    category,
    incidentDate,
    incidentTime,
    location,
    reportedStudentNo,
    involvedPerson,
    remedySought: sanitizeOptional(raw.remedySought, 500),
    proofBasis: sanitizeOptional(raw.proofBasis, 150),
    proofReference: sanitizeOptional(raw.proofReference, 200),
    witness: sanitizeOptional(raw.witness, 150),
    description,
    status,
    reviewedBy: sanitizeOptional(raw.reviewedBy, 150),
    notificationDate,
    meetingDate,
    promissoryAgreementNotes: sanitizeOptional(
      raw.promissoryAgreementNotes,
      2000,
      true,
    ),
    preliminaryInquiryDate,
    writtenNoticeDate,
    hearingDate,
    hearingFindings: sanitizeOptional(raw.hearingFindings, 2000, true),
    resolutionNotes: sanitizeOptional(raw.resolutionNotes, 2000, true),
    convertedViolationId: sanitizeOptional(raw.convertedViolationId, 64),
    submittedAt,
    updatedAt: sanitizeOptional(raw.updatedAt, 50),
  };
}

export function validateOffenseInput(raw: Offense): Offense {
  const id = sanitizeText(raw.id, 64);
  const name = sanitizeText(raw.name, 255);
  if (!id || name.length < 3 || isLowQualitySpamText(name)) {
    throw new Error("Offense name must be at least 3 meaningful characters.");
  }
  if (!VALID_CATEGORIES.has(raw.category)) {
    throw new Error(
      "Offense category must be Minor or Major per the CHMSU Student Handbook.",
    );
  }
  const nature: OffenseNature =
    raw.nature && VALID_NATURES.has(raw.nature)
      ? raw.nature
      : "Administrative";
  const handbookNo =
    typeof raw.handbookNo === "number" && Number.isFinite(raw.handbookNo)
      ? Math.max(1, Math.floor(raw.handbookNo))
      : undefined;
  const description = sanitizeText(raw.description, 1000, true);
  return {
    id,
    handbookNo,
    name,
    category: raw.category,
    nature,
    description,
    isDefault: Boolean(raw.isDefault),
    isActive: Boolean(raw.isActive),
  };
}

export function validateSanctionInput(raw: Sanction): Sanction {
  const id = sanitizeText(raw.id, 64);
  const name = sanitizeText(raw.name, 255);
  if (!id || name.length < 3 || isLowQualitySpamText(name)) {
    throw new Error("Sanction name must be at least 3 meaningful characters.");
  }
  return {
    id,
    name,
    description: sanitizeText(raw.description, 1000, true),
    duration: sanitizeOptional(raw.duration, 100),
    isActive: Boolean(raw.isActive),
  };
}

export function validateUserInput(raw: SystemUser): SystemUser {
  const id = sanitizeText(raw.id, 64);
  const name = sanitizeText(raw.name, 150);
  if (!id || name.length < 2 || isLowQualitySpamText(name)) {
    throw new Error("User full name must be at least 2 meaningful characters.");
  }
  const email = sanitizeText(raw.email, 150).toLowerCase();
  if (!EMAIL_REGEX.test(email)) {
    throw new Error("Please enter a valid email address.");
  }
  const role = sanitizeText(raw.role, 80);
  if (!role) {
    throw new Error("System role is required.");
  }
  if (!VALID_USER_STATUS.has(raw.status)) {
    throw new Error("User status must be active or inactive.");
  }
  const phone = sanitizeOptional(raw.phone, 40);
  if (phone && !PHONE_REGEX.test(phone)) {
    throw new Error("Phone number contains invalid characters or length.");
  }
  if (
    raw.password &&
    raw.password.trim().length > 0 &&
    !raw.password.startsWith("scrypt$") &&
    raw.password.trim().length < 6
  ) {
    throw new Error("Password must be at least 6 characters long.");
  }
  return {
    id,
    name,
    email,
    password: raw.password?.trim() || undefined,
    role,
    status: raw.status,
    lastLogin: sanitizeText(raw.lastLogin, 50) || "Never",
    createdAt:
      sanitizeText(raw.createdAt, 50) || new Date().toISOString().slice(0, 10),
    phone,
    department: sanitizeOptional(raw.department, 150),
  };
}

export function validateRoleInput(raw: SystemRole): SystemRole {
  const id = sanitizeText(raw.id, 64);
  const name = sanitizeText(raw.name, 80);
  if (!id || name.length < 2 || isLowQualitySpamText(name)) {
    throw new Error("Role name must be at least 2 meaningful characters.");
  }
  const permissions = Array.isArray(raw.permissions)
    ? Array.from(
        new Set(
          raw.permissions
            .map((p) => sanitizeText(p, 80))
            .filter((p) => p.length > 0),
        ),
      )
    : [];
  return {
    id,
    name,
    description: sanitizeText(raw.description, 500, true),
    permissions,
    userCount: Number.isFinite(raw.userCount) ? Math.max(0, raw.userCount) : 0,
    isActive: Boolean(raw.isActive),
  };
}

export function validateProfileUpdates(raw: {
  name: string;
  email: string;
  phone: string;
  department: string;
}) {
  const name = sanitizeText(raw.name, 150);
  if (name.length < 2 || isLowQualitySpamText(name)) {
    throw new Error("Full name must be at least 2 meaningful characters.");
  }
  const email = sanitizeText(raw.email, 150).toLowerCase();
  if (!EMAIL_REGEX.test(email)) {
    throw new Error("Please enter a valid email address.");
  }
  const phone = sanitizeText(raw.phone, 40);
  if (phone && !PHONE_REGEX.test(phone)) {
    throw new Error("Phone number contains invalid characters or length.");
  }
  const department = sanitizeText(raw.department, 150);
  return { name, email, phone, department };
}
