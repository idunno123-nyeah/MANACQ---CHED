import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Building2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  Globe,
  GraduationCap,
  PhoneCall,
  Printer,
  Repeat,
  Search,
  SearchX,
  ShieldAlert,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import {
  getPhTodayIso,
  getStudentClearance,
  getViolationStatus,
  isDismissedOnAppeal,
  type Appeal,
  type OffenseCategory,
  type Screen,
  type Student,
  type TalisayCollege,
  type Violation,
} from "./mock-data";

interface ReportsProps {
  records: Violation[];
  students?: Student[];
  appeals?: Appeal[];
  navigate?: (screen: Screen, studentId?: string) => void;
}

const PAGE_SIZE = 10;

function csvCell(value: unknown): string {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

const collegeColors: Record<TalisayCollege, string> = {
  COENG: "#116a30",
  CIT: "#0284c7",
  COED: "#ca8a04",
  CAS: "#9333ea",
  CBMA: "#ea580c",
};

const collegeNames: Record<TalisayCollege, string> = {
  COENG: "College of Engineering",
  CIT: "College of Industrial Technology",
  COED: "College of Education",
  CAS: "College of Arts and Sciences",
  CBMA: "College of Business Management & Accountancy",
};

/**
 * Official CHMSU Stationery Header matching the university PDF template
 */
function ChmsuLetterheadHeader() {
  return (
    <header className="w-full">
      <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:gap-5">
        <img
          alt="Carlos Hilado Memorial State University Seal"
          className="h-20 w-20 shrink-0 object-contain sm:h-24 sm:w-24"
          src="/chmsu-logo.png"
        />
        <div className="text-center sm:text-left">
          <h1
            className="text-2xl font-bold tracking-tight sm:text-[29px] sm:leading-none"
            style={{ color: "#1326c8" }}
          >
            Carlos Hilado Memorial State University
          </h1>
          <p
            className="mt-1 text-xs font-medium sm:text-[13.5px]"
            style={{ color: "#1326c8" }}
          >
            Alijis Campus • Binalbagan Campus • Fortune Towne Campus • Talisay (Main) Campus
          </p>
          <p
            className="mt-1.5 text-xs font-bold italic sm:text-[13.5px]"
            style={{ color: "#15803d" }}
          >
            A leading GREEN institution of higher learning in the global community by 2030
          </p>
          <p
            className="mt-0.5 text-[10px] italic sm:text-[11.2px]"
            style={{ color: "#15803d" }}
          >
            (Good governance, Research-oriented, Extension-driven, Education for Sustainable Development, and Nation-building)
          </p>
        </div>
      </div>
      <div
        className="mt-3.5 h-[3.5px] w-full"
        style={{ backgroundColor: "#15803d" }}
      />
    </header>
  );
}

/**
 * Official CHMSU Stationery Footer matching the university PDF template
 */
function ChmsuLetterheadFooter() {
  return (
    <footer className="mt-10 w-full pt-4">
      <div
        className="mb-3.5 h-[3.5px] w-full"
        style={{ backgroundColor: "#15803d" }}
      />
      <div className="flex flex-col items-center justify-between gap-4 sm:flex-row sm:items-end">
        {/* Left: ISO 9001:2015 Box & Contact Details */}
        <div className="flex items-center gap-3.5">
          <div className="flex flex-col items-center justify-center border border-slate-700 bg-white px-2.5 py-1.5 text-center leading-none">
            <div className="mb-1 h-6 w-6 rounded-full border-[3px] border-slate-800 border-r-transparent" />
            <span className="text-[6.5px] font-bold tracking-wider text-slate-800">
              CERTIFICATION
            </span>
            <span className="text-[6.5px] font-bold tracking-wider text-slate-800">
              INTERNATIONAL
            </span>
            <span className="mt-0.5 text-[7px] font-extrabold text-slate-900">
              ISO 9001:2015
            </span>
          </div>
          <div className="space-y-1 text-xs font-medium text-slate-800">
            <p className="flex items-center gap-1.5">
              <PhoneCall className="shrink-0 text-slate-700" size={13} />
              <span>(034) 712 0005</span>
            </p>
            <p className="flex items-center gap-1.5">
              <Globe className="shrink-0 text-sky-600" size={13} />
              <span>chmsc.edu.ph</span>
            </p>
          </div>
        </div>

        {/* Right: GREEN CHMSU ExCELSIOR! & Core Values */}
        <div className="text-center sm:text-right">
          <p className="text-lg font-black italic tracking-wide sm:text-[22px] sm:leading-none">
            <span style={{ color: "#15803d" }}>GREEN </span>
            <span style={{ color: "#1326c8" }}>CHMSU </span>
            <span style={{ color: "#f59e0b" }}>ExCELSIOR</span>
            <span className="text-slate-900">!</span>
          </p>
          <p className="mt-1 text-[9.5px] font-semibold italic text-slate-800 sm:text-[10.5px]">
            Excellence • Compassion • Environmentalism • Love of Country • Social Responsibility • Integrity • Openness • Resilience
          </p>
        </div>
      </div>
    </footer>
  );
}

export function Reports({
  records,
  students = [],
  appeals = [],
  navigate,
}: ReportsProps) {
  const openAppealByViolation = useMemo(() => {
    const map = new Map<string, Appeal>();
    for (const apl of appeals) {
      if (apl.status !== "Decided") {
        map.set(apl.violationId, apl);
      }
    }
    return map;
  }, [appeals]);
  const [activeTab, setActiveTab] = useState<
    "analytics" | "letterhead" | "clearance"
  >("analytics");
  const todayIso = getPhTodayIso();
  const [startDate, setStartDate] = useState("2025-01-01");
  const [endDate, setEndDate] = useState(
    todayIso > "2025-12-31" ? todayIso : "2025-12-31",
  );
  const [semester, setSemester] = useState("All semesters");
  const [location, setLocation] = useState("All locations");
  const [category, setCategory] = useState<"All categories" | OffenseCategory>(
    "All categories",
  );
  const [collegeFilter, setCollegeFilter] = useState<
    "All colleges" | TalisayCollege
  >("All colleges");
  const [clearanceSearch, setClearanceSearch] = useState("");
  const [clearancePage, setClearancePage] = useState(1);

  // Editable A4 Memo Signatories
  const [memoFor, setMemoFor] = useState(
    "DR. MARIA LOURDES SANTOS — Director, Office of Student Affairs and Services",
  );
  const [memoFrom, setMemoFrom] = useState(
    "STUDENT DISCIPLINE UNIT — Talisay (Main) Campus",
  );
  const [preparedByName, setPreparedByName] = useState("MR. JOSE GARCIA");
  const [preparedByTitle, setPreparedByTitle] = useState(
    "Student Discipline Coordinator, OSAS — Talisay",
  );
  const [notedByName, setNotedByName] = useState("DR. MARIA LOURDES SANTOS");
  const [notedByTitle, setNotedByTitle] = useState(
    "Director, Office of Student Affairs and Services",
  );

  const studentMap = useMemo(() => {
    const map = new Map<string, Student>();
    for (const student of students) {
      map.set(student.id, student);
      map.set(student.studentId, student);
    }
    return map;
  }, [students]);

  const locations = useMemo(
    () =>
      [
        ...new Set(
          records
            .filter((record) => getViolationStatus(record) !== "deleted")
            .map((record) => record.location),
        ),
      ].sort(),
    [records],
  );

  const isDateRangeInvalid = Boolean(
    startDate && endDate && startDate > endDate,
  );

  const filtered = useMemo(
    () =>
      isDateRangeInvalid
        ? []
        : records.filter((record) => {
            if (getViolationStatus(record) === "deleted") return false;
            if (startDate && record.date < startDate) return false;
            if (endDate && record.date > endDate) return false;
        if (semester !== "All semesters") {
          const parsed = new Date(`${record.date}T00:00:00`);
          const year = parsed.getFullYear();
          const month = parsed.getMonth(); // 0=Jan .. 11=Dec
          if (
            semester === "Second Semester AY 2024–2025" &&
            !(year === 2025 && month <= 5)
          )
            return false;
          if (
            semester === "First Semester AY 2025–2026" &&
            !(year === 2025 && month >= 6)
          )
            return false;
          if (
            semester === "Second Semester AY 2025–2026" &&
            !(year === 2026 && month <= 5)
          )
            return false;
          if (
            semester === "First Semester AY 2026–2027" &&
            !(year === 2026 && month >= 6)
          )
            return false;
        }
        if (location !== "All locations" && record.location !== location)
          return false;
        if (
          category !== "All categories" &&
          record.offenseCategory !== category
        )
          return false;
        if (collegeFilter !== "All colleges") {
          const student =
            studentMap.get(record.studentId) || studentMap.get(record.studentNo);
          if (!student || student.college !== collegeFilter) return false;
        }
        return true;
      }),
    [
      category,
      collegeFilter,
      endDate,
      location,
      records,
      semester,
      startDate,
      studentMap,
    ],
  );

  const talisayColleges: TalisayCollege[] = [
    "COENG",
    "CIT",
    "COED",
    "CAS",
    "CBMA",
  ];

  const collegeData = useMemo(() => {
    return talisayColleges.map((code) => {
      const collegeRecords = filtered.filter((record) => {
        const student =
          studentMap.get(record.studentId) || studentMap.get(record.studentNo);
        return student?.college === code;
      });
      const minorCount = collegeRecords.filter(
        (r) => r.offenseCategory === "Minor",
      ).length;
      const majorCount = collegeRecords.filter(
        (r) => r.offenseCategory === "Major",
      ).length;
      const clearedCount = collegeRecords.filter(
        (r) => getViolationStatus(r) === "cleared",
      ).length;
      const holdCount = collegeRecords.length - clearedCount;

      return {
        name: code,
        fullName: collegeNames[code],
        minorCount,
        majorCount,
        clearedCount,
        holdCount,
        count: collegeRecords.length,
        visibleCount: collegeRecords.length,
      };
    });
  }, [filtered, studentMap]);

  const locationData = locations.map((name) => {
    const count = filtered.filter((record) => record.location === name).length;
    return { name, count, visibleCount: count };
  });

  const categoryData = (["Minor", "Major"] as const).map((name) => {
    const count = filtered.filter(
      (record) => record.offenseCategory === name,
    ).length;
    return { name, count, visibleCount: count };
  });

  // Top Violated Handbook Provisions (Ranked by frequency, excluding dismissed appeals)
  const offenseRankingData = useMemo(() => {
    const counts = new Map<string, { name: string; count: number; category: OffenseCategory }>();
    for (const rec of filtered) {
      if (isDismissedOnAppeal(rec)) continue;
      const existing = counts.get(rec.offense);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(rec.offense, {
          name: rec.offense,
          count: 1,
          category: rec.offenseCategory,
        });
      }
    }
    return [...counts.values()]
      .sort((a, b) => b.count - a.count)
      .slice(0, 7);
  }, [filtered]);

  // Sanction Fulfillment & Intervention Effectiveness (excludes dismissed appeals & zero-count rows)
  const sanctionEffectivenessData = useMemo(() => {
    const officialSanctionLabels: Record<string, string> = {
      "Verbal warning / written reprimand with community service": "Warning / Reprimand",
      "Suspension — Minor Offense (2 days)": "Minor Suspension (2d)",
      "Suspension — Major Offense (5 days)": "Major Suspension (5d)",
      "Dismissal / Expulsion (Subject to CHED Approval)": "Dismissal / Expulsion",
      "Administrative Fine / Restitution": "Fine / Restitution",
      "Counseling, Arbitration & Amicable Settlement": "Counseling / Arbitration",
    };
    const activeFiltered = filtered.filter((rec) => !isDismissedOnAppeal(rec));
    const uniqueLabels = Array.from(
      new Set(
        activeFiltered.map((rec) =>
          rec.sanction ? rec.sanction : "Awaiting Sanction",
        ),
      ),
    );
    return uniqueLabels
      .map((label) => {
        const matching = activeFiltered.filter((rec) =>
          label === "Awaiting Sanction" ? !rec.sanction : rec.sanction === label,
        );
        const completed = matching.filter(
          (rec) => getViolationStatus(rec) === "cleared",
        ).length;
        const pending = matching.length - completed;
        return {
          rawLabel: label,
          name: officialSanctionLabels[label] ?? label,
          Completed: completed,
          Outstanding: pending,
          total: matching.length,
        };
      })
      .filter((row) => row.total > 0)
      .sort((a, b) => b.total - a.total);
  }, [filtered]);

  // 1. Monthly Violation Trend (Minor vs Major chronologically)
  const monthlyTrendData = useMemo(() => {
    const monthNames = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ];
    const buckets = new Map<
      string,
      { key: string; label: string; Minor: number; Major: number; Total: number }
    >();
    for (const rec of filtered) {
      if (isDismissedOnAppeal(rec)) continue;
      const ym = rec.date?.slice(0, 7);
      if (!ym || !/^\d{4}-\d{2}$/.test(ym)) continue;
      const year = ym.slice(0, 4);
      const monthIdx = Number(ym.slice(5, 7)) - 1;
      const label = `${monthNames[monthIdx] ?? ym.slice(5, 7)} ${year}`;
      const existing = buckets.get(ym) ?? {
        key: ym,
        label,
        Minor: 0,
        Major: 0,
        Total: 0,
      };
      if (rec.offenseCategory === "Major") {
        existing.Major += 1;
      } else {
        existing.Minor += 1;
      }
      existing.Total += 1;
      buckets.set(ym, existing);
    }
    return [...buckets.values()].sort((a, b) => a.key.localeCompare(b.key));
  }, [filtered]);

  // 2. Violations by Year Level (1st–5th Year — normalized so "First Year" and "1st Year" never split)
  const yearLevelData = useMemo(() => {
    const normalizeYearLevel = (raw?: string): string => {
      const lower = (raw || "").trim().toLowerCase();
      if (!lower) return "Unspecified";
      if (lower.startsWith("1") || lower.includes("first") || lower.includes("fresh"))
        return "1st Year";
      if (lower.startsWith("2") || lower.includes("second") || lower.includes("soph"))
        return "2nd Year";
      if (lower.startsWith("3") || lower.includes("third") || lower.includes("junior"))
        return "3rd Year";
      if (lower.startsWith("4") || lower.includes("fourth") || lower.includes("senior"))
        return "4th Year";
      if (lower.startsWith("5") || lower.includes("fifth")) return "5th Year";
      return raw!.trim();
    };
    const orderedLevels = [
      "1st Year",
      "2nd Year",
      "3rd Year",
      "4th Year",
      "5th Year",
    ];
    const map = new Map<
      string,
      { year: string; Minor: number; Major: number; total: number }
    >();
    for (const lvl of orderedLevels) {
      map.set(lvl, { year: lvl, Minor: 0, Major: 0, total: 0 });
    }
    for (const rec of filtered) {
      if (isDismissedOnAppeal(rec)) continue;
      const student =
        studentMap.get(rec.studentId) || studentMap.get(rec.studentNo);
      const yr = normalizeYearLevel(student?.year);
      const bucket = map.get(yr) ?? { year: yr, Minor: 0, Major: 0, total: 0 };
      if (rec.offenseCategory === "Major") {
        bucket.Major += 1;
      } else {
        bucket.Minor += 1;
      }
      bucket.total += 1;
      map.set(yr, bucket);
    }
    return [...map.values()].filter(
      (row) => row.total > 0 || row.year !== "5th Year",
    );
  }, [filtered, studentMap]);

  // 3. Peak Incident Time of Day (CHMSU campus hours: 6:00 AM – 7:00 PM max)
  const timeOfDayData = useMemo(() => {
    const slots = [
      { key: "morning", label: "Morning (6 AM–12 PM)", Minor: 0, Major: 0, total: 0 },
      { key: "afternoon", label: "Afternoon (12 PM–5 PM)", Minor: 0, Major: 0, total: 0 },
      { key: "evening", label: "Late Afternoon (5 PM–7 PM)", Minor: 0, Major: 0, total: 0 },
    ];
    const parseMinutes = (raw: string): number | null => {
      const clean = (raw || "").trim();
      const match = clean.match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
      if (!match) return null;
      let hour = Number(match[1]);
      const mins = Number(match[2]);
      const meridiem = match[3]?.toUpperCase();
      if (meridiem === "PM" && hour < 12) hour += 12;
      if (meridiem === "AM" && hour === 12) hour = 0;
      return hour * 60 + mins;
    };
    for (const rec of filtered) {
      if (isDismissedOnAppeal(rec)) continue;
      const totalMins = parseMinutes(rec.time);
      if (totalMins === null || totalMins < 360 || totalMins > 1140) continue; // 06:00–19:00 campus hours
      const slot =
        totalMins < 720
          ? slots[0]
          : totalMins < 1020
            ? slots[1]
            : slots[2];
      if (rec.offenseCategory === "Major") {
        slot.Major += 1;
      } else {
        slot.Minor += 1;
      }
      slot.total += 1;
    }
    return slots;
  }, [filtered]);

  // 4. Repeat Offenders Analytics (Students with 2+ substantiated violations)
  const repeatOffenderStats = useMemo(() => {
    const byStudent = new Map<
      string,
      {
        studentId: string;
        studentNo: string;
        name: string;
        college: string;
        year: string;
        section: string;
        total: number;
        minorCount: number;
        majorCount: number;
        pendingCount: number;
        latestOffense: string;
        latestDate: string;
      }
    >();
    for (const rec of filtered) {
      if (isDismissedOnAppeal(rec)) continue;
      const student =
        studentMap.get(rec.studentId) || studentMap.get(rec.studentNo);
      const key = student?.id || rec.studentId;
      const isPending = getViolationStatus(rec) === "pending";
      const existing = byStudent.get(key);
      if (!existing) {
        byStudent.set(key, {
          studentId: key,
          studentNo: student?.studentId || rec.studentNo,
          name: student?.name || rec.studentName,
          college: student?.college || "CHMSU",
          year: student?.year || "—",
          section: student?.section || "—",
          total: 1,
          minorCount: rec.offenseCategory === "Minor" ? 1 : 0,
          majorCount: rec.offenseCategory === "Major" ? 1 : 0,
          pendingCount: isPending ? 1 : 0,
          latestOffense: rec.offense,
          latestDate: rec.date,
        });
      } else {
        existing.total += 1;
        if (rec.offenseCategory === "Major") existing.majorCount += 1;
        else existing.minorCount += 1;
        if (isPending) existing.pendingCount += 1;
        if (rec.date >= existing.latestDate) {
          existing.latestDate = rec.date;
          existing.latestOffense = rec.offense;
        }
      }
    }
    const allViolators = [...byStudent.values()];
    const repeatList = allViolators
      .filter((s) => s.total >= 2)
      .sort(
        (a, b) =>
          b.total - a.total ||
          b.majorCount - a.majorCount ||
          b.pendingCount - a.pendingCount,
      );
    const repeatRate =
      allViolators.length > 0
        ? Math.round((repeatList.length / allViolators.length) * 100)
        : 0;
    return {
      totalViolators: allViolators.length,
      repeatList,
      repeatCount: repeatList.length,
      repeatRate,
    };
  }, [filtered, studentMap]);

  const peakTimeSlot = useMemo(() => {
    const sorted = [...timeOfDayData].sort((a, b) => b.total - a.total);
    return sorted[0] && sorted[0].total > 0 ? sorted[0] : null;
  }, [timeOfDayData]);

  const topYearLevel = useMemo(() => {
    const sorted = [...yearLevelData].sort((a, b) => b.total - a.total);
    return sorted[0] && sorted[0].total > 0 ? sorted[0] : null;
  }, [yearLevelData]);

  // Clearance withholding list (students with pending sanctions or active clearance holds)
  const unclearedRecords = useMemo(() => {
    return filtered.filter((record) => getViolationStatus(record) === "pending");
  }, [filtered]);

  const uniqueUnclearedStudentCount = useMemo(
    () => new Set(unclearedRecords.map((r) => r.studentId)).size,
    [unclearedRecords],
  );

  const searchedUncleared = useMemo(() => {
    if (!clearanceSearch.trim()) return unclearedRecords;
    const q = clearanceSearch.toLowerCase();
    return unclearedRecords.filter((rec) => {
      const student =
        studentMap.get(rec.studentId) || studentMap.get(rec.studentNo);
      return (
        rec.studentName.toLowerCase().includes(q) ||
        rec.studentNo.includes(q) ||
        (student && student.college.toLowerCase().includes(q)) ||
        rec.offense.toLowerCase().includes(q)
      );
    });
  }, [clearanceSearch, studentMap, unclearedRecords]);

  const clearanceTotalPages = Math.max(
    1,
    Math.ceil(searchedUncleared.length / PAGE_SIZE),
  );
  const safeClearancePage = Math.min(clearancePage, clearanceTotalPages);
  const paginatedUncleared = searchedUncleared.slice(
    (safeClearancePage - 1) * PAGE_SIZE,
    safeClearancePage * PAGE_SIZE,
  );

  // Overall KPIs
  const totalIncidents = filtered.length;
  const clearedIncidents = filtered.filter(
    (r) => getViolationStatus(r) === "cleared",
  ).length;
  const pendingIncidents = totalIncidents - clearedIncidents;
  const resolutionRate =
    totalIncidents > 0
      ? Math.round((clearedIncidents / totalIncidents) * 100)
      : 100;

  const exportExcel = () => {
    const lines = [
      ["CARLOS HILADO MEMORIAL STATE UNIVERSITY — TALISAY (MAIN) CAMPUS"],
      ["OFFICE OF STUDENT AFFAIRS AND SERVICES (OSAS) — DISCIPLINARY REPORT"],
      [`Generated: ${new Date().toLocaleString()}`],
      [""],
      ["SECTION 1: DISCIPLINARY CLEARANCE WITHHOLDING LIST (REGISTRAR AUDIT)"],
      [
        "Student ID (8-Digits)",
        "Student Full Name",
        "Talisay College",
        "Degree Program",
        "Infraction",
        "Category",
        "Incident Date",
        "Location",
        "Sanction Status",
        "Clearance Status",
      ],
      ...unclearedRecords.map((item) => {
        const student =
          studentMap.get(item.studentId) || studentMap.get(item.studentNo);
        return [
          item.studentNo,
          item.studentName,
          student?.college || "N/A",
          student?.course || "N/A",
          item.offense,
          item.offenseCategory,
          item.date,
          item.location,
          item.sanction || "Pending Sanction",
          "Uncleared",
        ];
      }),
      [""],
      ["SECTION 2: SUMMARY BY TALISAY ACADEMIC COLLEGE"],
      [
        "College Code",
        "College Name",
        "Minor",
        "Major",
        "Cleared",
        "Active Hold",
        "Total Incidents",
      ],
      ...collegeData.map((c) => [
        c.name,
        c.fullName,
        c.minorCount,
        c.majorCount,
        c.clearedCount,
        c.holdCount,
        c.count,
      ]),
      [""],
      ["SECTION 3: SUMMARY BY LOCATION"],
      ["Facility Location", "Total Recorded Incidents"],
      ...locationData.map((l) => [l.name, l.count]),
    ];

    const csvContent = lines
      .map((row) => row.map((cell) => csvCell(cell)).join(","))
      .join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `chmsu-talisay-disciplinary-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
    toast.success(
      "CHMSU Talisay Disciplinary Report exported with 8-digit Student IDs.",
    );
  };

  const exportRegistrarRoster = () => {
    const header = [
      "8-Digit Student ID",
      "Full Name",
      "College",
      "Course / Program",
      "Section",
      "Year Level",
      "Clearance Status",
      "Pending Cases",
    ];
    const rows = students.map((student) => {
      const clearance = getStudentClearance(student.id, records);
      const pendingCount = records.filter(
        (r) =>
          r.studentId === student.id &&
          getViolationStatus(r) === "pending",
      ).length;
      return [
        student.studentId,
        student.name,
        student.college,
        student.course,
        student.section,
        student.year,
        clearance === "cleared" ? "Cleared" : "Active Hold",
        pendingCount,
      ];
    });
    const csvContent = [header, ...rows]
      .map((row) => row.map((cell) => csvCell(cell)).join(","))
      .join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `chmsu-registrar-clearance-roster-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
    toast.success(
      `Exported Registrar Clearance Roster (${students.length} students).`,
    );
  };

  const handlePrint = () => {
    setActiveTab("letterhead");
    setTimeout(() => {
      toast.success("Official CHMSU Letterhead Report ready for print/PDF.");
      window.print();
    }, 100);
  };

  return (
    <div className="space-y-5">
      {/* Top Action & Filter Controls (Hidden during print) */}
      <div className="no-print space-y-4">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Reports
            </h2>
            <p className="text-xs text-slate-500">
              View printable A4 reports, charts, and uncleared students.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              className="flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-gray-50"
              onClick={handlePrint}
              type="button"
            >
              <Printer size={15} /> Print Report (A4)
            </button>
            <button
              className="flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-gray-50"
              onClick={exportRegistrarRoster}
              type="button"
            >
              <Download size={15} /> Clearance Roster CSV
            </button>
            <button
              className="flex items-center gap-2 rounded-lg bg-[#0e7a3a] px-4 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-[#095929]"
              onClick={exportExcel}
              type="button"
            >
              <FileSpreadsheet size={15} /> Export Excel
            </button>
          </div>
        </div>

        {/* Filters Bar */}
        <section className="grid grid-cols-1 items-end gap-3.5 rounded-2xl border border-gray-200 bg-white p-5 shadow-2xs sm:grid-cols-2 lg:grid-cols-3">
          <Filter label="From Date">
            <input
              className="field"
              onChange={(e) => setStartDate(e.target.value)}
              type="date"
              value={startDate}
            />
          </Filter>
          <Filter label="To Date">
            <input
              className="field"
              onChange={(e) => setEndDate(e.target.value)}
              type="date"
              value={endDate}
            />
          </Filter>
          <Filter label="Academic Semester">
            <select
              className="field"
              onChange={(e) => setSemester(e.target.value)}
              value={semester}
            >
              <option>All semesters</option>
              <option>Second Semester AY 2024–2025</option>
              <option>First Semester AY 2025–2026</option>
              <option>Second Semester AY 2025–2026</option>
              <option>First Semester AY 2026–2027</option>
            </select>
          </Filter>
          <Filter label="Talisay Academic College">
            <select
              className="field"
              onChange={(e) =>
                setCollegeFilter(e.target.value as typeof collegeFilter)
              }
              value={collegeFilter}
            >
              <option value="All colleges">All Talisay Colleges</option>
              <option value="COENG">COENG (College of Engineering)</option>
              <option value="CIT">CIT (College of Industrial Tech)</option>
              <option value="COED">COED (College of Education)</option>
              <option value="CAS">CAS (College of Arts & Sciences)</option>
              <option value="CBMA">CBMA (Business & Accountancy)</option>
            </select>
          </Filter>
          <Filter label="Talisay Campus Facility">
            <select
              className="field"
              onChange={(e) => setLocation(e.target.value)}
              value={location}
            >
              <option>All locations</option>
              {locations.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </Filter>
          <Filter label="Offense Category">
            <select
              className="field"
              onChange={(e) =>
                setCategory(e.target.value as typeof category)
              }
              value={category}
            >
              <option>All categories</option>
              <option>Minor</option>
              <option>Major</option>
            </select>
          </Filter>
        </section>

        {/* View Mode Switcher */}
        <div className="flex flex-wrap gap-1.5 rounded-xl border border-gray-200 bg-white p-1.5 w-fit">
          <button
            className={`btn-press flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-smooth ${activeTab === "analytics"
                ? "bg-[#0e7a3a] text-white shadow-2xs"
                : "text-slate-600 hover:bg-gray-100"
              }`}
            onClick={() => setActiveTab("analytics")}
            type="button"
          >
            <BarChart3 size={14} /> Charts &amp; Summary
          </button>
          <button
            className={`btn-press flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-smooth ${activeTab === "letterhead"
                ? "bg-[#0e7a3a] text-white shadow-2xs"
                : "text-slate-600 hover:bg-gray-100"
              }`}
            onClick={() => setActiveTab("letterhead")}
            type="button"
          >
            <FileText size={14} /> Printable Report (A4)
          </button>
          <button
            className={`btn-press flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-smooth ${activeTab === "clearance"
                ? "bg-[#0e7a3a] text-white shadow-2xs"
                : "text-slate-600 hover:bg-gray-100"
              }`}
            onClick={() => setActiveTab("clearance")}
            type="button"
          >
            <ShieldAlert size={14} /> Uncleared Students (
            {uniqueUnclearedStudentCount})
          </button>
        </div>
        {isDateRangeInvalid && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900">
            <AlertTriangle className="shrink-0 text-amber-600" size={15} />
            <span>
              <strong>From Date</strong> ({startDate}) cannot be later than{" "}
              <strong>To Date</strong> ({endDate}). Please adjust the date range.
            </span>
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <section className="rounded-2xl border border-gray-200 bg-white py-16 text-center shadow-2xs">
          <SearchX className="mx-auto text-slate-300" size={36} />
          <h3 className="mt-3 font-bold text-slate-700">No report data found</h3>
          <p className="mt-1 text-xs text-slate-400">
            Adjust the date range or filters to view records for Talisay Campus.
          </p>
        </section>
      ) : activeTab === "letterhead" ? (
        /* OFFICIAL CHMSU A4 BOND PAPER SHEET (210mm x 297mm, Arial 12pt) */
        <div className="animate-screen space-y-4" key="letterhead">
          {/* Editable Signatories Toolbar (Hidden when printing) */}
          <section className="no-print rounded-2xl border border-gray-200 bg-white p-4 shadow-2xs">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Editable Memorandum Header &amp; Signatories
            </h3>
            <div className="mt-3 grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <label className="block">
                <span className="mb-1 block text-[11px] font-medium text-slate-600">
                  FOR (Recipient)
                </span>
                <input
                  className="field text-xs"
                  onChange={(e) => setMemoFor(e.target.value)}
                  value={memoFor}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[11px] font-medium text-slate-600">
                  FROM (Originating Office)
                </span>
                <input
                  className="field text-xs"
                  onChange={(e) => setMemoFrom(e.target.value)}
                  value={memoFrom}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[11px] font-medium text-slate-600">
                  Prepared By (Name)
                </span>
                <input
                  className="field text-xs"
                  onChange={(e) => setPreparedByName(e.target.value)}
                  value={preparedByName}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[11px] font-medium text-slate-600">
                  Prepared By (Designation)
                </span>
                <input
                  className="field text-xs"
                  onChange={(e) => setPreparedByTitle(e.target.value)}
                  value={preparedByTitle}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[11px] font-medium text-slate-600">
                  Noted &amp; Approved By (Name)
                </span>
                <input
                  className="field text-xs"
                  onChange={(e) => setNotedByName(e.target.value)}
                  value={notedByName}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[11px] font-medium text-slate-600">
                  Noted &amp; Approved By (Designation)
                </span>
                <input
                  className="field text-xs"
                  onChange={(e) => setNotedByTitle(e.target.value)}
                  value={notedByTitle}
                />
              </label>
            </div>
          </section>

          <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-slate-200/75 px-3 py-6 sm:px-6 sm:py-8">
            <article className="a4-paper-sheet" id="printable-area">
              <div>
                {/* 1. TOP CHMSU OFFICIAL LETTERHEAD */}
                <ChmsuLetterheadHeader />

                {/* 2. FORMAL LETTER / MEMORANDUM HEADER (Arial 12pt) */}
                <div
                  className="mt-5 space-y-1 text-black"
                  style={{
                    fontFamily: "Arial, Helvetica, sans-serif",
                    fontSize: "12pt",
                    lineHeight: "1.45",
                  }}
                >
                  <p className="text-right">
                    {new Date().toLocaleDateString("en-US", {
                      month: "long",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </p>

                  <div className="mt-3 grid grid-cols-[95px_1fr] gap-y-1">
                    <span className="font-bold">FOR</span>
                    <span>
                      : <strong>{memoFor}</strong>
                    </span>
                    <span className="font-bold">FROM</span>
                    <span>
                      : <strong>{memoFrom}</strong>
                    </span>
                    <span className="font-bold">SUBJECT</span>
                    <span>
                      : <strong>SEMESTRAL DISCIPLINARY &amp; CLEARANCE SUMMARY REPORT</strong>
                    </span>
                    <span className="font-bold">COVERAGE</span>
                    <span>
                      : {semester} ({startDate} to {endDate})
                      {collegeFilter !== "All colleges"
                        ? ` — ${collegeNames[collegeFilter]}`
                        : " — All Talisay Colleges"}
                    </span>
                  </div>

                  <hr className="my-3 border-t border-black" />

                  <p className="mt-3 text-justify">
                    Respectfully submitted herewith is the official disciplinary and institutional clearance summary of the{" "}
                    <strong>Talisay (Main) Campus</strong> under the{" "}
                    <em>CHMSU Student Handbook — School Disciplinary Measures, Offenses and Penalties</em>. For the covered period, a total of{" "}
                    <strong>{totalIncidents}</strong> incident ticket(s) were recorded, of which{" "}
                    <strong>{clearedIncidents}</strong> ({resolutionRate}%) have been verified and cleared, while{" "}
                    <strong>{pendingIncidents}</strong> remain on active Registrar clearance hold pending compliance.
                  </p>
                </div>

                {/* 3. SECTION I: SUMMARY BY TALISAY ACADEMIC COLLEGE (Arial 12pt) */}
                <div
                  className="mt-4"
                  style={{
                    fontFamily: "Arial, Helvetica, sans-serif",
                    fontSize: "12pt",
                  }}
                >
                  <h3 className="mb-1.5 font-bold uppercase text-black">
                    I. Summary by Talisay Academic College
                  </h3>
                  <table className="w-full border-collapse border border-black text-black">
                    <thead>
                      <tr className="border-b border-black bg-gray-100 font-bold">
                        <th className="border-r border-black px-2 py-1 text-left">
                          College
                        </th>
                        <th className="border-r border-black px-1.5 py-1 text-center">
                          Minor
                        </th>
                        <th className="border-r border-black px-1.5 py-1 text-center">
                          Major
                        </th>
                        <th className="border-r border-black px-1.5 py-1 text-center">
                          Cleared
                        </th>
                        <th className="border-r border-black px-1.5 py-1 text-center">
                          Hold
                        </th>
                        <th className="px-2 py-1 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {collegeData.map((c) => (
                        <tr className="border-b border-black" key={c.name}>
                          <td className="border-r border-black px-2 py-1">
                            <strong>{c.name}</strong> — {c.fullName}
                          </td>
                          <td className="border-r border-black px-1.5 py-1 text-center">
                            {c.minorCount}
                          </td>
                          <td className="border-r border-black px-1.5 py-1 text-center">
                            {c.majorCount}
                          </td>
                          <td className="border-r border-black px-1.5 py-1 text-center">
                            {c.clearedCount}
                          </td>
                          <td className="border-r border-black px-1.5 py-1 text-center">
                            {c.holdCount}
                          </td>
                          <td className="px-2 py-1 text-right font-bold">
                            {c.count}
                          </td>
                        </tr>
                      ))}
                      <tr className="bg-gray-100 font-bold">
                        <td className="border-r border-black px-2 py-1">
                          TOTAL (Talisay Main Campus)
                        </td>
                        <td className="border-r border-black px-1.5 py-1 text-center">
                          {categoryData.find((c) => c.name === "Minor")?.count ?? 0}
                        </td>
                        <td className="border-r border-black px-1.5 py-1 text-center">
                          {categoryData.find((c) => c.name === "Major")?.count ?? 0}
                        </td>
                        <td className="border-r border-black px-1.5 py-1 text-center">
                          {clearedIncidents}
                        </td>
                        <td className="border-r border-black px-1.5 py-1 text-center">
                          {pendingIncidents}
                        </td>
                        <td className="px-2 py-1 text-right">{totalIncidents}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* 4. SECTION II: REGISTRAR CLEARANCE WITHHOLDING LIST (8-DIGIT STUDENT IDS, Arial 12pt) */}
                <div
                  className="mt-5"
                  style={{
                    fontFamily: "Arial, Helvetica, sans-serif",
                    fontSize: "12pt",
                  }}
                >
                  <h3 className="mb-1.5 font-bold uppercase text-black">
                    II. Registrar Clearance Withholding List (Active Holds)
                  </h3>
                  <table className="w-full border-collapse border border-black text-black">
                    <thead>
                      <tr className="border-b border-black bg-gray-100 font-bold">
                        <th className="border-r border-black px-2 py-1 text-left">
                          8-Digit ID
                        </th>
                        <th className="border-r border-black px-2 py-1 text-left">
                          Student Name
                        </th>
                        <th className="border-r border-black px-2 py-1 text-left">
                          College
                        </th>
                        <th className="border-r border-black px-2 py-1 text-left">
                          Infraction
                        </th>
                        <th className="px-2 py-1 text-left">Sanction / Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {unclearedRecords.length === 0 ? (
                        <tr>
                          <td className="py-3 text-center" colSpan={5}>
                            No active disciplinary clearance holds for this period.
                          </td>
                        </tr>
                      ) : (
                        unclearedRecords.map((rec) => {
                          const student =
                            studentMap.get(rec.studentId) ||
                            studentMap.get(rec.studentNo);
                          return (
                            <tr className="border-b border-black" key={rec.id}>
                              <td className="border-r border-black px-2 py-1 font-bold">
                                {rec.studentNo}
                              </td>
                              <td className="border-r border-black px-2 py-1">
                                {navigate ? (
                                  <button
                                    className="text-left font-bold text-black hover:underline"
                                    onClick={() =>
                                      navigate("violator-profile", rec.studentId)
                                    }
                                    style={{
                                      fontFamily: "Arial, Helvetica, sans-serif",
                                      fontSize: "12pt",
                                    }}
                                    type="button"
                                  >
                                    {rec.studentName}
                                  </button>
                                ) : (
                                  rec.studentName
                                )}
                              </td>
                              <td className="border-r border-black px-2 py-1">
                                {student?.college || "CHMSU"} ({student?.section})
                              </td>
                              <td className="border-r border-black px-2 py-1">
                                {rec.offense}
                              </td>
                              <td className="px-2 py-1">
                                {openAppealByViolation.has(rec.id)
                                  ? `On Appeal (${openAppealByViolation.get(rec.id)!.status})`
                                  : rec.sanction || "Pending Sanction"}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* 5. OFFICIAL OSAS SIGN-OFF BLOCK (Arial 12pt) */}
                <div
                  className="mt-7 grid grid-cols-2 gap-8 text-black"
                  style={{
                    fontFamily: "Arial, Helvetica, sans-serif",
                    fontSize: "12pt",
                  }}
                >
                  <div>
                    <p>Prepared and Verified by:</p>
                    <div className="mt-8 border-t border-black pt-1">
                      <p className="font-bold uppercase">{preparedByName}</p>
                      <p>{preparedByTitle}</p>
                    </div>
                  </div>
                  <div>
                    <p>Noted and Approved by:</p>
                    <div className="mt-8 border-t border-black pt-1">
                      <p className="font-bold uppercase">{notedByName}</p>
                      <p>{notedByTitle}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* 6. BOTTOM CHMSU OFFICIAL LETTERHEAD FOOTER */}
              <ChmsuLetterheadFooter />
            </article>
          </div>
        </div>
      ) : activeTab === "analytics" ? (
        /* CHARTS & SUMMARY TAB */
        <div className="animate-screen space-y-5" key="analytics">
          {/* Executive Admin Insights KPI Strip */}
          <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">
                  Repeat Offenders (2+ Cases)
                </span>
                <Repeat className="text-red-600" size={17} />
              </div>
              <p className="mt-2 text-2xl font-bold text-red-700">
                {repeatOffenderStats.repeatCount}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {repeatOffenderStats.repeatRate}% of{" "}
                {repeatOffenderStats.totalViolators} student violator(s)
              </p>
            </div>
            <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">
                  Peak Incident Window
                </span>
                <Clock className="text-amber-600" size={17} />
              </div>
              <p className="mt-2 truncate text-base font-bold text-slate-900">
                {peakTimeSlot ? peakTimeSlot.label.split(" (")[0] : "No Data"}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {peakTimeSlot
                  ? `${peakTimeSlot.total} case(s) · ${peakTimeSlot.label.match(/\(([^)]+)\)/)?.[1] ?? ""}`
                  : "Adjust date or college filters"}
              </p>
            </div>
            <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">
                  Most Affected Year Level
                </span>
                <GraduationCap className="text-blue-600" size={17} />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900">
                {topYearLevel ? topYearLevel.year : "—"}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {topYearLevel
                  ? `${topYearLevel.total} case(s) (${topYearLevel.Major} Major, ${topYearLevel.Minor} Minor)`
                  : "No matching records"}
              </p>
            </div>
            <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">
                  Monthly Trend Span
                </span>
                <TrendingUp className="text-[#0e7a3a]" size={17} />
              </div>
              <p className="mt-2 text-2xl font-bold text-[#0e7a3a]">
                {monthlyTrendData.length} mo
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {monthlyTrendData.length > 0
                  ? `${monthlyTrendData[0].label} – ${monthlyTrendData[monthlyTrendData.length - 1].label}`
                  : "No monthly data in range"}
              </p>
            </div>
          </section>

          {/* Chart 1: Monthly Violation Trend (Full Width) */}
          <ChartCard
            subtitle="Month-by-month volume of Minor and Major violations to spot seasonal campus spikes"
            title="1. Monthly Violation Trend"
          >
            {monthlyTrendData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                No violation records in the selected date range.
              </div>
            ) : (
              <ResponsiveContainer height="100%" width="100%">
                <AreaChart
                  data={monthlyTrendData}
                  margin={{ bottom: 10, left: 0, right: 20, top: 10 }}
                >
                  <defs>
                    <linearGradient id="minorFill" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="5%" stopColor="#eab308" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#eab308" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="majorFill" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="5%" stopColor="#dc2626" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#dc2626" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#f1f5f9" strokeDasharray="3 3" />
                  <XAxis dataKey="label" fontSize={11} tickLine={false} />
                  <YAxis allowDecimals={false} fontSize={11} tickLine={false} />
                  <Tooltip />
                  <Legend iconSize={9} iconType="circle" verticalAlign="bottom" />
                  <Area
                    dataKey="Minor"
                    fill="url(#minorFill)"
                    name="Minor"
                    stroke="#ca8a04"
                    strokeWidth={2}
                    type="monotone"
                  />
                  <Area
                    dataKey="Major"
                    fill="url(#majorFill)"
                    name="Major"
                    stroke="#dc2626"
                    strokeWidth={2}
                    type="monotone"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </ChartCard>

          <section className="grid gap-4 xl:grid-cols-2">
            {/* Chart 2: Violations by College */}
            <ChartCard
              subtitle="Minor and Major violations per college"
              title="2. Violations by College"
            >
              <ResponsiveContainer height="100%" width="100%">
                <BarChart
                  data={collegeData}
                  margin={{ bottom: 10, left: 0, right: 16, top: 10 }}
                >
                  <CartesianGrid stroke="#f1f5f9" strokeDasharray="3 3" />
                  <XAxis dataKey="name" fontSize={11} tickLine={false} />
                  <YAxis allowDecimals={false} fontSize={11} tickLine={false} />
                  <Tooltip />
                  <Legend iconSize={9} iconType="circle" verticalAlign="bottom" />
                  <Bar
                    dataKey="minorCount"
                    fill="#eab308"
                    name="Minor"
                    stackId="severity"
                  />
                  <Bar
                    dataKey="majorCount"
                    fill="#dc2626"
                    name="Major"
                    radius={[4, 4, 0, 0]}
                    stackId="severity"
                  />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            {/* Chart 3: Violations by Year Level */}
            <ChartCard
              subtitle="Distribution of substantiated violations across student year levels"
              title="3. Violations by Year Level"
            >
              <ResponsiveContainer height="100%" width="100%">
                <BarChart
                  data={yearLevelData}
                  margin={{ bottom: 10, left: 0, right: 16, top: 10 }}
                >
                  <CartesianGrid stroke="#f1f5f9" strokeDasharray="3 3" />
                  <XAxis
                    dataKey="year"
                    fontSize={11}
                    interval={0}
                    tickLine={false}
                  />
                  <YAxis allowDecimals={false} fontSize={11} tickLine={false} />
                  <Tooltip />
                  <Legend iconSize={9} iconType="circle" verticalAlign="bottom" />
                  <Bar
                    dataKey="Minor"
                    fill="#eab308"
                    name="Minor"
                    stackId="year"
                  />
                  <Bar
                    dataKey="Major"
                    fill="#dc2626"
                    name="Major"
                    radius={[4, 4, 0, 0]}
                    stackId="year"
                  />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            {/* Chart 4: Peak Incident Time of Day */}
            <ChartCard
              subtitle="When campus violations occur most frequently to guide OSAS and guard patrols"
              title="4. Peak Incident Time of Day"
            >
              <ResponsiveContainer height="100%" width="100%">
                <BarChart
                  data={timeOfDayData}
                  margin={{ bottom: 10, left: 0, right: 16, top: 10 }}
                >
                  <CartesianGrid stroke="#f1f5f9" strokeDasharray="3 3" />
                  <XAxis
                    dataKey="label"
                    fontSize={10}
                    interval={0}
                    tickLine={false}
                  />
                  <YAxis allowDecimals={false} fontSize={11} tickLine={false} />
                  <Tooltip />
                  <Legend iconSize={9} iconType="circle" verticalAlign="bottom" />
                  <Bar
                    dataKey="Minor"
                    fill="#0284c7"
                    name="Minor"
                    stackId="time"
                  />
                  <Bar
                    dataKey="Major"
                    fill="#dc2626"
                    name="Major"
                    radius={[4, 4, 0, 0]}
                    stackId="time"
                  />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            {/* Chart 5: Most Common Offenses */}
            <ChartCard
              subtitle="Most frequently recorded student offenses"
              title="5. Most Common Offenses"
            >
              <ResponsiveContainer height="100%" width="100%">
                <BarChart
                  data={offenseRankingData}
                  layout="vertical"
                  margin={{ bottom: 4, left: 8, right: 20, top: 4 }}
                >
                  <CartesianGrid
                    horizontal={false}
                    stroke="#f1f5f9"
                    strokeDasharray="3 3"
                  />
                  <XAxis
                    allowDecimals={false}
                    fontSize={10}
                    tickLine={false}
                    type="number"
                  />
                  <YAxis
                    dataKey="name"
                    fontSize={10}
                    tickFormatter={(v: string) =>
                      v.length > 25 ? `${v.slice(0, 24)}…` : v
                    }
                    tickLine={false}
                    type="category"
                    width={155}
                  />
                  <Tooltip />
                  <Bar
                    dataKey="count"
                    fill="#1326c8"
                    name="Recorded Cases"
                    radius={[0, 4, 4, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            {/* Chart 6: Violations by Location */}
            <ChartCard
              subtitle="Number of incidents recorded per campus building or area"
              title="6. Violations by Location"
            >
              <ResponsiveContainer height="100%" width="100%">
                <BarChart
                  data={locationData}
                  layout="vertical"
                  margin={{ bottom: 4, left: 8, right: 20, top: 4 }}
                >
                  <CartesianGrid
                    horizontal={false}
                    stroke="#f1f5f9"
                    strokeDasharray="3 3"
                  />
                  <XAxis
                    allowDecimals={false}
                    fontSize={10}
                    tickLine={false}
                    type="number"
                  />
                  <YAxis
                    dataKey="name"
                    fontSize={10}
                    tickFormatter={(v: string) =>
                      v.length > 23 ? `${v.slice(0, 22)}…` : v
                    }
                    tickLine={false}
                    type="category"
                    width={150}
                  />
                  <Tooltip />
                  <Bar
                    dataKey="visibleCount"
                    fill="#0e7a3a"
                    name="Incidents"
                    radius={[0, 4, 4, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            {/* Chart 7: Sanctions Status (Horizontal bar so labels never overlap) */}
            <ChartCard
              subtitle="Completed sanctions compared to pending sanctions"
              title="7. Sanctions Status"
            >
              {sanctionEffectivenessData.length === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-slate-400">
                  No sanction records in the selected filter range.
                </div>
              ) : (
                <ResponsiveContainer height="100%" width="100%">
                  <BarChart
                    data={sanctionEffectivenessData}
                    layout="vertical"
                    margin={{ bottom: 6, left: 8, right: 20, top: 6 }}
                  >
                    <CartesianGrid
                      horizontal={false}
                      stroke="#f1f5f9"
                      strokeDasharray="3 3"
                    />
                    <XAxis
                      allowDecimals={false}
                      fontSize={10}
                      tickLine={false}
                      type="number"
                    />
                    <YAxis
                      dataKey="name"
                      fontSize={10}
                      tickFormatter={(v: string) =>
                        v.length > 22 ? `${v.slice(0, 21)}…` : v
                      }
                      tickLine={false}
                      type="category"
                      width={150}
                    />
                    <Tooltip />
                    <Legend iconSize={9} iconType="circle" verticalAlign="bottom" />
                    <Bar
                      dataKey="Completed"
                      fill="#0e7a3a"
                      name="Cleared"
                      stackId="sanction"
                    />
                    <Bar
                      dataKey="Outstanding"
                      fill="#d97706"
                      name="Pending"
                      radius={[0, 4, 4, 0]}
                      stackId="sanction"
                    />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </ChartCard>
          </section>

          {/* Repeat Offenders Watchlist Table */}
          <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Repeat Offenders Summary (2+ Substantiated Cases)
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Students with multiple substantiated violations in the selected
                  filter range (dismissed appeals excluded).
                </p>
              </div>
              <span className="rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-bold text-red-700">
                {repeatOffenderStats.repeatCount} Repeat Offender
                {repeatOffenderStats.repeatCount === 1 ? "" : "s"} (
                {repeatOffenderStats.repeatRate}%)
              </span>
            </div>
            <div className="mt-4 overflow-x-auto rounded-xl border border-gray-200">
              <table className="w-full min-w-[700px] text-xs">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50 text-left font-semibold text-slate-800">
                    <th className="px-4 py-3">Student &amp; 8-Digit ID</th>
                    <th className="px-3 py-3">College &amp; Year</th>
                    <th className="px-3 py-3 text-center">Total Cases</th>
                    <th className="px-3 py-3 text-center">Minor / Major</th>
                    <th className="px-3 py-3">Latest Offense</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {repeatOffenderStats.repeatList.length === 0 ? (
                    <tr>
                      <td
                        className="px-4 py-8 text-center text-slate-400"
                        colSpan={6}
                      >
                        No repeat offenders found for the selected filters.
                      </td>
                    </tr>
                  ) : (
                    repeatOffenderStats.repeatList.map((item) => (
                      <tr className="hover:bg-gray-50" key={item.studentId}>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">
                            {item.name}
                          </p>
                          <span className="font-mono text-[11px] font-semibold text-slate-500">
                            ID: {item.studentNo}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-slate-700">
                          <span className="mr-1.5 inline-block rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-[#0e7a3a]">
                            {item.college}
                          </span>
                          <span>
                            {item.year} · {item.section}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-center">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              item.total >= 3
                                ? "badge-uncleared"
                                : "badge-major"
                            }`}
                          >
                            {item.total} Offenses
                          </span>
                          {item.pendingCount > 0 && (
                            <span className="mt-0.5 block text-[10px] font-semibold text-amber-700">
                              {item.pendingCount} pending
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-center font-mono">
                          <span className="text-amber-700">
                            {item.minorCount} Minor
                          </span>{" "}
                          ·{" "}
                          <span className="font-semibold text-red-700">
                            {item.majorCount} Major
                          </span>
                        </td>
                        <td className="max-w-[220px] px-3 py-3 text-slate-700">
                          <p className="truncate font-medium">
                            {item.latestOffense}
                          </p>
                          <p className="text-[10px] text-slate-400">
                            {item.latestDate}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {navigate && (
                            <button
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#0e7a3a] px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#095929] active:scale-[0.98]"
                              onClick={() =>
                                navigate("violator-profile", item.studentId)
                              }
                              type="button"
                            >
                              View Profile <ArrowRight size={12} />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Summary by College Card */}
          <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-2xs">
            <h3 className="text-sm font-semibold text-slate-900">
              Summary by College
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Breakdown of violations and clearance rate per college.
            </p>
            <div className="mt-4 overflow-x-auto rounded-xl border border-gray-200">
              <table className="w-full min-w-[660px] text-xs">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50 text-left font-semibold text-slate-800">
                    <th className="px-4 py-3">College</th>
                    <th className="px-3 py-3 text-center">Minor</th>
                    <th className="px-3 py-3 text-center">Major</th>
                    <th className="px-3 py-3 text-center">Cleared</th>
                    <th className="px-3 py-3 text-center">Active Hold</th>
                    <th className="px-3 py-3 text-right">Resolution Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {collegeData.map((c) => {
                    const rate =
                      c.count > 0
                        ? `${Math.round((c.clearedCount / c.count) * 100)}%`
                        : "—";
                    return (
                      <tr className="hover:bg-gray-50" key={c.name}>
                        <td className="px-4 py-3">
                          <span
                            className="mr-2 inline-block rounded px-2 py-0.5 font-mono text-[11px] font-bold text-white"
                            style={{
                              backgroundColor:
                                collegeColors[c.name as TalisayCollege],
                            }}
                          >
                            {c.name}
                          </span>
                          <span className="font-medium text-slate-800">
                            {c.fullName}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-center font-mono">
                          {c.minorCount}
                        </td>
                        <td className="px-3 py-3 text-center font-mono">
                          {c.majorCount}
                        </td>
                        <td className="px-3 py-3 text-center font-mono font-semibold text-[#0e7a3a]">
                          {c.clearedCount}
                        </td>
                        <td className="px-3 py-3 text-center font-mono font-semibold text-red-700">
                          {c.holdCount}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span
                            className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                              c.count > 0
                                ? "badge-cleared"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {rate}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      ) : (
        /* INTERACTIVE CLEARANCE WITHHOLDING AUDIT TAB */
        <section className="animate-screen overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xs" key="clearance">
          <div className="flex flex-col justify-between gap-3 border-b border-gray-100 p-5 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Disciplinary Clearance Withholding Audit
              </h3>
              <p className="text-xs text-slate-500">
                Searchable list of students with active sanctions holding graduation, enrollment, or transcript release.
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                size={14}
              />
              <input
                className="field py-1.5 pl-9 pr-3 text-xs"
                onChange={(e) => {
                  setClearanceSearch(e.target.value);
                  setClearancePage(1);
                }}
                placeholder="Search by 8-Digit ID, Name, or College..."
                type="search"
                value={clearanceSearch}
              />
            </div>
          </div>

          <div className="overflow-x-auto p-4">
            <table className="w-full min-w-[700px] text-xs">
              <thead>
                <tr className="border-b border-gray-100 text-left font-semibold text-slate-800">
                  <th className="px-3 py-3">8-Digit Student ID</th>
                  <th className="px-3 py-3">Student Name</th>
                  <th className="px-3 py-3">College & Program</th>
                  <th className="px-3 py-3">Infraction</th>
                  <th className="px-3 py-3">Prescribed Sanction</th>
                  <th className="px-3 py-3 text-right">Clearance Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {paginatedUncleared.length === 0 ? (
                  <tr>
                    <td
                      className="py-8 text-center text-xs text-slate-400"
                      colSpan={6}
                    >
                      No uncleared students match your filter criteria.
                    </td>
                  </tr>
                ) : (
                  paginatedUncleared.map((rec) => {
                    const student =
                      studentMap.get(rec.studentId) ||
                      studentMap.get(rec.studentNo);
                    return (
                      <tr className="hover:bg-gray-50" key={rec.id}>
                        <td className="px-3 py-3.5">
                          <span className="rounded border border-gray-200 bg-gray-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-800">
                            {rec.studentNo}
                          </span>
                        </td>
                        <td className="px-3 py-3.5 font-semibold text-slate-800">
                          {navigate ? (
                            <button
                              className="text-left font-semibold text-slate-800 hover:text-[#0e7a3a] hover:underline"
                              onClick={() =>
                                navigate("violator-profile", rec.studentId)
                              }
                              type="button"
                            >
                              {rec.studentName}
                            </button>
                          ) : (
                            rec.studentName
                          )}
                        </td>
                        <td className="px-3 py-3.5 text-slate-600">
                          <span className="font-semibold text-slate-800">
                            {student?.college || "CHMSU"}
                          </span>{" "}
                          · {student?.course || "Undergraduate"}
                        </td>
                        <td className="px-3 py-3.5">
                          <span className="font-medium text-slate-700">
                            {rec.offense}
                          </span>
                          <span className="block text-[11px] text-slate-400">
                            {rec.date} · {rec.location}
                          </span>
                        </td>
                        <td className="px-3 py-3.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="badge-minor rounded-full px-2.5 py-0.5 text-[11px] font-medium">
                              {rec.sanction || "Pending Sanction"}
                            </span>
                            {openAppealByViolation.has(rec.id) && (
                              <span className="rounded-full border border-purple-200 bg-purple-50 px-2 py-0.5 text-[10px] font-semibold text-purple-800">
                                On Appeal ·{" "}
                                {openAppealByViolation.get(rec.id)!.status ===
                                "Referred to Legal Office"
                                  ? "Legal Office"
                                  : openAppealByViolation.get(rec.id)!.status}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-3.5 text-right">
                          <span className="badge-uncleared inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
                            <AlertTriangle size={11} /> Uncleared (Hold)
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {searchedUncleared.length > PAGE_SIZE && (
            <div className="flex items-center justify-between border-t border-gray-100 px-5 py-3 text-xs text-slate-600">
              <span>
                Showing {(safeClearancePage - 1) * PAGE_SIZE + 1}–
                {Math.min(safeClearancePage * PAGE_SIZE, searchedUncleared.length)}{" "}
                of {searchedUncleared.length} uncleared case(s)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1 font-medium hover:bg-gray-50 disabled:opacity-40"
                  disabled={safeClearancePage <= 1}
                  onClick={() => setClearancePage((p) => Math.max(1, p - 1))}
                  type="button"
                >
                  <ChevronLeft size={14} /> Prev
                </button>
                <span className="px-2 font-semibold">
                  Page {safeClearancePage} / {clearanceTotalPages}
                </span>
                <button
                  className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1 font-medium hover:bg-gray-50 disabled:opacity-40"
                  disabled={safeClearancePage >= clearanceTotalPages}
                  onClick={() =>
                    setClearancePage((p) =>
                      Math.min(clearanceTotalPages, p + 1),
                    )
                  }
                  type="button"
                >
                  Next <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

function Filter({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium text-slate-700">
        {label}
      </span>
      {children}
    </label>
  );
}

function ChartCard({
  title,
  subtitle = "CHMSU Talisay Main Campus aggregate telemetry",
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <article className="min-w-0 overflow-hidden rounded-2xl border border-gray-200 bg-white p-5 shadow-2xs">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
        <Building2 className="text-[#0e7a3a]" size={15} />
        {title}
      </h3>
      <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
      <div className="mt-4 h-72 min-w-0">{children}</div>
    </article>
  );
}
