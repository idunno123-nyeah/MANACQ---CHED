import { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileWarning,
  Repeat,
  Scale,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import {
  getViolationStatus,
  isDismissedOnAppeal,
  type Appeal,
  type Screen,
  type Student,
  type Violation,
} from "./mock-data";

interface DashboardProps {
  navigate: (screen: Screen, studentId?: string) => void;
  records: Violation[];
  students?: Student[];
  appeals?: Appeal[];
}

type DashboardViewFilter =
  | "all"
  | "pending_review"
  | "open_appeals"
  | "ongoing_sanctions"
  | "repeat_violators";

const categoryBadgeStyles = {
  Minor: "badge-minor",
  Major: "badge-major",
};

const PAGE_SIZE = 10;

function getDaysSince(dateStr: string): number {
  const parsed = new Date(`${dateStr.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return 0;
  return Math.max(0, Math.floor((Date.now() - parsed.getTime()) / 86400000));
}

export function Dashboard({
  navigate,
  records,
  students = [],
  appeals = [],
}: DashboardProps) {
  const [stageFilter, setStageFilter] = useState<DashboardViewFilter>("all");
  const [page, setPage] = useState(1);
  const workspaceRef = useRef<HTMLDivElement | null>(null);

  const selectCardFilter = (next: Exclude<DashboardViewFilter, "all">) => {
    setStageFilter((current) => (current === next ? "all" : next));
    setPage(1);
    setTimeout(() => {
      workspaceRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }, 40);
  };

  const studentMap = useMemo(() => {
    const map = new Map<string, Student>();
    for (const s of students) {
      map.set(s.id, s);
      map.set(s.studentId, s);
    }
    return map;
  }, [students]);

  const activeRecords = useMemo(
    () =>
      records.filter(
        (violation) => getViolationStatus(violation) !== "deleted",
      ),
    [records],
  );

  const unresolvedRecords = useMemo(
    () => activeRecords.filter((r) => getViolationStatus(r) === "pending"),
    [activeRecords],
  );

  // Open appeals map (violationId -> Appeal) — includes Arbitration & Legal Office referral stages
  const openAppealsByViolation = useMemo(() => {
    const map = new Map<string, Appeal>();
    for (const appeal of appeals) {
      if (appeal.status !== "Decided") {
        map.set(appeal.violationId, appeal);
      }
    }
    return map;
  }, [appeals]);

  // Unified stage classification so card numbers and table counts match 100%
  const classifyRecordStage = (
    rec: Violation,
  ): "open_appeals" | "pending_review" | "ongoing_sanctions" => {
    if (openAppealsByViolation.has(rec.id)) return "open_appeals";
    if (!rec.sanction) return "pending_review";
    return "ongoing_sanctions";
  };

  const pendingReviewRecords = useMemo(
    () =>
      unresolvedRecords.filter(
        (r) => classifyRecordStage(r) === "pending_review",
      ),
    [unresolvedRecords, openAppealsByViolation],
  );

  const underAppealRecords = useMemo(
    () =>
      unresolvedRecords.filter(
        (r) => classifyRecordStage(r) === "open_appeals",
      ),
    [unresolvedRecords, openAppealsByViolation],
  );

  const ongoingSanctionRecords = useMemo(
    () =>
      unresolvedRecords.filter(
        (r) => classifyRecordStage(r) === "ongoing_sanctions",
      ),
    [unresolvedRecords, openAppealsByViolation],
  );

  // Repeat Violators (Students with 2+ recorded violations)
  const recidivistStudents = useMemo(() => {
    const countsByStudent = new Map<
      string,
      {
        student: Student;
        totalCount: number;
        pendingCount: number;
        latestOffense: string;
        highestSeverity: "Minor" | "Major";
      }
    >();

    const severityRank = { Minor: 1, Major: 2 };

    for (const rec of activeRecords) {
      if (isDismissedOnAppeal(rec)) continue;
      const student =
        studentMap.get(rec.studentId) || studentMap.get(rec.studentNo);
      if (!student) continue;
      const existing = countsByStudent.get(student.id);
      const isPending = getViolationStatus(rec) === "pending";
      if (!existing) {
        countsByStudent.set(student.id, {
          student,
          totalCount: 1,
          pendingCount: isPending ? 1 : 0,
          latestOffense: rec.offense,
          highestSeverity: rec.offenseCategory,
        });
      } else {
        existing.totalCount += 1;
        if (isPending) existing.pendingCount += 1;
        if (
          severityRank[rec.offenseCategory] >
          severityRank[existing.highestSeverity]
        ) {
          existing.highestSeverity = rec.offenseCategory;
        }
      }
    }

    return [...countsByStudent.values()]
      .filter((item) => item.totalCount >= 2)
      .sort(
        (a, b) =>
          b.pendingCount - a.pendingCount || b.totalCount - a.totalCount,
      );
  }, [activeRecords, studentMap]);

  // Filtered table items matching the clicked card
  const triageQueue = useMemo(() => {
    if (stageFilter === "repeat_violators") return [];

    const filteredQueue =
      stageFilter === "all"
        ? unresolvedRecords
        : unresolvedRecords.filter(
            (rec) => classifyRecordStage(rec) === stageFilter,
          );

    const severityWeight = { Major: 2, Minor: 1 };
    const stageWeight = {
      open_appeals: 3,
      pending_review: 2,
      ongoing_sanctions: 1,
    };

    return [...filteredQueue].sort((a, b) => {
      const stageA = classifyRecordStage(a);
      const stageB = classifyRecordStage(b);
      if (stageWeight[stageB] !== stageWeight[stageA]) {
        return stageWeight[stageB] - stageWeight[stageA];
      }
      if (
        severityWeight[b.offenseCategory] !== severityWeight[a.offenseCategory]
      ) {
        return (
          severityWeight[b.offenseCategory] - severityWeight[a.offenseCategory]
        );
      }
      return new Date(b.date).getTime() - new Date(a.date).getTime();
    });
  }, [unresolvedRecords, openAppealsByViolation, stageFilter]);

  const totalItems =
    stageFilter === "repeat_violators"
      ? recidivistStudents.length
      : triageQueue.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedRecidivists = recidivistStudents.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );
  const paginatedTriageQueue = triageQueue.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );

  const activeFilterMeta = {
    all: {
      title: "All Pending Cases",
      subtitle:
        "Violations waiting for a sanction, appeal decision, or completion check.",
      badge: "All Stages",
      badgeClass: "bg-slate-100 text-slate-700 border border-slate-200",
      total: unresolvedRecords.length,
    },
    pending_review: {
      title: "Pending Review",
      subtitle: "Newly recorded violations that need a sanction assigned.",
      badge: "Filtered: Pending Review",
      badgeClass: "badge-minor",
      total: pendingReviewRecords.length,
    },
    open_appeals: {
      title: "Open Appeals",
      subtitle: "Contested violations waiting for an OSAS appeal decision.",
      badge: "Filtered: Open Appeals",
      badgeClass: "bg-sky-50 text-sky-800 border border-sky-300",
      total: underAppealRecords.length,
    },
    ongoing_sanctions: {
      title: "Ongoing Sanctions",
      subtitle:
        "Cases with assigned counseling or community service waiting for completion verification.",
      badge: "Filtered: Ongoing Sanctions",
      badgeClass: "badge-cleared",
      total: ongoingSanctionRecords.length,
    },
    repeat_violators: {
      title: "Repeat Violators",
      subtitle:
        "Students with 2 or more recorded violations requiring guidance or Disciplinary Board escalation.",
      badge: "Filtered: Repeat Violators",
      badgeClass: "badge-uncleared",
      total: recidivistStudents.length,
    },
  }[stageFilter];

  return (
    <div className="space-y-5">
      {/* Page Title */}
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Dashboard</h2>
          <p className="text-xs text-slate-500">
            Track pending violations, student appeals, ongoing sanctions, and
            repeat violators.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            className="rounded-lg bg-[#0e7a3a] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#095929]"
            onClick={() => navigate("violation-entry")}
            type="button"
          >
            + Record Violation
          </button>
          <button
            className="rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-gray-50"
            onClick={() => navigate("appeals")}
            type="button"
          >
            Appeals ({underAppealRecords.length})
          </button>
        </div>
      </div>

      {/* 1. Interactive Overview Cards (All 4 cards clickable & directly switch the table below) */}
      <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-2xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Overview</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Click any of the 4 cards below to view those cases in the table.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {stageFilter !== "all" && (
              <button
                className="rounded-full border border-gray-300 bg-white px-3 py-0.5 text-[11px] font-semibold text-slate-700 transition hover:bg-gray-50"
                onClick={() => setStageFilter("all")}
                type="button"
              >
                Show All Pending ({unresolvedRecords.length})
              </button>
            )}
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-0.5 text-[11px] font-semibold text-[#0e7a3a]">
              Talisay Main Campus
            </span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {/* Card 1: Pending Review */}
          <button
            aria-pressed={stageFilter === "pending_review"}
            className={`interactive-card animate-card stagger-1 group flex flex-col justify-between rounded-xl border p-4 text-left ${
              stageFilter === "pending_review"
                ? "border-[#c2851a] bg-[#f7f0e4] ring-2 ring-[#c2851a]/25"
                : "border-gray-200 bg-[#f8faf9] hover:border-[#c2851a]/60 hover:bg-[#f7f0e4]/40"
            }`}
            onClick={() => selectCardFilter("pending_review")}
            type="button"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#b4690e]">
                Pending Review
              </span>
              <FileWarning className="text-[#c2851a] transition-transform duration-200 group-hover:scale-110" size={16} />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold text-slate-900">
              {pendingReviewRecords.length}
            </p>
            <div className="mt-1.5 flex items-center justify-between text-[11px]">
              <span className="text-slate-600">Needs sanction assignment</span>
              <span className="font-semibold text-[#b4690e] transition-transform duration-200 group-hover:translate-x-0.5">
                {stageFilter === "pending_review" ? "Active ✓" : "View →"}
              </span>
            </div>
          </button>

          {/* Card 2: Open Appeals */}
          <button
            aria-pressed={stageFilter === "open_appeals"}
            className={`interactive-card animate-card stagger-2 group flex flex-col justify-between rounded-xl border p-4 text-left ${
              stageFilter === "open_appeals"
                ? "border-sky-600 bg-sky-50 ring-2 ring-sky-600/25"
                : "border-gray-200 bg-[#f8faf9] hover:border-sky-400 hover:bg-sky-50/40"
            }`}
            onClick={() => selectCardFilter("open_appeals")}
            type="button"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-sky-800">
                Open Appeals
              </span>
              <Scale className="text-sky-700 transition-transform duration-200 group-hover:scale-110" size={16} />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold text-slate-900">
              {underAppealRecords.length}
            </p>
            <div className="mt-1.5 flex items-center justify-between text-[11px]">
              <span className="text-slate-600">Waiting for OSAS decision</span>
              <span className="font-semibold text-sky-700 transition-transform duration-200 group-hover:translate-x-0.5">
                {stageFilter === "open_appeals" ? "Active ✓" : "View →"}
              </span>
            </div>
          </button>

          {/* Card 3: Ongoing Sanctions */}
          <button
            aria-pressed={stageFilter === "ongoing_sanctions"}
            className={`interactive-card animate-card stagger-3 group flex flex-col justify-between rounded-xl border p-4 text-left ${
              stageFilter === "ongoing_sanctions"
                ? "border-[#0e7a3a] bg-emerald-50 ring-2 ring-[#0e7a3a]/25"
                : "border-gray-200 bg-[#f8faf9] hover:border-[#0e7a3a]/60 hover:bg-emerald-50/40"
            }`}
            onClick={() => selectCardFilter("ongoing_sanctions")}
            type="button"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#0e7a3a]">
                Ongoing Sanctions
              </span>
              <Clock className="text-[#0e7a3a] transition-transform duration-200 group-hover:scale-110" size={16} />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold text-slate-900">
              {ongoingSanctionRecords.length}
            </p>
            <div className="mt-1.5 flex items-center justify-between text-[11px]">
              <span className="text-slate-600">
                Counseling or community service
              </span>
              <span className="font-semibold text-[#0e7a3a] transition-transform duration-200 group-hover:translate-x-0.5">
                {stageFilter === "ongoing_sanctions" ? "Active ✓" : "View →"}
              </span>
            </div>
          </button>

          {/* Card 4: Repeat Violators (Now fully clickable!) */}
          <button
            aria-pressed={stageFilter === "repeat_violators"}
            className={`interactive-card animate-card stagger-4 group flex flex-col justify-between rounded-xl border p-4 text-left ${
              stageFilter === "repeat_violators"
                ? "border-red-600 bg-red-50 ring-2 ring-red-600/25"
                : "border-red-200/80 bg-red-50/30 hover:border-red-400 hover:bg-red-50/70"
            }`}
            onClick={() => selectCardFilter("repeat_violators")}
            type="button"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-red-800">
                Repeat Violators
              </span>
              <Repeat className="text-red-600 transition-transform duration-200 group-hover:scale-110" size={16} />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold text-red-700">
              {recidivistStudents.length}
            </p>
            <div className="mt-1.5 flex items-center justify-between text-[11px]">
              <span className="text-red-700/80">Students with 2+ violations</span>
              <span className="font-semibold text-red-700 transition-transform duration-200 group-hover:translate-x-0.5">
                {stageFilter === "repeat_violators" ? "Active ✓" : "View →"}
              </span>
            </div>
          </button>
        </div>
      </section>

      {/* 2. Dynamic Workspace Directly Below Cards */}
      <section
        className="grid grid-cols-1 gap-5 xl:grid-cols-3"
        ref={workspaceRef}
      >
        {/* Left 2/3: Dynamic Filtered Table */}
        <article className="min-w-0 rounded-2xl border border-gray-200 bg-white p-6 shadow-2xs xl:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  {activeFilterMeta.title}
                </h3>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${activeFilterMeta.badgeClass}`}
                >
                  {activeFilterMeta.badge} ({activeFilterMeta.total})
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                {activeFilterMeta.subtitle}
              </p>
            </div>
            <div className="flex items-center gap-3">
              {stageFilter !== "all" && (
                <button
                  className="text-xs font-semibold text-slate-600 hover:text-slate-900 hover:underline"
                  onClick={() => setStageFilter("all")}
                  type="button"
                >
                  Reset Filter
                </button>
              )}
              <button
                className="text-xs font-semibold text-[#0e7a3a] hover:underline"
                onClick={() => navigate("violation-records")}
                type="button"
              >
                View All Records →
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-4">
            <div className="mb-3 flex items-center justify-between">
              <h4 className="text-xs font-semibold text-slate-900">
                {stageFilter === "repeat_violators"
                  ? "Students with 2+ Recorded Offenses"
                  : "Cases Requiring Action"}
              </h4>
              <span className="font-mono text-xs font-semibold text-slate-700">
                Total: {activeFilterMeta.total}
              </span>
            </div>

            {stageFilter === "repeat_violators" ? (
              /* REPEAT VIOLATORS TABLE / CARDS WHEN 4TH CARD IS CLICKED */
              <div className="animate-screen" key={stageFilter}>
                <div className="space-y-2.5 md:hidden">
                  {paginatedRecidivists.map((item) => {
                    const escalationLabel =
                      item.highestSeverity === "Major" || item.totalCount >= 3
                        ? "SGDT Hearing / Suspension"
                        : "2-Day Suspension (Minor)";
                    return (
                      <div
                        className="rounded-xl border border-gray-200 bg-[#f8faf9] p-3.5 text-xs"
                        key={item.student.id}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-semibold text-slate-900">
                              {item.student.name}
                            </p>
                            <p className="mt-0.5 font-mono text-[11px] text-slate-600">
                              ID: {item.student.studentId} ·{" "}
                              {item.student.college} ({item.student.section})
                            </p>
                          </div>
                          <span className="badge-uncleared rounded-full px-2.5 py-0.5 text-[10px] font-bold">
                            {item.totalCount} Offenses
                          </span>
                        </div>
                        <p className="mt-2 text-[11px] text-slate-600">
                          Escalation: <strong>{escalationLabel}</strong>
                        </p>
                        <div className="mt-3 flex items-center justify-between border-t border-gray-200/80 pt-2.5">
                          {item.pendingCount > 0 ? (
                            <span className="font-semibold text-red-700">
                              {item.pendingCount} Unresolved
                            </span>
                          ) : (
                            <span className="font-semibold text-[#0e7a3a]">
                              Sanctions Met
                            </span>
                          )}
                          <button
                            className="inline-flex items-center gap-1 rounded-lg bg-[#0e7a3a] px-2.5 py-1 text-xs font-semibold text-white"
                            onClick={() =>
                              navigate("violator-profile", item.student.id)
                            }
                            type="button"
                          >
                            View Profile <ArrowRight size={12} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[640px] text-xs">
                    <thead>
                      <tr className="border-b border-gray-100 text-left font-semibold text-slate-800">
                        <th className="px-3 py-3">Student</th>
                        <th className="px-3 py-3">Total Offenses</th>
                        <th className="px-3 py-3">Required Escalation</th>
                        <th className="px-3 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {paginatedRecidivists.map((item) => {
                        const escalationLabel =
                          item.highestSeverity === "Major" ||
                          item.totalCount >= 3
                            ? "SGDT Hearing / Suspension"
                            : "2-Day Suspension (Minor)";
                        return (
                          <tr
                            className="transition hover:bg-gray-50/80"
                            key={item.student.id}
                          >
                            <td className="px-3 py-3.5">
                              <p className="font-semibold text-slate-900">
                                {item.student.name}
                              </p>
                              <div className="mt-0.5 flex items-center gap-1.5">
                                <span className="font-mono text-[11px] font-semibold text-slate-600">
                                  {item.student.studentId}
                                </span>
                                <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#0e7a3a]">
                                  {item.student.college}
                                </span>
                                <span className="text-[11px] text-slate-500">
                                  {item.student.section}
                                </span>
                              </div>
                            </td>
                            <td className="px-3 py-3.5">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                  item.totalCount >= 3
                                    ? "badge-uncleared"
                                    : "badge-major"
                                }`}
                              >
                                {item.totalCount} Offenses
                              </span>
                              <span className="ml-2 text-[11px] text-slate-500">
                                ({item.pendingCount} unresolved)
                              </span>
                            </td>
                            <td className="px-3 py-3.5 font-medium text-slate-800">
                              {escalationLabel}
                            </td>
                            <td className="px-3 py-3.5 text-right">
                              <button
                                className="inline-flex items-center gap-1 rounded-lg bg-[#0e7a3a] px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-[#095929]"
                                onClick={() =>
                                  navigate("violator-profile", item.student.id)
                                }
                                type="button"
                              >
                                View Profile <ArrowRight size={12} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              /* PENDING CASES TABLE / CARDS (ALL, PENDING REVIEW, OPEN APPEALS, ONGOING SANCTIONS) */
              <div className="animate-screen" key={stageFilter}>
                {/* Mobile Web Card Stack (< 768px) */}
                <div className="space-y-2.5 md:hidden">
                  {paginatedTriageQueue.length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-400">
                      No pending cases in this category.
                    </p>
                  ) : (
                    paginatedTriageQueue.map((violation) => {
                      const student =
                        studentMap.get(violation.studentId) ||
                        studentMap.get(violation.studentNo);
                      const openAppeal = openAppealsByViolation.get(
                        violation.id,
                      );
                      const ageDays = getDaysSince(
                        openAppeal ? openAppeal.submittedAt : violation.date,
                      );
                      const isOverdue =
                        (openAppeal || !violation.sanction) && ageDays > 3;
                      return (
                        <div
                          className="rounded-xl border border-gray-200 bg-[#f8faf9] p-3.5 text-xs"
                          key={violation.id}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-semibold text-slate-900">
                                {violation.studentName}
                              </p>
                              <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                                <span className="font-mono text-[11px] font-semibold text-slate-600">
                                  ID: {violation.studentNo}
                                </span>
                                {student && (
                                  <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#0e7a3a]">
                                    {student.college}
                                  </span>
                                )}
                              </div>
                            </div>
                            <span
                              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${categoryBadgeStyles[violation.offenseCategory]}`}
                            >
                              {violation.offenseCategory}
                            </span>
                          </div>

                          <p className="mt-2 font-medium text-slate-800">
                            {violation.offense}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {violation.location} · {violation.date}
                          </p>
                          {isOverdue && (
                            <span className="mt-1.5 inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-700">
                              <AlertTriangle size={10} /> Overdue Review (
                              {ageDays}d)
                            </span>
                          )}

                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-gray-200/80 pt-2.5">
                            {openAppeal ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-purple-200 bg-purple-50 px-2.5 py-0.5 text-[11px] font-medium text-purple-800">
                                <Scale size={11} /> On Appeal · {openAppeal.status}
                              </span>
                            ) : !violation.sanction ? (
                              <span className="badge-minor inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium">
                                <FileWarning size={11} /> Awaiting Sanction
                              </span>
                            ) : (
                              <span className="badge-pending inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium">
                                <Clock size={11} /> {violation.sanction}
                              </span>
                            )}

                            {openAppeal ? (
                              <button
                                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-purple-700 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-purple-800 active:scale-[0.98]"
                                onClick={() => navigate("appeals")}
                                type="button"
                              >
                                Review Appeal <ArrowRight size={12} />
                              </button>
                            ) : !violation.sanction ? (
                              <button
                                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-amber-700 active:scale-[0.98]"
                                onClick={() =>
                                  navigate(
                                    "violator-profile",
                                    violation.studentId,
                                  )
                                }
                                type="button"
                              >
                                Assign Sanction <ArrowRight size={12} />
                              </button>
                            ) : (
                              <button
                                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#0e7a3a] px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#095929] active:scale-[0.98]"
                                onClick={() =>
                                  navigate(
                                    "violator-profile",
                                    violation.studentId,
                                  )
                                }
                                type="button"
                              >
                                <UserCheck size={12} /> Verify Completion
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Desktop & Tablet Table (>= 768px) */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[660px] text-xs">
                    <thead>
                      <tr className="border-b border-gray-100 text-left font-semibold text-slate-800">
                        <th className="px-3 py-3">Student</th>
                        <th className="px-3 py-3">Offense &amp; Location</th>
                        <th className="px-3 py-3">Status</th>
                        <th className="px-3 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {paginatedTriageQueue.length === 0 ? (
                        <tr>
                          <td
                            className="py-8 text-center text-slate-400"
                            colSpan={4}
                          >
                            No pending cases in this category.
                          </td>
                        </tr>
                      ) : (
                        paginatedTriageQueue.map((violation) => {
                          const student =
                            studentMap.get(violation.studentId) ||
                            studentMap.get(violation.studentNo);
                          const openAppeal = openAppealsByViolation.get(
                            violation.id,
                          );
                          const ageDays = getDaysSince(
                            openAppeal
                              ? openAppeal.submittedAt
                              : violation.date,
                          );
                          const isOverdue =
                            (openAppeal || !violation.sanction) && ageDays > 3;

                          return (
                            <tr
                              className="transition hover:bg-gray-50/80"
                              key={violation.id}
                            >
                              <td className="px-3 py-3.5">
                                <p className="font-semibold text-slate-900">
                                  {violation.studentName}
                                </p>
                                <div className="mt-0.5 flex items-center gap-1.5">
                                  <span className="font-mono text-[11px] font-semibold text-slate-600">
                                    {violation.studentNo}
                                  </span>
                                  {student && (
                                    <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#0e7a3a]">
                                      {student.college}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-3 py-3.5">
                                <div className="flex items-center gap-1.5">
                                  <span
                                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${categoryBadgeStyles[violation.offenseCategory]}`}
                                  >
                                    {violation.offenseCategory}
                                  </span>
                                  <span className="font-medium text-slate-800">
                                    {violation.offense}
                                  </span>
                                </div>
                                <p className="mt-0.5 text-[11px] text-slate-500">
                                  {violation.location} · {violation.date}
                                </p>
                              </td>
                              <td className="px-3 py-3.5">
                                <div className="flex flex-col items-start gap-1">
                                  {openAppeal ? (
                                    <span className="inline-flex items-center gap-1 rounded-full border border-purple-200 bg-purple-50 px-2.5 py-0.5 text-[11px] font-medium text-purple-800">
                                      <Scale size={11} /> On Appeal ·{" "}
                                      {openAppeal.status}
                                    </span>
                                  ) : !violation.sanction ? (
                                    <span className="badge-minor inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium">
                                      <FileWarning size={11} /> Awaiting Sanction
                                    </span>
                                  ) : (
                                    <span className="badge-pending inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium">
                                      <Clock size={11} /> {violation.sanction}
                                    </span>
                                  )}
                                  {isOverdue && (
                                    <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-700">
                                      <AlertTriangle size={10} /> Overdue (
                                      {ageDays}d)
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-3 py-3.5 text-right">
                                {openAppeal ? (
                                  <button
                                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-purple-700 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-purple-800 active:scale-[0.98]"
                                    onClick={() => navigate("appeals")}
                                    type="button"
                                  >
                                    Review Appeal <ArrowRight size={12} />
                                  </button>
                                ) : !violation.sanction ? (
                                  <button
                                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-amber-700 active:scale-[0.98]"
                                    onClick={() =>
                                      navigate(
                                        "violator-profile",
                                        violation.studentId,
                                      )
                                    }
                                    type="button"
                                  >
                                    Assign Sanction <ArrowRight size={12} />
                                  </button>
                                ) : (
                                  <button
                                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#0e7a3a] px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#095929] active:scale-[0.98]"
                                    onClick={() =>
                                      navigate(
                                        "violator-profile",
                                        violation.studentId,
                                      )
                                    }
                                    type="button"
                                  >
                                    <UserCheck size={12} /> Verify Completion
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {totalItems > PAGE_SIZE && (
              <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3 text-xs text-slate-600">
                <span>
                  Showing {(safePage - 1) * PAGE_SIZE + 1}–
                  {Math.min(safePage * PAGE_SIZE, totalItems)} of {totalItems}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1 font-medium text-slate-700 hover:bg-gray-50 disabled:opacity-40"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    type="button"
                  >
                    <ChevronLeft size={14} /> Prev
                  </button>
                  <span className="px-2 font-semibold">
                    Page {safePage} / {totalPages}
                  </span>
                  <button
                    className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1 font-medium text-slate-700 hover:bg-gray-50 disabled:opacity-40"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    type="button"
                  >
                    Next <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </div>
        </article>

        {/* Right 1/3: Repeat Violators Summary Panel */}
        <article
          className={`flex flex-col justify-between rounded-2xl border bg-white p-6 shadow-2xs transition ${
            stageFilter === "repeat_violators"
              ? "border-red-400 ring-2 ring-red-500/20"
              : "border-gray-200"
          }`}
        >
          <div>
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Repeat Violators
                </h3>
                <p className="text-xs text-slate-500">
                  Students with 2 or more recorded violations
                </p>
              </div>
              <span className="badge-uncleared rounded-full px-2.5 py-0.5 text-xs font-bold">
                {recidivistStudents.length}
              </span>
            </div>

            <div className="max-h-[420px] divide-y divide-gray-100 overflow-y-auto rounded-xl border border-gray-200">
              {recidivistStudents.map((item) => {
                const escalationLabel =
                  item.highestSeverity === "Major" || item.totalCount >= 3
                    ? "SGDT Hearing / Suspension"
                    : "2-Day Suspension (Minor)";

                return (
                  <button
                    className="flex w-full flex-col gap-1.5 px-3.5 py-3 text-left transition hover:bg-gray-50"
                    key={item.student.id}
                    onClick={() =>
                      navigate("violator-profile", item.student.id)
                    }
                    type="button"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-slate-900">
                        {item.student.name}
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          item.totalCount >= 3
                            ? "badge-uncleared"
                            : "badge-major"
                        }`}
                      >
                        {item.totalCount} Offenses
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                      <span className="font-mono font-semibold text-slate-700">
                        ID: {item.student.studentId}
                      </span>
                      <span>·</span>
                      <span className="font-semibold text-[#0e7a3a]">
                        {item.student.college}
                      </span>
                      <span>·</span>
                      <span>{item.student.section}</span>
                    </div>
                    <div className="mt-0.5 flex items-center justify-between text-[11px]">
                      <span className="text-slate-600">
                        Escalation: <strong>{escalationLabel}</strong>
                      </span>
                      {item.pendingCount > 0 ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-red-700">
                          <ShieldAlert size={11} /> {item.pendingCount}{" "}
                          Unresolved
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#0e7a3a]">
                          <ShieldCheck size={11} /> Sanctions Met
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-[#e5d0ae] bg-[#f7f0e4] p-3.5 text-xs text-[#b4690e]">
            <p className="flex items-center gap-1.5 font-bold">
              <AlertTriangle size={14} /> Official CHMSU Penalty Progression
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-[#b4690e]/90">
              <strong>1st Minor:</strong> Warning / written reprimand with
              community service · <strong>2nd:</strong> Suspension (2 days
              Minor / 5 days Major) · <strong>3rd Major:</strong> Dismissal /
              expulsion via <strong>SGDT</strong> (subject to CHED approval).
            </p>
          </div>
        </article>
      </section>
    </div>
  );
}
