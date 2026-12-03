export type Role = "admin" | "discipline_officer" | "student";

export type Screen =
  | "dashboard"
  | "violation-entry"
  | "violation-records"
  | "violator-profile"
  | "students"
  | "incidents"
  | "offenses"
  | "sanctions"
  | "reports"
  | "appeals"
  | "my-violations"
  | "student-violation-detail"
  | "policies"
  | "users"
  | "roles"
  | "profile"
  | "access-denied";

export const roleLabels: Record<Role, string> = {
  admin: "System Administrator",
  discipline_officer: "OSAS Discipline Officer",
  student: "Student",
};

export interface Violation {
  id: string;
  studentId: string;
  studentName: string;
  studentNo: string;
  offense: string;
  offenseCategory: OffenseCategory;
  status: "pending" | "cleared" | "deleted";
  date: string;
  time: string;
  location: string;
  recordedBy: string;
  notes?: string;
  proofBasis?: string;
  proofReference?: string;
  sanction?: string;
  ruleSection: string;
  sanctionCompletion?: {
    date: string;
    verifier: string;
    notes?: string;
  };
}

export type ProofBasisOption =
  | "Direct Observation by Faculty / Staff"
  | "Main Gate Violation Slip / Guard Logbook"
  | "Class Attendance / Academic Record"
  | "Campus CCTV Timestamp Reference"
  | "Witness Statement / Peer Complaint";

export const proofBasisOptions: ProofBasisOption[] = [
  "Direct Observation by Faculty / Staff",
  "Main Gate Violation Slip / Guard Logbook",
  "Class Attendance / Academic Record",
  "Campus CCTV Timestamp Reference",
  "Witness Statement / Peer Complaint",
];

export const studentProofBasisOptions = [
  "Personal Observation / Direct Witness",
  "Witness Statement / Peer Complaint",
  "Campus CCTV Timestamp Reference",
  "Guard / Security Post Logbook",
  "Faculty / Staff Witness",
] as const;

export type IncidentStatus =
  | "Pending Verification"
  | "Under Review"
  | "Resolved via Promissory Agreement"
  | "Preliminary Inquiry"
  | "Written Notice Issued"
  | "Elevated to SGDT"
  | "Converted to Violation"
  | "Closed";

export const officialAppealGrounds = [
  "Due process",
  "Abuse of discretion",
  "Additional evidence",
  "Additional witness/es",
] as const;

export type OffenseNature = "Personal" | "Academic" | "Administrative";

export function getResponsibleAuthority(
  nature: OffenseNature,
  category: OffenseCategory,
): string {
  if (nature === "Personal") {
    return category === "Minor"
      ? "Discipline Officer (DO), OSAS Director"
      : "Student Grievance and Discipline Tribunal (SGDT)";
  }
  if (nature === "Academic") {
    return category === "Minor"
      ? "Classroom Teacher, Program Chairperson"
      : "College Dean, Vice President for Academic Affairs";
  }
  return category === "Minor"
    ? "Discipline Officer (DO)"
    : "SGDT, Executive Director, VP for Administration / VP for Academic Affairs";
}

export function getPrescribedHandbookPenalty(
  category: OffenseCategory,
  occurrenceNumber: number,
): { sanction: string; note: string } {
  if (category === "Minor") {
    if (occurrenceNumber <= 1) {
      return {
        sanction: "Verbal warning / written reprimand with community service",
        note: "1st Minor Offense (Handbook p. 2 Penalty Legend)",
      };
    }
    if (occurrenceNumber === 2) {
      return {
        sanction: "Suspension — Minor Offense (2 days)",
        note: "2nd Minor Offense — Note: Repeated minor offenses may escalate to a Major offense",
      };
    }
    return {
      sanction: "Suspension — Major Offense (5 days)",
      note: "3rd+ Minor Offense — Escalated to Major Offense & SGDT Review",
    };
  }
  if (occurrenceNumber <= 1) {
    return {
      sanction: "Suspension — Major Offense (5 days)",
      note: "1st Major Offense — SGDT / Responsible Authority Hearing (Fine may also apply)",
    };
  }
  if (occurrenceNumber === 2) {
    return {
      sanction: "Suspension — Major Offense (5 days)",
      note: "2nd Major Offense — Suspension (not to exceed 20% of prescribed school days)",
    };
  }
  return {
    sanction: "Dismissal / Expulsion (Subject to CHED Approval)",
    note: "3rd+ Major Offense — Extreme administrative sanction requiring CHED approval",
  };
}

export interface IncidentReport {
  id: string;
  reporterStudentId: string;
  reporterName: string;
  reporterStudentNo: string;
  incidentType?: string;
  category: OffenseCategory;
  incidentDate: string;
  incidentTime: string;
  location: string;
  reportedStudentNo?: string;
  involvedPerson: string;
  description: string;
  remedySought?: string;
  proofBasis?: string;
  proofReference?: string;
  witness?: string;
  status: IncidentStatus;
  reviewedBy?: string;
  notificationDate?: string;
  meetingDate?: string;
  promissoryAgreementNotes?: string;
  preliminaryInquiryDate?: string;
  writtenNoticeDate?: string;
  hearingDate?: string;
  hearingFindings?: string;
  resolutionNotes?: string;
  convertedViolationId?: string;
  submittedAt: string;
  updatedAt?: string;
}

export const mockIncidentReports: IncidentReport[] = [
  {
    id: "INC-2026-001",
    reporterStudentId: "1",
    reporterName: "Andrea M. Reyes",
    reporterStudentNo: "20221048",
    incidentType:
      "Violating the regulative signs (e.g., No smoking, No sitting on the stairway, proper waste disposal, Silence)",
    category: "Minor",
    incidentDate: "2026-02-18",
    incidentTime: "14:25",
    location: "Student Center / Canteen",
    involvedPerson: "Male student wearing CIT workshop polo near Table 4",
    description:
      "Observed smoking/vaping inside the covered dining area near the west exit despite posted No Smoking campus regulative signage.",
    remedySought: "Informal OSAS counseling and enforcement of campus No Smoking signage.",
    proofBasis: "Campus CCTV Timestamp Reference",
    proofReference: "Canteen Cam #2 — 14:20 to 14:30",
    witness: "Class Beadle (BSCE 3A)",
    status: "Pending Verification",
    submittedAt: "2026-02-18",
  },
];

export type AppealStatus =
  | "Submitted"
  | "Under Review"
  | "Arbitration / Settlement"
  | "Referred to Legal Office"
  | "Decided";
export type AppealDecision = "Upheld" | "Modified" | "Dismissed";

export interface Appeal {
  id: string;
  violationId: string;
  studentId: string;
  studentName: string;
  submittedAt: string;
  reason: string;
  details: string;
  attachment?: string;
  status: AppealStatus;
  filedWithin48Hours?: boolean;
  escalationNotes?: string;
  decision?: AppealDecision;
  decisionReason?: string;
  decidedAt?: string;
}

export function getCompactAppealStage(status: AppealStatus): string {
  switch (status) {
    case "Referred to Legal Office":
      return "Legal Office";
    case "Arbitration / Settlement":
      return "Settlement";
    default:
      return status;
  }
}

export function getAppealBadgeMeta(
  status: AppealStatus,
  decision?: AppealDecision,
): {
  label: string;
  pillClass: string;
  cardClass: string;
  titleClass: string;
} {
  if (status === "Decided") {
    if (decision === "Dismissed") {
      return {
        label: "Decided · Dismissed",
        pillClass: "border border-emerald-200 bg-emerald-50 text-[#0e7a3a]",
        cardClass: "border-emerald-200 bg-emerald-50/70",
        titleClass: "text-[#0e7a3a]",
      };
    }
    if (decision === "Modified") {
      return {
        label: "Decided · Modified",
        pillClass: "border border-amber-200 bg-amber-50 text-amber-800",
        cardClass: "border-amber-200 bg-amber-50/70",
        titleClass: "text-amber-900",
      };
    }
    if (decision === "Upheld") {
      return {
        label: "Decided · Upheld",
        pillClass: "border border-slate-300 bg-slate-100 text-slate-700",
        cardClass: "border-slate-200 bg-slate-50/90",
        titleClass: "text-slate-800",
      };
    }
    return {
      label: "Decided",
      pillClass: "border border-emerald-200 bg-emerald-50 text-[#0e7a3a]",
      cardClass: "border-emerald-200 bg-emerald-50/70",
      titleClass: "text-[#0e7a3a]",
    };
  }
  switch (status) {
    case "Submitted":
      return {
        label: "Submitted",
        pillClass: "border border-blue-200 bg-blue-50 text-blue-800",
        cardClass: "border-blue-200 bg-blue-50/70",
        titleClass: "text-blue-900",
      };
    case "Under Review":
      return {
        label: "Under Review",
        pillClass: "border border-amber-200 bg-amber-50 text-amber-800",
        cardClass: "border-amber-200 bg-amber-50/70",
        titleClass: "text-amber-900",
      };
    case "Arbitration / Settlement":
      return {
        label: "Settlement Talk",
        pillClass: "border border-indigo-200 bg-indigo-50 text-indigo-800",
        cardClass: "border-indigo-200 bg-indigo-50/70",
        titleClass: "text-indigo-900",
      };
    case "Referred to Legal Office":
      return {
        label: "Legal Office",
        pillClass: "border border-purple-200 bg-purple-50 text-purple-800",
        cardClass: "border-purple-200 bg-purple-50/70",
        titleClass: "text-purple-900",
      };
  }
}

export function getViolationDisplayState(
  record: Violation,
  appeal?: Appeal,
): {
  key:
    | "deleted"
    | "cleared"
    | "on_appeal"
    | "pending_sanction"
    | "awaiting_sanction";
  label: string;
  pillClass: string;
} {
  const status = getViolationStatus(record);
  if (status === "deleted") {
    return {
      key: "deleted",
      label: "Deleted",
      pillClass: "border border-slate-200 bg-slate-100 text-slate-500",
    };
  }
  if (status === "cleared") {
    return {
      key: "cleared",
      label: isDismissedOnAppeal(record) ? "Cleared · Dismissed" : "Cleared",
      pillClass: "badge-cleared",
    };
  }
  if (appeal && appeal.status !== "Decided") {
    return {
      key: "on_appeal",
      label: `On Appeal · ${getCompactAppealStage(appeal.status)}`,
      pillClass: "border border-purple-200 bg-purple-50 text-purple-800",
    };
  }
  if (record.sanction) {
    return {
      key: "pending_sanction",
      label: "Pending Sanction",
      pillClass: "badge-pending",
    };
  }
  return {
    key: "awaiting_sanction",
    label: "Awaiting Sanction",
    pillClass: "badge-minor",
  };
}

/**
 * Returns today's calendar date (YYYY-MM-DD) in Philippine Standard Time (UTC+8)
 * so early-morning filings (00:00–07:59 PH) never drift to yesterday's UTC date.
 */
export function getPhTodayIso(): string {
  return new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/**
 * Generates collision-resistant record IDs (e.g. VIO-2026-K8M2P1-4F9A)
 * avoiding the ~16.7-minute modulo wraparound of Date.now().slice(-6).
 */
export function generateUniqueRecordId(prefix: string): string {
  const year = getPhTodayIso().slice(0, 4);
  const stamp = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase().padEnd(4, "0");
  return `${prefix}-${year}-${stamp}-${rand}`;
}

/**
 * Checks whether an appeal was filed within the official CHMSU Handbook
 * 48-hour appeal window (0 to 48 hours / 2 calendar days) from the referenced decision/violation date.
 */
export function isWithinAppeal48Hours(
  referenceDate: string,
  filedDate: string = getPhTodayIso(),
): boolean {
  const ref = new Date(`${referenceDate.slice(0, 10)}T00:00:00Z`);
  const filed = new Date(`${filedDate.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(ref.getTime()) || Number.isNaN(filed.getTime())) return true;
  const diffHours = (filed.getTime() - ref.getTime()) / (1000 * 60 * 60);
  return diffHours >= 0 && diffHours <= 48;
}

/**
 * Returns true if a violation was cleared because the student's appeal was Dismissed (exonerated),
 * so it should not inflate future offense counts or repeat-violator flags.
 */
export function isDismissedOnAppeal(violation: Violation): boolean {
  return (
    (violation.sanction || "").trim().toLowerCase() === "dismissed on appeal"
  );
}

export const locationOptions = [
  "Main Gate & Security Post",
  "ETG Building",
  "College of Engineering Building & Labs",
  "Industrial Technology & Machine Shop Complex",
  "College of Education Building",
  "Research, Innovation, and Extension (RIE) Hub",
  "University Library (Talisay)",
  "University Gymnasium & Cultural Center",
  "Student Center / Canteen",
  "Administration Building & OSAS Office",
];

export function getViolationStatus(violation: Violation) {
  if (violation.status === "deleted") return "deleted" as const;
  if (
    violation.status === "cleared" ||
    Boolean(violation.sanction && violation.sanctionCompletion)
  ) {
    return "cleared" as const;
  }
  return "pending" as const;
}

export function getStudentClearance(
  studentId: string,
  records: Violation[] = [],
) {
  const active = records.filter(
    (record) => record.studentId === studentId && record.status !== "deleted",
  );
  return active.every((record) => getViolationStatus(record) === "cleared")
    ? ("cleared" as const)
    : ("pending" as const);
}

export type TalisayCollege = "COENG" | "CIT" | "COED" | "CAS" | "CBMA";

export interface Student {
  id: string;
  studentId: string; // 8-digit CHMSU student ID (e.g. 20240182)
  name: string;
  college: TalisayCollege;
  course: string;
  section: string;
  year: string;
  email: string;
  phone: string;
  address: string;
  guardianName?: string;
  guardianPhone?: string;
  clearanceStatus: "Active Hold" | "Cleared" | "pending" | "cleared";
}

export const mockStudents: Student[] = [
  {
    id: "1",
    studentId: "20221048",
    name: "Andrea M. Reyes",
    college: "COENG",
    course: "BS Civil Engineering",
    section: "BSCE 3A",
    year: "Third Year",
    email: "andrea.reyes@chmsu.edu.ph",
    phone: "+63 917 624 1058",
    address: "Talisay City, Negros Occidental",
    clearanceStatus: "pending",
  },
  {
    id: "2",
    studentId: "20210831",
    name: "Miguel Luis Santos",
    college: "CBMA",
    course: "BS Business Administration",
    section: "BSBA 4B",
    year: "Fourth Year",
    email: "miguel.santos@chmsu.edu.ph",
    phone: "+63 918 315 7742",
    address: "Bacolod City, Negros Occidental",
    clearanceStatus: "pending",
  },
  {
    id: "3",
    studentId: "20231167",
    name: "Jasmine C. Flores",
    college: "CAS",
    course: "BS Psychology",
    section: "BSP 2A",
    year: "Second Year",
    email: "jasmine.flores@chmsu.edu.ph",
    phone: "+63 905 884 2019",
    address: "Silay City, Negros Occidental",
    clearanceStatus: "cleared",
  },
  {
    id: "4",
    studentId: "20220990",
    name: "Rafael D. Mendoza",
    college: "CBMA",
    course: "BS Hospitality Management",
    section: "BSHM 3C",
    year: "Third Year",
    email: "rafael.mendoza@chmsu.edu.ph",
    phone: "+63 927 440 6813",
    address: "Talisay City, Negros Occidental",
    clearanceStatus: "pending",
  },
  {
    id: "5",
    studentId: "20241284",
    name: "Sofia Marie Villanueva",
    college: "COED",
    course: "Bachelor of Secondary Education",
    section: "BSED 1B",
    year: "First Year",
    email: "sofia.villanueva@chmsu.edu.ph",
    phone: "+63 916 728 4105",
    address: "Victorias City, Negros Occidental",
    clearanceStatus: "pending",
  },
  {
    id: "6",
    studentId: "20231173",
    name: "Nathaniel P. Cruz",
    college: "CBMA",
    course: "BS Accountancy",
    section: "BSA 2C",
    year: "Second Year",
    email: "nathaniel.cruz@chmsu.edu.ph",
    phone: "+63 917 335 8812",
    address: "Murcia, Negros Occidental",
    clearanceStatus: "pending",
  },
  {
    id: "7",
    studentId: "20221011",
    name: "Alyssa Mae Torres",
    college: "CIT",
    course: "BS Industrial Technology",
    section: "BSINDT 3B",
    year: "Third Year",
    email: "alyssa.torres@chmsu.edu.ph",
    phone: "+63 908 612 7740",
    address: "Bago City, Negros Occidental",
    clearanceStatus: "pending",
  },
  {
    id: "8",
    studentId: "20210799",
    name: "Gabriel A. Lim",
    college: "COENG",
    course: "BS Mechanical Engineering",
    section: "BSME 4A",
    year: "Fourth Year",
    email: "gabriel.lim@chmsu.edu.ph",
    phone: "+63 927 104 3389",
    address: "Talisay City, Negros Occidental",
    clearanceStatus: "pending",
  },
  {
    id: "9",
    studentId: "20230426",
    name: "John Cholo Tijing Pineda",
    college: "CIT",
    course: "BS Information Systems",
    section: "BSIS 3A",
    year: "Third Year",
    email: "johncholo.pineda@chmsu.edu.ph",
    phone: "+63 917 842 3019",
    address: "Talisay City, Negros Occidental",
    clearanceStatus: "cleared",
  },
  {
    id: "10",
    studentId: "20240519",
    name: "Camille Anne V. Gonzaga",
    college: "COED",
    course: "Bachelor of Elementary Education",
    section: "BEED 1A",
    year: "First Year",
    email: "camille.gonzaga@chmsu.edu.ph",
    phone: "+63 915 490 2218",
    address: "Silay City, Negros Occidental",
    clearanceStatus: "cleared",
  },
  {
    id: "11",
    studentId: "20220384",
    name: "Christian Jude R. Montelibano",
    college: "COENG",
    course: "BS Electrical Engineering",
    section: "BSEE 3B",
    year: "Third Year",
    email: "christian.montelibano@chmsu.edu.ph",
    phone: "+63 919 603 8841",
    address: "Bacolod City, Negros Occidental",
    clearanceStatus: "pending",
  },
  {
    id: "12",
    studentId: "20230892",
    name: "Patricia Mae L. Lacson",
    college: "CAS",
    course: "BA English Language Studies",
    section: "BAELS 2B",
    year: "Second Year",
    email: "patricia.lacson@chmsu.edu.ph",
    phone: "+63 928 771 5409",
    address: "Talisay City, Negros Occidental",
    clearanceStatus: "cleared",
  },
];

export type OffenseCategory = "Minor" | "Major";

export interface Offense {
  id: string;
  handbookNo?: number;
  name: string;
  category: OffenseCategory;
  nature?: OffenseNature;
  description: string;
  isDefault: boolean;
  isActive: boolean;
}

export const mockOffenses: Offense[] = [
  // A. MINOR OFFENSES (Items 1–18, Official CHMSU Handbook p. 3)
  {
    id: "OFF-001",
    handbookNo: 1,
    name: "Leaving/entering the room without permission from the instructor while the class is going on",
    category: "Minor",
    nature: "Academic",
    description: "Handbook Minor Offense #1 — Unauthorized entry or exit during active classroom instruction.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-002",
    handbookNo: 2,
    name: "Loitering, intentionally disturbing classes by shouting, chanting, talking aloud, or singing in corridors",
    category: "Minor",
    nature: "Academic",
    description: "Handbook Minor Offense #2 — Creating corridor noise or loitering that disrupts ongoing classes.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-003",
    handbookNo: 3,
    name: "Text, messaging, and gaming on cell phones during class hours",
    category: "Minor",
    nature: "Academic",
    description: "Handbook Minor Offense #3 — Unauthorized mobile phone texting, messaging, or gaming during class.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-004",
    handbookNo: 4,
    name: "Sitting on the steps/stairways",
    category: "Minor",
    nature: "Administrative",
    description: "Handbook Minor Offense #4 — Sitting on building steps or stairways obstructing foot traffic.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-005",
    handbookNo: 5,
    name: "Gambling within the school premises",
    category: "Minor",
    nature: "Administrative",
    description: "Handbook Minor Offense #5 — Engaging in any form of gambling within university grounds.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-006",
    handbookNo: 6,
    name: "Unauthorized selling of tickets or initiating/participating in fundraising campaigns without prior approval",
    category: "Minor",
    nature: "Administrative",
    description: "Handbook Minor Offense #6 — Ticket selling or fundraising without prior authorization from designated school authorities.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-007",
    handbookNo: 7,
    name: "Posting printed materials in the school without the approval of the school officials",
    category: "Minor",
    nature: "Administrative",
    description: "Handbook Minor Offense #7 — Posting flyers, posters, or notices on campus without official clearance.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-008",
    handbookNo: 8,
    name: "Unauthorized or illegitimate use of classrooms, halls, and laboratories outside of class sessions",
    category: "Minor",
    nature: "Administrative",
    description: "Handbook Minor Offense #8 — Using classrooms, halls, or labs outside scheduled curricular or instructional sessions without permission.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-009",
    handbookNo: 9,
    name: "Oral announcements, campaigns, and propaganda in classrooms/halls/labs without OSA Director approval",
    category: "Minor",
    nature: "Administrative",
    description: "Handbook Minor Offense #9 — Conducting announcements, campaigns, or propaganda outside class sessions without OSA Director permission.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-010",
    handbookNo: 10,
    name: "Violating the regulative signs (e.g., No smoking, No sitting on the stairway, proper waste disposal, Silence)",
    category: "Minor",
    nature: "Administrative",
    description: "Handbook Minor Offense #10 — Disregarding posted campus signs including No smoking, waste disposal, energy conservation, No loitering, and Silence.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-011",
    handbookNo: 11,
    name: "Public display of intimacy",
    category: "Minor",
    nature: "Personal",
    description: "Handbook Minor Offense #11 — Inappropriate public display of physical intimacy on university premises.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-012",
    handbookNo: 12,
    name: "Sitting on the tables and armchairs of classrooms, halls, and laboratories",
    category: "Minor",
    nature: "Administrative",
    description: "Handbook Minor Offense #12 — Improperly sitting on classroom, hall, or laboratory tables and armchairs.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-013",
    handbookNo: 13,
    name: "Violation of dress code regulation during washday",
    category: "Minor",
    nature: "Administrative",
    description: "Handbook Minor Offense #13 — Non-compliance with prescribed CHMSU dress code regulations during washday or uniform days.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-014",
    handbookNo: 14,
    name: "Failure to claim confiscated ID within one day",
    category: "Minor",
    nature: "Administrative",
    description: "Handbook Minor Offense #14 — Failing to claim a confiscated university ID card from OSAS within one (1) day.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-015",
    handbookNo: 15,
    name: "Wearing earrings of male and multiple earrings of female",
    category: "Minor",
    nature: "Administrative",
    description: "Handbook Minor Offense #15 — Non-compliance with university grooming rules regarding earrings.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-016",
    handbookNo: 16,
    name: "Loud colored hair",
    category: "Minor",
    nature: "Administrative",
    description: "Handbook Minor Offense #16 — Sporting bright or non-standard hair colors prohibited by university grooming guidelines.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-017",
    handbookNo: 17,
    name: "Deliberate blocking of stairways and doors",
    category: "Minor",
    nature: "Administrative",
    description: "Handbook Minor Offense #17 — Intentionally obstructing stairways, hallways, or exits.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-018",
    handbookNo: 18,
    name: "Refusal to undergo drug testing",
    category: "Minor",
    nature: "Administrative",
    description: "Handbook Minor Offense #18 — Refusing mandatory institutional drug testing when required.",
    isDefault: true,
    isActive: true,
  },

  // B. MAJOR / SERIOUS OFFENSES (Items 19–49, Official CHMSU Handbook pp. 4–5)
  {
    id: "OFF-019",
    handbookNo: 19,
    name: "Violence and physical assault/injury caused by fighting inside/outside the school campus",
    category: "Major",
    nature: "Personal",
    description: "Handbook Major Offense #19 — Engaging in physical violence, assault, or fighting inside or outside campus.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-020",
    handbookNo: 20,
    name: "Cheating during examinations, test, or quiz",
    category: "Major",
    nature: "Academic",
    description: "Handbook Major Offense #20 — Any form of academic dishonesty or cheating during exams, tests, or quizzes.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-021",
    handbookNo: 21,
    name: "Disrespecting or molesting faculty members by ridiculing, mocking, or instigating a quarrel",
    category: "Major",
    nature: "Personal",
    description: "Handbook Major Offense #21 — Ridiculing, mocking, harassing, or instigating quarrels with faculty members.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-022",
    handbookNo: 22,
    name: "Preventing or threatening students, faculty, or school authorities from entering campus or discharging duties",
    category: "Major",
    nature: "Personal",
    description: "Handbook Major Offense #22 — Intimidating or blocking campus entry, class attendance, or official duties.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-023",
    handbookNo: 23,
    name: "Bribery in any form (giving gifts to teachers or school officials to obtain favors)",
    category: "Major",
    nature: "Academic",
    description: "Handbook Major Offense #23 — Offering gifts, money, or favors to teachers, officials, or personnel to influence decisions.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-024",
    handbookNo: 24,
    name: "Possession and distribution of banned articles detrimental to the school community",
    category: "Major",
    nature: "Administrative",
    description: "Handbook Major Offense #24 — Possessing or distributing prohibited articles damaging to the social, moral, spiritual, or political life of the community.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-025",
    handbookNo: 25,
    name: "Scandalous or immoral conduct inside and outside the school premises (acts of lasciviousness)",
    category: "Major",
    nature: "Personal",
    description: "Handbook Major Offense #25 — Engaging in scandalous, immoral, or lascivious acts on or off campus.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-026",
    handbookNo: 26,
    name: "Sexual harassment in any form (R.A. 7877)",
    category: "Major",
    nature: "Personal",
    description: "Handbook Major Offense #26 — Sexual harassment as defined under Republic Act No. 7877 (Anti-Sexual Harassment Act).",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-027",
    handbookNo: 27,
    name: "Slander/Libel (defamatory, slanderous, and libelous statements against students, faculty, or staff)",
    category: "Major",
    nature: "Personal",
    description: "Handbook Major Offense #27 — Uttering or publishing defamatory statements against any member of the university community.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-028",
    handbookNo: 28,
    name: "Gossiping or rumor-mongering with malicious intention of destroying another person's reputation",
    category: "Major",
    nature: "Personal",
    description: "Handbook Major Offense #28 — Maliciously spreading rumors intended to damage another person's dignity or reputation.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-029",
    handbookNo: 29,
    name: "Stealing monetary or material goods, personal belongings, or school property",
    category: "Major",
    nature: "Personal",
    description: "Handbook Major Offense #29 — Theft of money, belongings, or school property from the university or affiliated individuals.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-030",
    handbookNo: 30,
    name: "Gross and deliberate discourtesy to any school official, faculty member, or person in authority",
    category: "Major",
    nature: "Personal",
    description: "Handbook Major Offense #30 — Blatant disrespect or defiance toward university officials, faculty, or security/staff.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-031",
    handbookNo: 31,
    name: "Rape and attempted rape",
    category: "Major",
    nature: "Personal",
    description: "Handbook Major Offense #31 — Commission or attempted commission of sexual assault/rape.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-032",
    handbookNo: 32,
    name: "Swindling, fraud, and issuance of a bouncing check to any member of the school community",
    category: "Major",
    nature: "Personal",
    description: "Handbook Major Offense #32 — Financial fraud, swindling, or issuing unfunded checks to students, staff, or the university.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-033",
    handbookNo: 33,
    name: "Hazing or inflicting physical or mental harm and illicit initiation for admission to organizations",
    category: "Major",
    nature: "Personal",
    description: "Handbook Major Offense #33 — Participating in or conspiring in hazing or any initiation act that injures, degrades, or humiliates.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-034",
    handbookNo: 34,
    name: "Forcible and/or unauthorized entry into the school premises",
    category: "Major",
    nature: "Administrative",
    description: "Handbook Major Offense #34 — Trespassing or forcing entry into campus buildings, gates, or restricted areas.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-035",
    handbookNo: 35,
    name: "Bringing of liquors and/or entering the school in a drunken state",
    category: "Major",
    nature: "Administrative",
    description: "Handbook Major Offense #35 — Bringing alcoholic beverages onto campus or entering university premises while intoxicated.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-036",
    handbookNo: 36,
    name: "Processing, selling, using, or taking prohibited drugs, intoxicating liquor, or chemicals within the campus",
    category: "Major",
    nature: "Administrative",
    description: "Handbook Major Offense #36 — Possession, sale, processing, or use of illegal drugs, liquor, or prohibited chemicals on campus.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-037",
    handbookNo: 37,
    name: "Joining, instigating, or leading rallies, demonstrations, and unapproved group actions creating disorder",
    category: "Major",
    nature: "Administrative",
    description: "Handbook Major Offense #37 — Organizing or joining unapproved campus rallies or group actions that cause disorder.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-038",
    handbookNo: 38,
    name: "Posting, distributing, or circulating leaflets/materials instigating subversion or campus chaos",
    category: "Major",
    nature: "Administrative",
    description: "Handbook Major Offense #38 — Circulating printed materials that instigate subversion or cause chaos in the school.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-039",
    handbookNo: 39,
    name: "Carrying deadly and dangerous weapons, including explosives and incendiary materials within premises",
    category: "Major",
    nature: "Administrative",
    description: "Handbook Major Offense #39 — Bringing knives, firearms, explosives, or any deadly weapon onto university grounds.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-040",
    handbookNo: 40,
    name: "Forcibly asking money from anybody or extortion",
    category: "Major",
    nature: "Personal",
    description: "Handbook Major Offense #40 — Extorting or coercing money or valuables from any individual.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-041",
    handbookNo: 41,
    name: "Forging, falsifying, or tampering school records, documents, or credentials",
    category: "Major",
    nature: "Academic",
    description: "Handbook Major Offense #41 — Falsifying or tampering with official records, IDs, grades, or furnishing false official information.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-042",
    handbookNo: 42,
    name: "Forging signatures of authorities",
    category: "Major",
    nature: "Academic",
    description: "Handbook Major Offense #42 — Forging the signature of any faculty member, officer, dean, or school official.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-043",
    handbookNo: 43,
    name: "Misbehavior or misconduct endangering health, safety, or welfare of individuals on school premises",
    category: "Major",
    nature: "Personal",
    description: "Handbook Major Offense #43 — Any misconduct that endangers campus health/safety (including reckless property damage) or student welfare.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-044",
    handbookNo: 44,
    name: "Bullying (Cyberbullying or excessive teasing/taunting that degrades or humiliates another person)",
    category: "Major",
    nature: "Personal",
    description: "Handbook Major Offense #44 — (i) Cyberbullying via ICT to threaten, intimidate, or humiliate; (ii) Excessive teasing or taunting.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-045",
    handbookNo: 45,
    name: "Malversation of funds of a class, group, organization, or the student government",
    category: "Major",
    nature: "Administrative",
    description: "Handbook Major Offense #45 — Misappropriation or misuse of class, organization, or student government funds.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-046",
    handbookNo: 46,
    name: "Violating the right to confidentiality and/or security of another person's records or credentials",
    category: "Major",
    nature: "Administrative",
    description: "Handbook Major Offense #46 — Unauthorized access, disclosure, or breach of confidentiality of records or credentials.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-047",
    handbookNo: 47,
    name: "Viewing and reading objects, pictures, and literature that are pornographic",
    category: "Major",
    nature: "Personal",
    description: "Handbook Major Offense #47 — Viewing, possessing, or reading pornographic materials on campus.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-048",
    handbookNo: 48,
    name: "Entering into an unauthorized contract or financial transaction representing or using the name of the school",
    category: "Major",
    nature: "Administrative",
    description: "Handbook Major Offense #48 — Signing contracts or transactions with outside parties using CHMSU's name without authorization.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "OFF-049",
    handbookNo: 49,
    name: "Tampering of fire extinguisher, fire alarm, and other emergency devices",
    category: "Major",
    nature: "Administrative",
    description: "Handbook Major Offense #49 — Misusing, damaging, or tampering with fire extinguishers, fire alarms, or safety equipment.",
    isDefault: true,
    isActive: true,
  },
];

interface AdditionalViolationSeed {
  id: string;
  studentId: string;
  offense: string;
  offenseCategory: OffenseCategory;
  date: string;
  time: string;
  location: string;
  recordedBy: string;
  notes: string;
  sanction?: string;
  completed?: boolean;
}

const additionalViolationSeeds: AdditionalViolationSeed[] = [
  {
    id: "VIO-2025-0180",
    studentId: "11",
    offense: "Non-compliance with workshop/lab PPE",
    offenseCategory: "Minor",
    date: "2025-11-14",
    time: "09:20",
    location: "College of Engineering Building & Labs",
    recordedBy: "Mr. Roberto Navarro (Machine Shop / Lab Custodian)",
    notes: "Entered Electrical Machines Laboratory without insulated safety footwear and prescribed lab coat. | Witness(es): Engr. D. Villanueva",
    sanction: "Written warning",
  },
  {
    id: "VIO-2025-0179",
    studentId: "7",
    offense: "Smoking or vaping inside campus premises",
    offenseCategory: "Major",
    date: "2025-11-06",
    time: "16:15",
    location: "Student Center / Canteen",
    recordedBy: "Mr. Jose Garcia (OSAS Student Discipline Officer)",
    notes: "Caught using an electronic vape device behind the Student Pavilion annex. | Confiscated Evidence: 1x black pod vape unit | Witness(es): SG M. Dela Cruz",
    sanction: "Community service",
  },
  {
    id: "VIO-2025-0178",
    studentId: "12",
    offense: "Failure to wear university ID",
    offenseCategory: "Minor",
    date: "2025-10-24",
    time: "07:45",
    location: "Main Gate & Security Post",
    recordedBy: "Mr. Roberto Navarro (Campus Security Officer)",
    notes: "Entered Main Gate pedestrian lane without wearing validated 1st Semester ID lanyard; student presented digital COR.",
    sanction: "Written warning",
    completed: true,
  },
  {
    id: "VIO-2025-0177",
    studentId: "6",
    offense: "Academic dishonesty",
    offenseCategory: "Major",
    date: "2025-10-15",
    time: "13:40",
    location: "ETG Building",
    recordedBy: "Mr. Jose Garcia (Faculty Referral)",
    notes: "Found accessing unauthorized accounting formula sheets during midterm departmental exam in ETG Room 302. | Confiscated Evidence: 2x handwritten index cards",
    sanction: "Mandatory guidance counseling",
  },
  {
    id: "VIO-2025-0176",
    studentId: "10",
    offense: "Improper uniform",
    offenseCategory: "Minor",
    date: "2025-09-29",
    time: "08:10",
    location: "College of Education Building",
    recordedBy: "Mr. Roberto Navarro (Campus Security Officer)",
    notes: "Reported wearing non-prescribed footwear during regular Wednesday uniform day at COED Lecture Hall.",
    sanction: "Written warning",
    completed: true,
  },
  {
    id: "VIO-2025-0175",
    studentId: "11",
    offense: "Disruptive behavior",
    offenseCategory: "Major",
    date: "2025-09-12",
    time: "14:50",
    location: "Research, Innovation, and Extension (RIE) Hub",
    recordedBy: "Mr. Jose Garcia (OSAS Student Discipline Officer)",
    notes: "Loud altercation and unauthorized use of RIE Hub conference room equipment during an ongoing research colloquium.",
    sanction: "Community service",
    completed: true,
  },
  {
    id: "VIO-2025-0174",
    studentId: "9",
    offense: "Failure to wear university ID",
    offenseCategory: "Minor",
    date: "2025-08-26",
    time: "08:05",
    location: "Main Gate & Security Post",
    recordedBy: "Mr. Roberto Navarro (Campus Security Officer)",
    notes: "Left physical ID card at home during morning gate inspection; student promptly complied with written undertaking at OSAS.",
    sanction: "Written warning",
    completed: true,
  },
  {
    id: "VIO-2025-0173",
    studentId: "4",
    offense: "Smoking or vaping inside campus premises",
    offenseCategory: "Major",
    date: "2025-08-14",
    time: "17:05",
    location: "University Gymnasium & Cultural Center",
    recordedBy: "Mr. Jose Garcia (OSAS Student Discipline Officer)",
    notes: "Reported vaping near the Gymnasium bleachers after FOSTER Week orientation rehearsal. | Confiscated Evidence: Disposable vape pen",
    sanction: "Community service",
    completed: true,
  },
  {
    id: "VIO-2025-0172",
    studentId: "2",
    offense: "Excessive tardiness",
    offenseCategory: "Minor",
    date: "2025-07-18",
    time: "08:35",
    location: "Administration Building & OSAS Office",
    recordedBy: "Mr. Roberto Navarro (OSAS Staff)",
    notes: "Arrived 35 minutes late for scheduled mandatory midyear OSAS leadership and conduct briefing.",
    sanction: "Written warning",
    completed: true,
  },
  {
    id: "VIO-2025-0171",
    studentId: "7",
    offense: "Non-compliance with workshop/lab PPE",
    offenseCategory: "Minor",
    date: "2025-06-20",
    time: "10:15",
    location: "Industrial Technology & Machine Shop Complex",
    recordedBy: "Mr. Roberto Navarro (Machine Shop / Lab Custodian)",
    notes: "Operating lathe station without safety goggles during midyear shop practicum. | Witness(es): Prof. A. Gamboa",
    sanction: "Written warning",
    completed: true,
  },
  {
    id: "VIO-2025-0170",
    studentId: "12",
    offense: "Excessive tardiness",
    offenseCategory: "Minor",
    date: "2025-12-03",
    time: "08:25",
    location: "College of Education Building",
    recordedBy: "Mr. Roberto Navarro (Faculty Referral)",
    notes: "Fourth consecutive late arrival recorded in morning general education lecture.",
    sanction: "Written warning",
    completed: true,
  },
  {
    id: "VIO-2025-0169",
    studentId: "5",
    offense: "Damage to university property",
    offenseCategory: "Major",
    date: "2025-03-30",
    time: "15:40",
    location: "Industrial Technology & Machine Shop Complex",
    recordedBy: "Jose Garcia",
    notes: "Reckless handling of workshop tool cabinet resulting in shattered glass panel and bent lock mechanism.",
    sanction: "Community service",
    completed: true,
  },
  {
    id: "VIO-2025-0168",
    studentId: "8",
    offense: "Unauthorized absence",
    offenseCategory: "Minor",
    date: "2025-02-28",
    time: "13:10",
    location: "University Gymnasium & Cultural Center",
    recordedBy: "Roberto Navarro",
    notes: "Unexcused absence from mandatory college-wide engineering safety assembly at the University Gymnasium.",
    sanction: "Mandatory guidance counseling",
    completed: true,
  },
  {
    id: "VIO-2025-0167",
    studentId: "7",
    offense: "Academic dishonesty",
    offenseCategory: "Major",
    date: "2025-04-28",
    time: "10:30",
    location: "ETG Building",
    recordedBy: "Jose Garcia",
    notes: "Submitted identical CAD project files copied from another section's workstation repository.",
    sanction: "Suspension",
    completed: true,
  },
  {
    id: "VIO-2025-0166",
    studentId: "6",
    offense: "Disruptive behavior",
    offenseCategory: "Major",
    date: "2025-03-12",
    time: "09:25",
    location: "Research, Innovation, and Extension (RIE) Hub",
    recordedBy: "Roberto Navarro",
    notes: "Disrupted seminar session at the RIE Hub Innovation Hall by playing loud audio and refusing to vacate reserved seating.",
    sanction: "Written warning",
  },
  {
    id: "VIO-2025-0165",
    studentId: "5",
    offense: "Improper uniform",
    offenseCategory: "Minor",
    date: "2025-01-12",
    time: "11:05",
    location: "College of Education Building",
    recordedBy: "Roberto Navarro",
    notes: "Entered COED Demonstration Room wearing civilian graphic shirt on a prescribed uniform day.",
    sanction: "Written warning",
    completed: true,
  },
  {
    id: "VIO-2025-0164",
    studentId: "8",
    offense: "Physical assault or serious threat",
    offenseCategory: "Major",
    date: "2025-05-02",
    time: "14:20",
    location: "ETG Building",
    recordedBy: "Jose Garcia",
    notes: "Pushed and verbally threatened a fellow engineering student outside ETG 2nd Floor corridor. | Witness(es): 2 class officers",
    sanction: "Suspension",
  },
  {
    id: "VIO-2025-0163",
    studentId: "7",
    offense: "Disruptive behavior",
    offenseCategory: "Major",
    date: "2025-04-11",
    time: "13:50",
    location: "Administration Building & OSAS Office",
    recordedBy: "Jose Garcia",
    notes: "Raised voice and showed disrespect toward front-desk personnel during clearance inquiry at the Administration Building.",
    sanction: "Community service",
    completed: true,
  },
  {
    id: "VIO-2025-0162",
    studentId: "6",
    offense: "Unauthorized absence",
    offenseCategory: "Minor",
    date: "2025-03-25",
    time: "08:45",
    location: "ETG Building",
    recordedBy: "Roberto Navarro",
    notes: "Exceeded allowable unexcused absences in Financial Accounting II; referred by CBMA faculty for guidance intervention.",
    sanction: "Mandatory guidance counseling",
    completed: true,
  },
  {
    id: "VIO-2025-0161",
    studentId: "5",
    offense: "Academic dishonesty",
    offenseCategory: "Major",
    date: "2025-02-20",
    time: "10:10",
    location: "College of Education Building",
    recordedBy: "Jose Garcia",
    notes: "Plagiarized major portions of a submitted curriculum development paper without attribution.",
    sanction: "Suspension",
  },
  {
    id: "VIO-2025-0160",
    studentId: "8",
    offense: "Excessive tardiness",
    offenseCategory: "Minor",
    date: "2025-01-29",
    time: "08:20",
    location: "College of Engineering Building & Labs",
    recordedBy: "Roberto Navarro",
    notes: "Repeatedly arrived 25+ minutes late for 8:00 AM Thermodynamics laboratory class.",
    sanction: "Written warning",
    completed: true,
  },
  {
    id: "VIO-2025-0159",
    studentId: "7",
    offense: "Possession of prohibited substances",
    offenseCategory: "Major",
    date: "2025-04-19",
    time: "16:05",
    location: "Main Gate & Security Post",
    recordedBy: "Jose Garcia",
    notes: "Routine bag inspection at Talisay Main Gate uncovered prohibited alcoholic beverage container inside backpack. | Confiscated Evidence: 1x sealed flask",
    sanction: "Suspension",
  },
  {
    id: "VIO-2025-0158",
    studentId: "6",
    offense: "Disruptive behavior",
    offenseCategory: "Major",
    date: "2025-04-04",
    time: "12:40",
    location: "Student Center / Canteen",
    recordedBy: "Jose Garcia",
    notes: "Engaged in loud table-banging and disorderly conduct during peak lunch hour at the University Canteen.",
  },
  {
    id: "VIO-2025-0157",
    studentId: "5",
    offense: "Disruptive behavior",
    offenseCategory: "Major",
    date: "2025-03-08",
    time: "15:15",
    location: "Main Gate & Security Post",
    recordedBy: "Jose Garcia",
    notes: "Refused to present bag for mandatory security inspection and argued with guard on duty at Main Gate.",
    sanction: "Community service",
    completed: true,
  },
  {
    id: "VIO-2025-0156",
    studentId: "8",
    offense: "Improper uniform",
    offenseCategory: "Minor",
    date: "2025-02-07",
    time: "07:55",
    location: "Main Gate & Security Post",
    recordedBy: "Roberto Navarro",
    notes: "Entered campus wearing ripped denim jeans instead of prescribed CHMSU college uniform trousers.",
    sanction: "Written warning",
    completed: true,
  },
  {
    id: "VIO-2025-0155",
    studentId: "7",
    offense: "Failure to wear university ID",
    offenseCategory: "Minor",
    date: "2025-01-17",
    time: "07:35",
    location: "Main Gate & Security Post",
    recordedBy: "Roberto Navarro",
    notes: "Failed to display official 8-digit university ID card upon entry at the Talisay Main Gate turnstile.",
    sanction: "Dismissed on appeal",
    completed: true,
  },
  {
    id: "VIO-2025-0154",
    studentId: "6",
    offense: "Excessive tardiness",
    offenseCategory: "Minor",
    date: "2025-03-14",
    time: "08:25",
    location: "University Library (Talisay)",
    recordedBy: "Roberto Navarro",
    notes: "Arrived late for scheduled library research orientation session required for CBMA sophomores.",
    sanction: "Written warning",
    completed: true,
  },
  {
    id: "VIO-2025-0153",
    studentId: "5",
    offense: "Physical assault or serious threat",
    offenseCategory: "Major",
    date: "2025-03-02",
    time: "17:10",
    location: "University Gymnasium & Cultural Center",
    recordedBy: "Jose Garcia",
    notes: "Involved in a physical altercation during intramural basketball qualifiers at the University Gymnasium.",
    sanction: "Suspension",
  },
  {
    id: "VIO-2025-0152",
    studentId: "8",
    offense: "Academic dishonesty",
    offenseCategory: "Major",
    date: "2025-02-15",
    time: "11:30",
    location: "University Library (Talisay)",
    recordedBy: "Jose Garcia",
    notes: "Caught using unauthorized mobile messaging to share quiz answers inside the Library Digital Commons.",
    sanction: "Suspension",
  },
  {
    id: "VIO-2025-0151",
    studentId: "7",
    offense: "Improper uniform",
    offenseCategory: "Minor",
    date: "2025-02-03",
    time: "08:05",
    location: "Student Center / Canteen",
    recordedBy: "Roberto Navarro",
    notes: "Wearing unapproved open-toe sandals and non-prescribed shirt inside the Student Pavilion.",
    sanction: "Written warning",
    completed: true,
  },
  {
    id: "VIO-2025-0150",
    studentId: "6",
    offense: "Disruptive behavior",
    offenseCategory: "Major",
    date: "2025-01-22",
    time: "14:05",
    location: "College of Engineering Building & Labs",
    recordedBy: "Jose Garcia",
    notes: "Entered an ongoing engineering lecture room uninvited and caused a disturbance.",
    sanction: "Community service",
  },
  {
    id: "VIO-2025-0149",
    studentId: "5",
    offense: "Failure to wear university ID",
    offenseCategory: "Minor",
    date: "2025-01-10",
    time: "07:50",
    location: "Main Gate & Security Post",
    recordedBy: "Roberto Navarro",
    notes: "Presented unvalidated prior-semester ID card at Main Gate security checkpoint.",
    sanction: "Written warning",
    completed: true,
  },
];

export const mockViolations: Violation[] = [
  {
    id: "VIO-2025-0148",
    studentId: "1",
    studentName: "Andrea M. Reyes",
    studentNo: "20221048",
    offense: "Improper uniform",
    offenseCategory: "Minor",
    status: "pending",
    date: "2025-05-23",
    time: "09:15",
    location: "Main Gate & Security Post",
    recordedBy: "Jose Garcia",
    notes: "Student reported without the prescribed CHMSU college uniform.",
    ruleSection: "Article II — Dress Code Policy",
  },
  {
    id: "VIO-2025-0121",
    studentId: "1",
    studentName: "Andrea M. Reyes",
    studentNo: "20221048",
    offense: "Excessive tardiness",
    offenseCategory: "Minor",
    status: "cleared",
    date: "2025-03-18",
    time: "08:10",
    location: "ETG Building",
    recordedBy: "Roberto Navarro",
    sanction: "Written warning",
    ruleSection: "Article III — Attendance and Tardiness",
    sanctionCompletion: {
      date: "2025-03-21",
      verifier: "Mr. Jose Garcia",
      notes: "Written acknowledgment received and filed with OSAS.",
    },
  },
  {
    id: "VIO-2024-0089",
    studentId: "1",
    studentName: "Andrea M. Reyes",
    studentNo: "20221048",
    offense: "Failure to wear university ID",
    offenseCategory: "Minor",
    status: "deleted",
    date: "2024-11-08",
    time: "07:40",
    location: "Main Gate & Security Post",
    recordedBy: "Jose Garcia",
    ruleSection: "Article I — Student Rights and Responsibilities",
  },
  {
    id: "VIO-2025-0147",
    studentId: "2",
    studentName: "Miguel Luis Santos",
    studentNo: "20210831",
    offense: "Academic dishonesty",
    offenseCategory: "Major",
    status: "pending",
    date: "2025-05-22",
    time: "13:30",
    location: "ETG Building",
    recordedBy: "Jose Garcia",
    sanction: "Suspension",
    ruleSection: "Article IV — Academic Integrity",
  },
  {
    id: "VIO-2025-0146",
    studentId: "3",
    studentName: "Jasmine C. Flores",
    studentNo: "20231167",
    offense: "Excessive absences",
    offenseCategory: "Minor",
    status: "cleared",
    date: "2025-05-21",
    time: "10:00",
    location: "ETG Building",
    recordedBy: "Roberto Navarro",
    sanction: "Mandatory guidance counseling",
    ruleSection: "Article III — Attendance and Tardiness",
    sanctionCompletion: {
      date: "2025-05-27",
      verifier: "Mr. Roberto Navarro",
    },
  },
  {
    id: "VIO-2025-0145",
    studentId: "4",
    studentName: "Rafael D. Mendoza",
    studentNo: "20220990",
    offense: "Disruptive behavior",
    offenseCategory: "Major",
    status: "cleared",
    date: "2025-05-20",
    time: "14:45",
    location: "University Gymnasium & Cultural Center",
    recordedBy: "Jose Garcia",
    sanction: "Community service",
    ruleSection: "Article V — Misconduct and Sanctions",
    sanctionCompletion: {
      date: "2025-05-30",
      verifier: "Mr. Jose Garcia",
      notes: "Ten service hours verified by OSAS.",
    },
  },
  {
    id: "VIO-2025-0144",
    studentId: "2",
    studentName: "Miguel Luis Santos",
    studentNo: "20210831",
    offense: "Unauthorized off-campus activity",
    offenseCategory: "Major",
    status: "pending",
    date: "2025-05-16",
    time: "16:20",
    location: "University Gymnasium & Cultural Center",
    recordedBy: "Jose Garcia",
    ruleSection: "Article V — Misconduct and Sanctions",
  },
  {
    id: "VIO-2025-0143",
    studentId: "3",
    studentName: "Jasmine C. Flores",
    studentNo: "20231167",
    offense: "Inappropriate online conduct",
    offenseCategory: "Minor",
    status: "cleared",
    date: "2025-05-13",
    time: "11:15",
    location: "ETG Building",
    recordedBy: "Roberto Navarro",
    sanction: "Written warning",
    ruleSection: "Article VI — Social Media and Online Conduct",
    sanctionCompletion: {
      date: "2025-05-15",
      verifier: "Mr. Roberto Navarro",
    },
  },
  {
    id: "VIO-2025-0142",
    studentId: "4",
    studentName: "Rafael D. Mendoza",
    studentNo: "20220990",
    offense: "Damage to university property",
    offenseCategory: "Major",
    status: "pending",
    date: "2025-05-09",
    time: "15:05",
    location: "Industrial Technology & Machine Shop Complex",
    recordedBy: "Jose Garcia",
    sanction: "Community service",
    ruleSection: "Article V — Misconduct and Sanctions",
  },
  {
    id: "VIO-2025-0141",
    studentId: "1",
    studentName: "Andrea M. Reyes",
    studentNo: "20221048",
    offense: "Unauthorized absence",
    offenseCategory: "Minor",
    status: "cleared",
    date: "2025-05-05",
    time: "09:50",
    location: "University Gymnasium & Cultural Center",
    recordedBy: "Roberto Navarro",
    sanction: "Mandatory guidance counseling",
    ruleSection: "Article III — Attendance and Tardiness",
    sanctionCompletion: {
      date: "2025-05-08",
      verifier: "Mr. Roberto Navarro",
    },
  },
  ...additionalViolationSeeds.map((seed) => {
    const student = mockStudents.find((item) => item.id === seed.studentId)!;
    const ruleSection =
      seed.offense === "Academic dishonesty"
        ? "Article IV — Academic Integrity"
        : seed.offense.includes("online")
          ? "Article VI — Social Media and Online Conduct"
          : seed.offenseCategory === "Minor"
            ? "Article III — Attendance and Tardiness"
            : "Article V — Misconduct and Sanctions";
    return {
      id: seed.id,
      studentId: seed.studentId,
      studentName: student.name,
      studentNo: student.studentId,
      offense: seed.offense,
      offenseCategory: seed.offenseCategory,
      status: (seed.completed ? "cleared" : "pending") as "cleared" | "pending",
      date: seed.date,
      time: seed.time,
      location: seed.location,
      recordedBy: seed.recordedBy,
      notes: seed.notes,
      sanction: seed.sanction,
      ruleSection: `CHMSU Student Handbook (2020 Rev. Ed.), Page 68+ — ${ruleSection}`,
      sanctionCompletion: seed.completed
        ? {
            date: new Date(
              new Date(`${seed.date}T00:00:00`).getTime() + 3 * 86_400_000,
            )
              .toISOString()
              .slice(0, 10),
            verifier:
              seed.recordedBy === "Jose Garcia"
                ? "Mr. Jose Garcia"
                : "Mr. Roberto Navarro",
            notes: "Completion evidence reviewed and verified for the OSAS audit trail.",
          }
        : undefined,
    };
  }),
];

export const mockAppeals: Appeal[] = [
  {
    id: "APL-2025-004",
    violationId: "VIO-2025-0147",
    studentId: "2",
    studentName: "Miguel Luis Santos",
    submittedAt: "2025-05-23",
    reason: "Relevant circumstances were not included",
    details:
      "The submitted work was part of an approved study group. I am requesting review of the supporting class instructions.",
    attachment: "course-instructions.pdf",
    status: "Under Review",
  },
  {
    id: "APL-2025-003",
    violationId: "VIO-2025-0148",
    studentId: "1",
    studentName: "Andrea M. Reyes",
    submittedAt: "2025-05-24",
    reason: "Medical exception",
    details:
      "I was wearing the approved alternate uniform because of a documented medical accommodation from the University Clinic.",
    attachment: "clinic-certificate.pdf",
    status: "Submitted",
  },
  {
    id: "APL-2025-002",
    violationId: "VIO-2025-0121",
    studentId: "1",
    studentName: "Andrea M. Reyes",
    submittedAt: "2025-03-19",
    reason: "Incorrect arrival record",
    details: "The class attendance sheet was corrected by the instructor.",
    status: "Decided",
    decision: "Modified",
    decisionReason:
      "Instructor documentation confirmed one occurrence was entered incorrectly. The record remains, but the sanction was reduced to a written warning.",
    decidedAt: "2025-03-20",
  },
  {
    id: "APL-2025-007",
    violationId: "VIO-2025-0164",
    studentId: "8",
    studentName: "Gabriel A. Lim",
    submittedAt: "2025-05-04",
    reason: "Self-defense evidence was not reviewed",
    details:
      "The classroom incident followed repeated threats. Two classmates provided written statements that I would like the OSAS Discipline Committee to consider.",
    attachment: "witness-statements.pdf",
    status: "Submitted",
  },
  {
    id: "APL-2025-006",
    violationId: "VIO-2025-0159",
    studentId: "7",
    studentName: "Alyssa Mae Torres",
    submittedAt: "2025-04-21",
    reason: "Item was incorrectly attributed",
    details:
      "The prohibited item was found near my bag but did not belong to me. Main Gate camera footage may clarify ownership.",
    status: "Under Review",
  },
  {
    id: "APL-2025-005",
    violationId: "VIO-2025-0157",
    studentId: "5",
    studentName: "Sofia Marie Villanueva",
    submittedAt: "2025-03-10",
    reason: "Sanction duration was disproportionate",
    details:
      "I accept responsibility but requested consideration of the circumstances and my prior clean record.",
    status: "Decided",
    decision: "Modified",
    decisionReason:
      "The offense remains substantiated. The service requirement was reduced after review of the student's prior record and faculty statement.",
    decidedAt: "2025-03-13",
  },
  {
    id: "APL-2025-001",
    violationId: "VIO-2025-0155",
    studentId: "7",
    studentName: "Alyssa Mae Torres",
    submittedAt: "2025-01-18",
    reason: "Temporary ID was presented",
    details:
      "A temporary identification slip had been issued by the University Registrar on the same morning.",
    attachment: "temporary-id-slip.pdf",
    status: "Decided",
    decision: "Dismissed",
    decisionReason:
      "Registrar records verified that a valid temporary ID was issued before the gate inspection. The violation is dismissed.",
    decidedAt: "2025-01-20",
  },
];

export interface Sanction {
  id: string;
  name: string;
  description: string;
  duration?: string;
  isActive: boolean;
}

export const mockSanctions: Sanction[] = [
  {
    id: "1",
    name: "Verbal warning / written reprimand with community service",
    description:
      "1st Offense (Minor) — Verbal warning or written reprimand recorded in the student's official file, paired with supervised community service.",
    duration: "1st Offense (Minor)",
    isActive: true,
  },
  {
    id: "2",
    name: "Suspension — Minor Offense (2 days)",
    description:
      "2nd Offense (Minor) — Temporary exclusion from attending classes for 2 school days (within 20% prescribed school days limit), recorded in the student's official file.",
    duration: "2 days",
    isActive: true,
  },
  {
    id: "3",
    name: "Suspension — Major Offense (5 days)",
    description:
      "Major / Serious Offense — Temporary exclusion from attending classes for 5 school days (not to exceed 20% of prescribed school days), recorded in the student's file via SGDT.",
    duration: "5 days",
    isActive: true,
  },
  {
    id: "4",
    name: "Dismissal / Expulsion (Subject to CHED Approval)",
    description:
      "3rd Offense (Major) — Extreme administrative sanction debarring the student from public and private schools; requires official approval of CHED.",
    duration: "Permanent (CHED Approval)",
    isActive: true,
  },
  {
    id: "5",
    name: "Administrative Fine / Restitution",
    description:
      "Monetary fine or material restitution imposed depending on the kind of offense committed (e.g., property damage or tampering with emergency equipment).",
    duration: "Per offense assessment",
    isActive: true,
  },
  {
    id: "6",
    name: "Counseling, Arbitration & Amicable Settlement",
    description:
      "Restorative remedy sought prior to formal sanctions through OSAS counseling, mediation, and promissory agreement to restore human dignity.",
    duration: "1–2 sessions",
    isActive: true,
  },
];

export interface SystemUser {
  id: string;
  name: string;
  email: string;
  role: string;
  status: "active" | "inactive";
  lastLogin: string;
  createdAt: string;
  password?: string;
  phone?: string;
  department?: string;
}

export const mockUsers: SystemUser[] = [
  {
    id: "U001",
    name: "Dr. Maria Lourdes Santos",
    email: "admin@chmsu.edu.ph",
    role: "System Administrator",
    status: "active",
    lastLogin: "Today, 8:42 AM",
    createdAt: "2024-06-03",
    phone: "09171234567",
    department: "Office of Student Affairs and Services (OSAS)",
  },
  {
    id: "U002",
    name: "Mr. Jose Garcia",
    email: "officer@chmsu.edu.ph",
    role: "OSAS Discipline Officer",
    status: "active",
    lastLogin: "Today, 8:15 AM",
    createdAt: "2024-06-10",
    phone: "09182345678",
    department: "Office of Student Affairs and Services (OSAS)",
  },
  {
    id: "U006",
    name: "Andrea M. Reyes",
    email: "andrea.reyes@chmsu.edu.ph",
    role: "Student",
    status: "active",
    lastLogin: "Today, 9:03 AM",
    createdAt: "2025-06-01",
    phone: "+63 917 624 1058",
    department: "College of Engineering (COENG)",
  },
  {
    id: "U005",
    name: "Dr. Ricardo Reyes",
    email: "ricardo.reyes@chmsu.edu.ph",
    role: "OSAS Discipline Officer",
    status: "inactive",
    lastLogin: "Sep 28, 2026",
    createdAt: "2024-08-22",
    phone: "09215678901",
    department: "Office of Student Affairs and Services (OSAS)",
  },
  {
    id: "U007",
    name: "Sofia Marie Villanueva",
    email: "sofia.villanueva@chmsu.edu.ph",
    role: "Student",
    status: "active",
    lastLogin: "May 29, 2025",
    createdAt: "2025-01-06",
    phone: "+63 916 728 4105",
    department: "College of Education (COED)",
  },
  {
    id: "U008",
    name: "Nathaniel P. Cruz",
    email: "nathaniel.cruz@chmsu.edu.ph",
    role: "Student",
    status: "active",
    lastLogin: "May 27, 2025",
    createdAt: "2024-08-12",
    phone: "+63 917 335 8812",
    department: "College of Business Management and Accountancy",
  },
  {
    id: "U009",
    name: "Alyssa Mae Torres",
    email: "alyssa.torres@chmsu.edu.ph",
    role: "Student",
    status: "active",
    lastLogin: "May 25, 2025",
    createdAt: "2023-08-07",
    phone: "+63 908 612 7740",
    department: "College of Industrial Technology",
  },
  {
    id: "U010",
    name: "Gabriel A. Lim",
    email: "gabriel.lim@chmsu.edu.ph",
    role: "Student",
    status: "inactive",
    lastLogin: "May 10, 2025",
    createdAt: "2022-08-15",
    phone: "+63 927 104 3389",
    department: "College of Engineering",
  },
];

export interface SystemRole {
  id: string;
  name: string;
  description: string;
  permissions: string[];
  userCount: number;
  isActive: boolean;
}

export const mockRoles: SystemRole[] = [
  {
    id: "R001",
    name: "System Administrator",
    description: "Full access to all CHMSU SVMS modules and configuration.",
    permissions: [
      "Dashboard",
      "Violation Entry",
      "Violation Records",
      "Students Directory",
      "Incident Reports",
      "Reports",
      "Appeals",
      "Offenses",
      "Sanctions",
      "Disciplinary Policies",
      "Users Management",
      "System Roles",
    ],
    userCount: 1,
    isActive: true,
  },
  {
    id: "R002",
    name: "OSAS Discipline Officer",
    description: "Manages violations, offenses, sanctions, and student clearance.",
    permissions: [
      "Dashboard",
      "Violation Entry",
      "Violation Records",
      "Students Directory",
      "Incident Reports",
      "Reports",
      "Appeals",
      "Offenses",
      "Sanctions",
      "Disciplinary Policies",
    ],
    userCount: 2,
    isActive: true,
  },
  {
    id: "R005",
    name: "Student",
    description:
      "Self-service access to personal violations, sanctions, clearance, appeals, and policies.",
    permissions: ["My Violations", "Disciplinary Policies"],
    userCount: 5,
    isActive: true,
  },
];

export interface ActivityLog {
  id: string;
  user: string;
  action: string;
  time: string;
  type: "violation" | "sanction" | "offense" | "report" | "login" | "delete" | "email" | "user";
}

export const mockActivityLogs: ActivityLog[] = [
  {
    id: "LOG-1",
    user: "Dr. Maria Lourdes Santos",
    action: "Recorded violation for Andrea M. Reyes (VIO-2025-0148)",
    time: "2026-10-18 08:45 AM",
    type: "violation",
  },
  {
    id: "LOG-2",
    user: "Mr. Jose Garcia",
    action: "Applied sanction: Written warning to Andrea M. Reyes",
    time: "2026-10-17 02:20 PM",
    type: "sanction",
  },
  {
    id: "LOG-3",
    user: "Dr. Ricardo Reyes",
    action: "Added offense: Unauthorized off-campus activity",
    time: "2026-10-17 10:05 AM",
    type: "offense",
  },
  {
    id: "LOG-4",
    user: "Mr. Jose Garcia",
    action: "Recorded violation for Miguel Luis Santos (VIO-2025-0147)",
    time: "2026-10-16 09:30 AM",
    type: "violation",
  },
  {
    id: "LOG-5",
    user: "Ms. Anna Cruz",
    action: "Generated PDF report for Rafael D. Mendoza",
    time: "2026-10-15 03:15 PM",
    type: "report",
  },
  {
    id: "LOG-6",
    user: "Dr. Maria Lourdes Santos",
    action: "Created user account: Ms. Anna Cruz (staff@chmsu.edu.ph)",
    time: "2026-10-15 11:00 AM",
    type: "user",
  },
  {
    id: "LOG-7",
    user: "Dr. Maria Lourdes Santos",
    action: "Deleted violation record VIO-2024-0089 (Failure to wear university ID)",
    time: "2026-10-15 11:30 AM",
    type: "delete",
  },
  {
    id: "LOG-8",
    user: "Mr. Jose Garcia",
    action: "Sent email notification to miguel.santos@chmsu.edu.ph",
    time: "2026-10-15 10:15 AM",
    type: "email",
  },
];
