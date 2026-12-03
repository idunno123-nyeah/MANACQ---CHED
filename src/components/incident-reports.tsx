import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRightCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  FileWarning,
  Lock,
  Scale,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  getResponsibleAuthority,
  getViolationStatus,
  isDismissedOnAppeal,
  type Appeal,
  type IncidentReport,
  type IncidentStatus,
  type Offense,
  type OffenseCategory,
  type Screen,
  type Student,
  type Violation,
} from "./mock-data";

interface IncidentReportsProps {
  incidents: IncidentReport[];
  records: Violation[];
  appeals: Appeal[];
  students: Student[];
  offenses: Offense[];
  reviewerName: string;
  onSaveIncident: (incident: IncidentReport) => Promise<void>;
  onConvertIncident: (payload: {
    incidentId: string;
    studentId: string;
    offenseIds: string[];
    resolutionNotes?: string;
  }) => Promise<string[]>;
  navigate: (screen: Screen, studentId?: string) => void;
}

const PAGE_SIZE = 10;

const statusStyles: Record<IncidentStatus, string> = {
  "Pending Verification": "bg-amber-50 text-amber-800 border border-amber-200",
  "Under Review": "bg-blue-50 text-blue-800 border border-blue-200",
  "Resolved via Promissory Agreement":
    "bg-emerald-50 text-[#0e7a3a] border border-emerald-200",
  "Preliminary Inquiry": "bg-indigo-50 text-indigo-800 border border-indigo-200",
  "Written Notice Issued":
    "bg-violet-50 text-violet-800 border border-violet-200",
  "Elevated to SGDT": "bg-purple-50 text-purple-800 border border-purple-200",
  "Converted to Violation":
    "bg-emerald-50 text-[#0e7a3a] border border-emerald-200",
  Closed: "bg-gray-100 text-slate-600 border border-gray-200",
};

const OPEN_STATUSES: IncidentStatus[] = [
  "Pending Verification",
  "Under Review",
  "Preliminary Inquiry",
  "Written Notice Issued",
  "Elevated to SGDT",
];

interface LinkedCaseOutcome {
  state: "not_converted" | "on_appeal" | "pending_case" | "resolved";
  violationIds: string[];
  linkedViolations: Violation[];
  openAppeals: Appeal[];
  shortBadge: string;
  stageLabel: string;
  detail: string;
  studentId?: string;
}

function getLinkedCaseOutcome(
  inc: IncidentReport,
  records: Violation[],
  appeals: Appeal[],
): LinkedCaseOutcome {
  const violationIds = (inc.convertedViolationId || "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);

  if (inc.status !== "Converted to Violation" && violationIds.length === 0) {
    return {
      state: "not_converted",
      violationIds: [],
      linkedViolations: [],
      openAppeals: [],
      shortBadge: inc.status,
      stageLabel: inc.status,
      detail: "",
    };
  }

  const linkedViolations = records.filter((r) => violationIds.includes(r.id));
  const activeLinked = linkedViolations.filter(
    (v) => getViolationStatus(v) !== "deleted",
  );
  const openAppeals = appeals.filter(
    (a) => violationIds.includes(a.violationId) && a.status !== "Decided",
  );
  const primaryStudentId =
    activeLinked[0]?.studentId || linkedViolations[0]?.studentId;
  const joinedIds = violationIds.join(", ") || "Official Violation";

  if (openAppeals.length > 0) {
    const primaryAppeal = openAppeals[0];
    const compactStage =
      primaryAppeal.status === "Referred to Legal Office"
        ? "Legal Office"
        : primaryAppeal.status === "Arbitration / Settlement"
          ? "Settlement"
          : primaryAppeal.status;
    return {
      state: "on_appeal",
      violationIds,
      linkedViolations,
      openAppeals,
      shortBadge: `On Appeal · ${compactStage}`,
      stageLabel: `6. Official Case — On Appeal (${primaryAppeal.status})`,
      detail: `Case ${joinedIds} is still open and unresolved because appeal ${primaryAppeal.id} is currently at "${primaryAppeal.status}".`,
      studentId: primaryStudentId,
    };
  }

  const hasPending =
    linkedViolations.length === 0 ||
    activeLinked.some((v) => getViolationStatus(v) === "pending");

  if (hasPending) {
    const hasSanction = activeLinked.some((v) => Boolean(v.sanction));
    return {
      state: "pending_case",
      violationIds,
      linkedViolations,
      openAppeals: [],
      shortBadge: hasSanction
        ? "Official Case · Sanction Ongoing"
        : "Official Case · Pending Sanction",
      stageLabel: hasSanction
        ? "6. Official Case — Sanction In Progress"
        : "6. Official Case — Pending Sanction",
      detail: hasSanction
        ? `Case ${joinedIds} has an assigned sanction that is not yet verified complete.`
        : `Case ${joinedIds} is open and awaiting sanction assignment in Violator Profile.`,
      studentId: primaryStudentId,
    };
  }

  const allDismissed =
    activeLinked.length > 0 &&
    activeLinked.every((v) => isDismissedOnAppeal(v));
  return {
    state: "resolved",
    violationIds,
    linkedViolations,
    openAppeals: [],
    shortBadge: allDismissed ? "Dismissed on Appeal" : "Case Resolved",
    stageLabel: allDismissed
      ? "7. Resolved — Dismissed on Appeal"
      : "7. Resolved — Violation Cleared",
    detail: allDismissed
      ? `Linked violation ${joinedIds} was dismissed on appeal and student clearance was updated.`
      : `All linked official violation record(s) (${joinedIds}) have been verified complete and cleared.`,
    studentId: primaryStudentId,
  };
}

function getProcessStepIndex(status: IncidentStatus): number {
  switch (status) {
    case "Pending Verification":
      return 0;
    case "Under Review":
      return 1;
    case "Preliminary Inquiry":
      return 2;
    case "Written Notice Issued":
      return 3;
    case "Elevated to SGDT":
      return 4;
    case "Resolved via Promissory Agreement":
    case "Converted to Violation":
    case "Closed":
      return 5;
  }
}

const severityStyles: Record<OffenseCategory, string> = {
  Major: "bg-red-50 text-red-700 border border-red-200",
  Minor: "bg-amber-50 text-amber-800 border border-amber-200",
};

const severityRank: Record<OffenseCategory, number> = {
  Major: 2,
  Minor: 1,
};

function getDaysSince(dateStr: string): number {
  const parsed = new Date(`${dateStr.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return 0;
  return Math.max(0, Math.floor((Date.now() - parsed.getTime()) / 86400000));
}

export function IncidentReports({
  incidents,
  records,
  appeals,
  students,
  offenses,
  reviewerName,
  onSaveIncident,
  onConvertIncident,
  navigate,
}: IncidentReportsProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [page, setPage] = useState(1);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = useMemo(
    () =>
      selectedId ? incidents.find((i) => i.id === selectedId) ?? null : null,
    [incidents, selectedId],
  );
  const setSelected = (inc: IncidentReport | null) =>
    setSelectedId(inc ? inc.id : null);
  const [nextStatus, setNextStatus] =
    useState<IncidentStatus>("Under Review");
  const [nextCategory, setNextCategory] = useState<OffenseCategory>("Minor");
  const [notificationDate, setNotificationDate] = useState("");
  const [meetingDate, setMeetingDate] = useState("");
  const [promissoryAgreementNotes, setPromissoryAgreementNotes] = useState("");
  const [preliminaryInquiryDate, setPreliminaryInquiryDate] = useState("");
  const [writtenNoticeDate, setWrittenNoticeDate] = useState("");
  const [hearingDate, setHearingDate] = useState("");
  const [hearingFindings, setHearingFindings] = useState("");
  const [resolutionNotes, setResolutionNotes] = useState("");
  const [saving, setSaving] = useState(false);

  // Convert-to-Violation sub-flow
  const [convertMode, setConvertMode] = useState(false);
  const [matchedStudentId, setMatchedStudentId] = useState("");
  const [reportedOffenseIds, setReportedOffenseIds] = useState<string[]>([]);
  const [selectedOffenseIds, setSelectedOffenseIds] = useState<string[]>([]);
  const [reclassifyMode, setReclassifyMode] = useState(false);
  const [converting, setConverting] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...incidents]
      .filter((inc) => {
        const matchQuery =
          !q ||
          inc.id.toLowerCase().includes(q) ||
          inc.reporterName.toLowerCase().includes(q) ||
          inc.reporterStudentNo.toLowerCase().includes(q) ||
          (inc.incidentType || "").toLowerCase().includes(q) ||
          inc.involvedPerson.toLowerCase().includes(q) ||
          inc.location.toLowerCase().includes(q) ||
          inc.description.toLowerCase().includes(q);
        const matchStatus =
          statusFilter === "all" || inc.status === statusFilter;
        return matchQuery && matchStatus;
      })
      .sort((a, b) => {
        const aOutcome = getLinkedCaseOutcome(a, records, appeals);
        const bOutcome = getLinkedCaseOutcome(b, records, appeals);
        const aOpen =
          OPEN_STATUSES.includes(a.status) ||
          aOutcome.state === "on_appeal" ||
          aOutcome.state === "pending_case"
            ? 1
            : 0;
        const bOpen =
          OPEN_STATUSES.includes(b.status) ||
          bOutcome.state === "on_appeal" ||
          bOutcome.state === "pending_case"
            ? 1
            : 0;
        if (bOpen !== aOpen) return bOpen - aOpen;
        if (severityRank[b.category] !== severityRank[a.category]) {
          return severityRank[b.category] - severityRank[a.category];
        }
        return b.submittedAt.localeCompare(a.submittedAt);
      });
  }, [incidents, records, appeals, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );

  const pendingCount = incidents.filter(
    (i) => i.status === "Pending Verification",
  ).length;
  const reviewCount = incidents.filter((i) => {
    if (
      i.status === "Under Review" ||
      i.status === "Preliminary Inquiry" ||
      i.status === "Written Notice Issued" ||
      i.status === "Elevated to SGDT"
    ) {
      return true;
    }
    if (i.status === "Converted to Violation") {
      const outcome = getLinkedCaseOutcome(i, records, appeals);
      return outcome.state === "on_appeal" || outcome.state === "pending_case";
    }
    return false;
  }).length;
  const resolvedCount = incidents.filter((i) => {
    if (
      i.status === "Resolved via Promissory Agreement" ||
      i.status === "Closed"
    ) {
      return true;
    }
    if (i.status === "Converted to Violation") {
      return getLinkedCaseOutcome(i, records, appeals).state === "resolved";
    }
    return false;
  }).length;

  const openReview = (inc: IncidentReport) => {
    setSelected(inc);
    setNextStatus(
      inc.status === "Pending Verification" ? "Under Review" : inc.status,
    );
    setNextCategory(inc.category);
    setNotificationDate(inc.notificationDate || "");
    setMeetingDate(inc.meetingDate || "");
    setPromissoryAgreementNotes(inc.promissoryAgreementNotes || "");
    setPreliminaryInquiryDate(inc.preliminaryInquiryDate || "");
    setWrittenNoticeDate(inc.writtenNoticeDate || "");
    setHearingDate(inc.hearingDate || "");
    setHearingFindings(inc.hearingFindings || "");
    setResolutionNotes(inc.resolutionNotes || "");
    setConvertMode(false);
    const involvedLower = (inc.involvedPerson || "").trim().toLowerCase();
    const autoMatchedStudent =
      (inc.reportedStudentNo
        ? students.find((s) => s.studentId === inc.reportedStudentNo)
        : undefined) ||
      students.find(
        (s) =>
          involvedLower === s.name.toLowerCase() ||
          involvedLower.startsWith(`${s.name.toLowerCase()} (`),
      );
    setMatchedStudentId(autoMatchedStudent?.id || "");
    const reportedTypes = (inc.incidentType || "")
      .split("|")
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    const matchedList = offenses.filter(
      (o) => o.isActive && reportedTypes.includes(o.name.toLowerCase()),
    );
    const matchedIds = matchedList.map((o) => o.id);
    setReportedOffenseIds(matchedIds);
    if (matchedIds.length > 0) {
      setSelectedOffenseIds(matchedIds);
      setReclassifyMode(false);
    } else {
      const fallbackOffense =
        offenses.find((o) => o.isActive && o.category === inc.category) ||
        offenses.find((o) => o.isActive);
      setSelectedOffenseIds(fallbackOffense ? [fallbackOffense.id] : []);
      setReclassifyMode(true);
    }
  };

  const handleUpdateReview = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      await onSaveIncident({
        ...selected,
        category: nextCategory,
        status: nextStatus,
        reviewedBy: reviewerName,
        notificationDate: notificationDate.trim() || undefined,
        meetingDate: meetingDate.trim() || undefined,
        promissoryAgreementNotes: promissoryAgreementNotes.trim() || undefined,
        preliminaryInquiryDate: preliminaryInquiryDate.trim() || undefined,
        writtenNoticeDate: writtenNoticeDate.trim() || undefined,
        hearingDate: hearingDate.trim() || undefined,
        hearingFindings: hearingFindings.trim() || undefined,
        resolutionNotes: resolutionNotes.trim() || undefined,
      });
      toast.success(`Updated incident report ${selected.id} to ${nextStatus}.`);
      setSelected(null);
    } catch {
      // Error toast handled by App
    } finally {
      setSaving(false);
    }
  };

  const handleConvert = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selected || converting) return;
    if (
      selected.status === "Converted to Violation" ||
      selected.convertedViolationId
    ) {
      toast.error("This incident report has already been converted.");
      return;
    }
    const student = students.find((s) => s.id === matchedStudentId);
    const chosenOffenses = offenses.filter((o) =>
      selectedOffenseIds.includes(o.id),
    );
    if (!student || chosenOffenses.length === 0) {
      toast.error(
        "Please confirm the enrolled student respondent and at least one handbook offense.",
      );
      return;
    }
    setConverting(true);
    try {
      const createdIds = await onConvertIncident({
        incidentId: selected.id,
        studentId: student.id,
        offenseIds: chosenOffenses.map((o) => o.id),
        resolutionNotes: resolutionNotes.trim() || undefined,
      });
      toast.success(
        createdIds.length > 1
          ? `Incident ${selected.id} verified and logged as ${createdIds.length} official violations.`
          : `Incident ${selected.id} verified and converted to violation ${createdIds[0]}.`,
      );
      setSelected(null);
    } catch {
      // Error toast handled by App
    } finally {
      setConverting(false);
    }
  };

  return (
    <div className="space-y-6">
      <section>
        <h2 className="text-xl font-bold text-slate-900">
          Student Incident Reports
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Two-stage OSAS verification queue for student-submitted campus
          complaints. Unverified reports never affect student clearance until
          validated and converted into official violation records.
        </p>
      </section>

      {/* Summary KPIs */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Pending Verification
            </span>
            <Clock className="text-amber-600" size={18} />
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-700">
            {pendingCount}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            New student reports awaiting OSAS intake
          </p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              In Progress / On Appeal
            </span>
            <FileWarning className="text-blue-600" size={18} />
          </div>
          <p className="mt-2 text-2xl font-bold text-blue-700">{reviewCount}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Inquiry, SGDT hearing, pending case, or active appeal
          </p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Resolved / Settled
            </span>
            <CheckCircle2 className="text-[#0e7a3a]" size={18} />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#0e7a3a]">
            {resolvedCount}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Promissory agreement, closed, or cleared violation
          </p>
        </div>
      </section>

      {/* Filter + Table */}
      <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-2xs">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              size={15}
            />
            <input
              className="field pl-9"
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search report ID, reporter, location, or description..."
              value={search}
            />
          </div>
          <select
            className="field sm:w-52"
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            value={statusFilter}
          >
            <option value="all">All Statuses</option>
            <option value="Pending Verification">
              1. Pending Verification (3-Day Notice)
            </option>
            <option value="Under Review">
              2. Informal Meeting / Mediation (10-Day Window)
            </option>
            <option value="Resolved via Promissory Agreement">
              3a. Resolved via Promissory Agreement
            </option>
            <option value="Preliminary Inquiry">
              3b. Official Grievance — Preliminary Inquiry (5-Day)
            </option>
            <option value="Written Notice Issued">
              4. Written Notice Issued (2-Day Respondent Notice)
            </option>
            <option value="Elevated to SGDT">
              5. Elevated to SGDT Disciplinary Hearing
            </option>
            <option value="Converted to Violation">
              6. Converted to Official Violation
            </option>
            <option value="Closed">Closed / Unsubstantiated</option>
          </select>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] text-xs">
            <thead>
              <tr className="border-b border-gray-200 text-left font-semibold text-slate-700">
                <th className="px-3 py-3">Report ID</th>
                <th className="px-3 py-3">Reported By</th>
                <th className="px-3 py-3">Incident &amp; Facility</th>
                <th className="px-3 py-3">Reported Student</th>
                <th className="px-3 py-3 text-center">Status</th>
                <th className="px-3 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {paginated.length === 0 ? (
                <tr>
                  <td
                    className="px-3 py-10 text-center text-slate-400"
                    colSpan={6}
                  >
                    No student incident reports found.
                  </td>
                </tr>
              ) : (
                paginated.map((inc) => (
                  <tr
                    className="transition hover:bg-gray-50/80"
                    key={inc.id}
                  >
                    <td className="px-3 py-3 font-mono font-semibold text-slate-800">
                      {inc.id}
                      <span className="block font-sans text-[10px] font-normal text-slate-400">
                        {inc.submittedAt}
                      </span>
                      {inc.status === "Pending Verification" &&
                        getDaysSince(inc.submittedAt) > 3 && (
                          <span className="mt-1 inline-flex items-center gap-0.5 rounded-full border border-red-200 bg-red-50 px-1.5 py-0.5 font-sans text-[9px] font-bold text-red-700">
                            <AlertTriangle size={9} /> Overdue (&gt;3d to notify)
                          </span>
                        )}
                      {inc.status === "Under Review" &&
                        getDaysSince(inc.submittedAt) > 10 && (
                          <span className="mt-1 inline-flex items-center gap-0.5 rounded-full border border-purple-200 bg-purple-50 px-1.5 py-0.5 font-sans text-[9px] font-bold text-purple-700">
                            <AlertTriangle size={9} /> &gt;10d — Send to SGDT
                          </span>
                        )}
                      {inc.status === "Preliminary Inquiry" &&
                        getDaysSince(inc.preliminaryInquiryDate || inc.submittedAt) > 5 && (
                          <span className="mt-1 inline-flex items-center gap-0.5 rounded-full border border-amber-200 bg-amber-50 px-1.5 py-0.5 font-sans text-[9px] font-bold text-amber-800">
                            <AlertTriangle size={9} /> Overdue (&gt;5d inquiry)
                          </span>
                        )}
                    </td>
                    <td className="px-3 py-3">
                      <p className="font-semibold text-slate-900">
                        {inc.reporterName}
                      </p>
                      <p className="font-mono text-[11px] text-slate-500">
                        {inc.reporterStudentNo}
                      </p>
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${severityStyles[inc.category]}`}
                      >
                        Auto-Flagged: {inc.category}
                      </span>
                      {inc.incidentType && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {inc.incidentType.split("|").map((t) => (
                            <span
                              className="inline-block max-w-[240px] truncate rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-800"
                              key={t.trim()}
                              title={t.trim()}
                            >
                              {t.trim()}
                            </span>
                          ))}
                        </div>
                      )}
                      <p className="text-[11px] font-medium text-slate-700">
                        {inc.location}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {inc.incidentDate} · {inc.incidentTime}
                      </p>
                    </td>
                    <td className="max-w-[220px] px-3 py-3 text-slate-700">
                      {inc.reportedStudentNo && (
                        <span className="mb-0.5 inline-block rounded bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#0e7a3a]">
                          ID: {inc.reportedStudentNo}
                        </span>
                      )}
                      <p className="truncate font-medium">
                        {inc.involvedPerson}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">
                        {inc.description}
                      </p>
                    </td>
                    <td className="px-3 py-3 text-center">
                      {(() => {
                        const outcome = getLinkedCaseOutcome(
                          inc,
                          records,
                          appeals,
                        );
                        const pillStyle =
                          outcome.state === "on_appeal"
                            ? "border border-purple-200 bg-purple-50 text-purple-800"
                            : outcome.state === "pending_case"
                              ? "border border-amber-200 bg-amber-50 text-amber-800"
                              : outcome.state === "resolved"
                                ? "border border-emerald-200 bg-emerald-50 text-[#0e7a3a]"
                                : statusStyles[inc.status];
                        const idColor =
                          outcome.state === "on_appeal"
                            ? "text-purple-700"
                            : outcome.state === "pending_case"
                              ? "text-amber-700"
                              : "text-[#0e7a3a]";
                        return (
                          <>
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-medium ${pillStyle}`}
                            >
                              {outcome.state === "not_converted"
                                ? inc.status
                                : outcome.shortBadge}
                            </span>
                            {inc.convertedViolationId && (
                              <span
                                className={`mt-0.5 block font-mono text-[10px] ${idColor}`}
                              >
                                → {inc.convertedViolationId}
                              </span>
                            )}
                          </>
                        );
                      })()}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <button
                        className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-[#0e7a3a] hover:text-[#0e7a3a]"
                        onClick={() => openReview(inc)}
                        type="button"
                      >
                        <Eye size={13} /> Review
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {filtered.length > PAGE_SIZE && (
          <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3 text-xs text-slate-600">
            <span>
              Showing {(safePage - 1) * PAGE_SIZE + 1}–
              {Math.min(safePage * PAGE_SIZE, filtered.length)} of{" "}
              {filtered.length} reports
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
      </section>

      {/* Review & Convert Modal */}
      {selected && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <button
            aria-label="Close modal"
            className="animate-backdrop absolute inset-0 bg-slate-950/40"
            onClick={() => setSelected(null)}
          />
          <section className="animate-modal relative z-10 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-gray-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Incident Report {selected.id}
                </h3>
                <p className="text-xs text-slate-500">
                  Submitted by {selected.reporterName} (
                  {selected.reporterStudentNo}) on {selected.submittedAt}
                </p>
              </div>
              <button
                className="rounded-lg p-1 text-slate-400 hover:bg-gray-100"
                onClick={() => setSelected(null)}
                type="button"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-4 p-6 text-xs">
              {/* Incident Facts */}
              <div className="sis-info-box space-y-2 p-4">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <span className="font-semibold text-[#0e7a3a]">
                      Reported Incident Type(s):
                    </span>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {(selected.incidentType || "General Incident")
                        .split("|")
                        .map((t) => (
                          <span
                            className="inline-block rounded-lg border border-emerald-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700"
                            key={t.trim()}
                          >
                            {t.trim()}
                          </span>
                        ))}
                    </div>
                  </div>
                  <div>
                    <span className="font-semibold text-[#0e7a3a]">
                      System-Flagged Severity:
                    </span>{" "}
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${severityStyles[selected.category]}`}
                    >
                      {selected.category}
                    </span>
                  </div>
                  <div>
                    <span className="font-semibold text-[#0e7a3a]">
                      Date &amp; Time:
                    </span>{" "}
                    <span className="text-slate-700">
                      {selected.incidentDate} at {selected.incidentTime}
                    </span>
                  </div>
                  <div>
                    <span className="font-semibold text-[#0e7a3a]">
                      Talisay Facility:
                    </span>{" "}
                    <span className="text-slate-700">{selected.location}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-[#0e7a3a]">
                      Student Being Reported:
                    </span>{" "}
                    {selected.reportedStudentNo && (
                      <span className="mr-1.5 inline-block rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#0e7a3a]">
                        ID: {selected.reportedStudentNo}
                      </span>
                    )}
                    <span className="text-slate-700">
                      {selected.involvedPerson}
                    </span>
                  </div>
                  {selected.proofBasis && (
                    <div>
                      <span className="font-semibold text-[#0e7a3a]">
                        Proof / Basis:
                      </span>{" "}
                      <span className="text-slate-700">
                        {selected.proofBasis}
                        {selected.proofReference
                          ? ` (${selected.proofReference})`
                          : ""}
                      </span>
                    </div>
                  )}
                  {selected.witness && (
                    <div>
                      <span className="font-semibold text-[#0e7a3a]">
                        Witness:
                      </span>{" "}
                      <span className="text-slate-700">{selected.witness}</span>
                    </div>
                  )}
                </div>
                <div className="border-t border-emerald-200/60 pt-2">
                  <span className="font-semibold text-[#0e7a3a]">
                    Narrative Description:
                  </span>
                  <p className="mt-1 whitespace-pre-wrap leading-relaxed text-slate-700">
                    {selected.description}
                  </p>
                  {selected.remedySought && (
                    <p className="mt-2 text-slate-700">
                      <span className="font-semibold text-[#0e7a3a]">
                        Remedy Sought by Complainant:
                      </span>{" "}
                      {selected.remedySought}
                    </p>
                  )}
                </div>
              </div>

              {/* Case Progress Stepper (CHMSU Handbook — synced with live Violation & Appeal DB state) */}
              {(() => {
                const linkedOutcome = getLinkedCaseOutcome(
                  selected,
                  records,
                  appeals,
                );
                const isConverted =
                  selected.status === "Converted to Violation" ||
                  Boolean(selected.convertedViolationId);
                return (
                  <>
                    <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-3">
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          Case Progress (CHMSU Handbook)
                        </p>
                        {isConverted && linkedOutcome.state !== "resolved" && (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              linkedOutcome.state === "on_appeal"
                                ? "border border-purple-200 bg-purple-100 text-purple-800"
                                : "border border-amber-200 bg-amber-100 text-amber-800"
                            }`}
                          >
                            Not Resolved Yet — {linkedOutcome.shortBadge}
                          </span>
                        )}
                      </div>

                      {isConverted ? (
                        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-7">
                          {[
                            {
                              label: "1. Filed",
                              tone: "done" as const,
                            },
                            {
                              label: "2. Meeting",
                              tone: "done" as const,
                            },
                            {
                              label: "3. Fact-Finding",
                              tone: "done" as const,
                            },
                            {
                              label: "4. Written Notice",
                              tone: "done" as const,
                            },
                            {
                              label: "5. SGDT Hearing",
                              tone: "done" as const,
                            },
                            {
                              label:
                                linkedOutcome.state === "on_appeal"
                                  ? "6. On Appeal"
                                  : linkedOutcome.state === "pending_case"
                                    ? "6. Pending Case"
                                    : "6. Official Case",
                              tone:
                                linkedOutcome.state === "on_appeal"
                                  ? ("appeal" as const)
                                  : linkedOutcome.state === "pending_case"
                                    ? ("pending" as const)
                                    : ("done" as const),
                            },
                            {
                              label: "7. Resolved",
                              tone:
                                linkedOutcome.state === "resolved"
                                  ? ("active" as const)
                                  : ("idle" as const),
                            },
                          ].map((step) => (
                            <div
                              className={`rounded-lg border px-1.5 py-1.5 text-center text-[10px] font-semibold ${
                                step.tone === "active"
                                  ? "border-[#0e7a3a] bg-[#0e7a3a] text-white"
                                  : step.tone === "appeal"
                                    ? "border-purple-600 bg-purple-600 text-white"
                                    : step.tone === "pending"
                                      ? "border-amber-600 bg-amber-600 text-white"
                                      : step.tone === "done"
                                        ? "border-emerald-200 bg-emerald-50 text-[#0e7a3a]"
                                        : "border-gray-200 bg-white text-slate-400"
                              }`}
                              key={step.label}
                            >
                              {step.label}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                          {[
                            "1. Filed",
                            "2. Meeting",
                            "3. Fact-Finding",
                            "4. Written Notice",
                            "5. SGDT Hearing",
                            convertMode ? "6. Official Case" : "6. Resolved",
                          ].map((label, idx) => {
                            const currentIdx = getProcessStepIndex(
                              convertMode ? "Converted to Violation" : nextStatus,
                            );
                            const done = idx < currentIdx;
                            const active = idx === currentIdx;
                            return (
                              <div
                                className={`rounded-lg border px-2 py-1.5 text-center text-[10px] font-semibold ${
                                  active
                                    ? convertMode
                                      ? "border-amber-600 bg-amber-600 text-white"
                                      : "border-[#0e7a3a] bg-[#0e7a3a] text-white"
                                    : done
                                      ? "border-emerald-200 bg-emerald-50 text-[#0e7a3a]"
                                      : "border-gray-200 bg-white text-slate-400"
                                }`}
                                key={label}
                              >
                                {label}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {selected.convertedViolationId && (
                      <div
                        className={`rounded-xl border p-3.5 ${
                          linkedOutcome.state === "on_appeal"
                            ? "border-purple-200 bg-purple-50/80"
                            : linkedOutcome.state === "pending_case"
                              ? "border-amber-200 bg-amber-50/80"
                              : "border-emerald-200 bg-emerald-50/70"
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex items-start gap-2">
                            {linkedOutcome.state === "on_appeal" ? (
                              <Scale
                                className="mt-0.5 shrink-0 text-purple-700"
                                size={16}
                              />
                            ) : linkedOutcome.state === "pending_case" ? (
                              <Clock
                                className="mt-0.5 shrink-0 text-amber-700"
                                size={16}
                              />
                            ) : (
                              <ShieldCheck
                                className="mt-0.5 shrink-0 text-[#0e7a3a]"
                                size={16}
                              />
                            )}
                            <div>
                              <p
                                className={`font-bold ${
                                  linkedOutcome.state === "on_appeal"
                                    ? "text-purple-900"
                                    : linkedOutcome.state === "pending_case"
                                      ? "text-amber-900"
                                      : "text-[#0e7a3a]"
                                }`}
                              >
                                {linkedOutcome.state === "on_appeal"
                                  ? `Official Violation ${selected.convertedViolationId} — Currently On Appeal`
                                  : linkedOutcome.state === "pending_case"
                                    ? `Official Violation ${selected.convertedViolationId} — Still Pending`
                                    : `Official Violation ${selected.convertedViolationId} — Resolved / Cleared`}
                              </p>
                              <p
                                className={`mt-0.5 text-[11px] leading-relaxed ${
                                  linkedOutcome.state === "on_appeal"
                                    ? "text-purple-800"
                                    : linkedOutcome.state === "pending_case"
                                      ? "text-amber-800"
                                      : "text-emerald-800"
                                }`}
                              >
                                {linkedOutcome.detail}
                              </p>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            {linkedOutcome.state === "on_appeal" && (
                              <button
                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-purple-700 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-purple-800 active:scale-[0.98]"
                                onClick={() => {
                                  setSelected(null);
                                  navigate("appeals");
                                }}
                                type="button"
                              >
                                <Scale size={13} /> Review Appeal →
                              </button>
                            )}
                            {linkedOutcome.studentId ? (
                              <button
                                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold shadow-xs transition active:scale-[0.98] ${
                                  linkedOutcome.state === "on_appeal"
                                    ? "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                                    : "bg-[#0e7a3a] text-white hover:bg-[#095929]"
                                }`}
                                onClick={() => {
                                  const sid = linkedOutcome.studentId;
                                  setSelected(null);
                                  navigate("violator-profile", sid);
                                }}
                                type="button"
                              >
                                <ArrowRightCircle size={13} /> Open Student Case
                              </button>
                            ) : (
                              <button
                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#0e7a3a] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#095929] active:scale-[0.98]"
                                onClick={() => {
                                  setSelected(null);
                                  navigate("violation-records");
                                }}
                                type="button"
                              >
                                <ArrowRightCircle size={13} /> View Records
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                );
              })()}

              {/* Toggle between Review Status vs Convert to Official Violation */}
              {selected.status !== "Converted to Violation" && (
                <div className="flex gap-2 border-b border-gray-100 pb-3">
                  <button
                    className={`cursor-pointer rounded-lg px-3.5 py-2 font-semibold transition active:scale-[0.98] ${
                      !convertMode
                        ? "bg-[#0e7a3a] text-white shadow-xs"
                        : "border border-slate-300 bg-white text-slate-700 shadow-2xs hover:bg-slate-50"
                    }`}
                    onClick={() => setConvertMode(false)}
                    type="button"
                  >
                    Update Review Status
                  </button>
                  <button
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-2 font-semibold transition active:scale-[0.98] ${
                      convertMode
                        ? "bg-[#0e7a3a] text-white shadow-xs"
                        : "border border-slate-300 bg-white text-slate-800 shadow-2xs hover:border-[#0e7a3a] hover:text-[#0e7a3a]"
                    }`}
                    onClick={() => setConvertMode(true)}
                    type="button"
                  >
                    <ArrowRightCircle size={14} /> Verify &amp; Convert to
                    Official Violation
                  </button>
                </div>
              )}

              {!convertMode ? (
                <form className="space-y-4" onSubmit={handleUpdateReview}>
                  <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2">
                    <label className="block">
                      <span className="mb-1 block text-xs font-medium text-slate-700">
                        Current Case Stage
                      </span>
                      <select
                        className="field"
                        disabled={selected.status === "Converted to Violation"}
                        onChange={(e) =>
                          setNextStatus(e.target.value as IncidentStatus)
                        }
                        value={nextStatus}
                      >
                        <option value="Pending Verification">
                          1. Pending Review (Notify within 3 working days)
                        </option>
                        <option value="Under Review">
                          2. Informal Meeting / Talk (Up to 10 school days)
                        </option>
                        <option value="Resolved via Promissory Agreement">
                          3a. Settled with Promissory Agreement
                        </option>
                        <option value="Preliminary Inquiry">
                          3b. Formal Fact-Finding / Inquiry (Within 5 days)
                        </option>
                        <option value="Written Notice Issued">
                          4. Written Notice Sent (2-day notice before hearing)
                        </option>
                        <option value="Elevated to SGDT">
                          5. Sent to SGDT for Disciplinary Hearing
                        </option>
                        {selected.status === "Converted to Violation" && (
                          <option value="Converted to Violation">
                            {getLinkedCaseOutcome(selected, records, appeals)
                              .stageLabel}
                          </option>
                        )}
                        <option value="Closed">
                          Closed (No Violation / Withdrawn)
                        </option>
                      </select>
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-xs font-medium text-slate-700">
                        Offense Level
                      </span>
                      <select
                        className="field"
                        disabled={selected.status === "Converted to Violation"}
                        onChange={(e) =>
                          setNextCategory(e.target.value as OffenseCategory)
                        }
                        value={nextCategory}
                      >
                        <option value="Minor">Minor Offense</option>
                        <option value="Major">Major Offense</option>
                      </select>
                    </label>
                  </div>

                  {/* Stage-Specific Handbook Milestone Fields */}
                  {(nextStatus === "Under Review" ||
                    nextStatus === "Resolved via Promissory Agreement") && (
                    <div className="grid grid-cols-1 items-end gap-3 rounded-xl border border-blue-100 bg-blue-50/40 p-3.5 sm:grid-cols-2">
                      <label className="block">
                        <span className="mb-1 block text-xs font-medium text-slate-700">
                          Date Students Notified{" "}
                          <span className="font-normal text-slate-500">
                            (within 3 days)
                          </span>
                        </span>
                        <input
                          className="field bg-white"
                          onChange={(e) => setNotificationDate(e.target.value)}
                          type="date"
                          value={notificationDate}
                        />
                      </label>
                      <label className="block">
                        <span className="mb-1 block text-xs font-medium text-slate-700">
                          Scheduled Meeting Date
                        </span>
                        <input
                          className="field bg-white"
                          onChange={(e) => setMeetingDate(e.target.value)}
                          type="date"
                          value={meetingDate}
                        />
                      </label>
                      {nextStatus === "Resolved via Promissory Agreement" && (
                        <label className="block sm:col-span-2">
                          <span className="mb-1 block text-xs font-medium text-slate-700">
                            Signed Agreement / Settlement Summary
                          </span>
                          <textarea
                            className="field min-h-20 resize-none bg-white"
                            onChange={(e) =>
                              setPromissoryAgreementNotes(e.target.value)
                            }
                            placeholder="Write what both students, the OSAS Director, and the Discipline Officer agreed on..."
                            value={promissoryAgreementNotes}
                          />
                        </label>
                      )}
                    </div>
                  )}

                  {nextStatus === "Preliminary Inquiry" && (
                    <div className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-3.5">
                      <label className="block">
                        <span className="mb-1 block text-xs font-medium text-slate-700">
                          Fact-Finding / Interview Date{" "}
                          <span className="font-normal text-slate-500">
                            (within 5 days)
                          </span>
                        </span>
                        <input
                          className="field bg-white sm:max-w-xs"
                          onChange={(e) =>
                            setPreliminaryInquiryDate(e.target.value)
                          }
                          type="date"
                          value={preliminaryInquiryDate}
                        />
                      </label>
                      <p className="mt-1.5 text-[11px] text-indigo-800">
                        Share a copy of the formal complaint with the College
                        Dean, Executive Director, and concerned Vice President.
                      </p>
                    </div>
                  )}

                  {(nextStatus === "Written Notice Issued" ||
                    nextStatus === "Elevated to SGDT") && (
                    <div className="grid grid-cols-1 items-end gap-3 rounded-xl border border-purple-100 bg-purple-50/40 p-3.5 sm:grid-cols-2">
                      <label className="block">
                        <span className="mb-1 block text-xs font-medium text-slate-700">
                          Date Written Notice Sent{" "}
                          <span className="font-normal text-slate-500">
                            (2-day notice)
                          </span>
                        </span>
                        <input
                          className="field bg-white"
                          onChange={(e) => setWrittenNoticeDate(e.target.value)}
                          type="date"
                          value={writtenNoticeDate}
                        />
                      </label>
                      <label className="block">
                        <span className="mb-1 block text-xs font-medium text-slate-700">
                          SGDT Hearing Date
                        </span>
                        <input
                          className="field bg-white"
                          onChange={(e) => setHearingDate(e.target.value)}
                          type="date"
                          value={hearingDate}
                        />
                      </label>
                      {nextStatus === "Elevated to SGDT" && (
                        <label className="block sm:col-span-2">
                          <span className="mb-1 block text-xs font-medium text-slate-700">
                            SGDT Hearing Findings &amp; Recommended Action
                          </span>
                          <textarea
                            className="field min-h-20 resize-none bg-white"
                            onChange={(e) => setHearingFindings(e.target.value)}
                            placeholder="Summarize the closed hearing findings, witnesses heard, and recommended sanction..."
                            value={hearingFindings}
                          />
                        </label>
                      )}
                    </div>
                  )}

                  <label className="block">
                    <span className="mb-1 block text-xs font-medium text-slate-700">
                      OSAS Review Notes
                    </span>
                    <textarea
                      className="field min-h-24 resize-none"
                      onChange={(e) => setResolutionNotes(e.target.value)}
                      placeholder="Document findings, CCTV review, witness verification, or reason for closing..."
                      value={resolutionNotes}
                    />
                  </label>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
                      onClick={() => setSelected(null)}
                      type="button"
                    >
                      Close
                    </button>
                    {selected.status !== "Converted to Violation" && (
                      <button
                        className="rounded-lg bg-[#0e7a3a] px-5 py-2 text-xs font-semibold text-white hover:bg-[#095929] disabled:opacity-60"
                        disabled={saving}
                        type="submit"
                      >
                        {saving ? "Saving..." : "Save Review"}
                      </button>
                    )}
                  </div>
                </form>
              ) : (
                <form className="space-y-4" onSubmit={handleConvert}>
                  <p className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-[11px] text-amber-900">
                    Converting this report creates an official pending violation
                    record and updates the identified student&apos;s clearance
                    status to <strong>Active Hold</strong>.
                  </p>

                  <label className="block">
                    <div className="mb-1 flex flex-wrap items-center justify-between gap-1">
                      <span className="text-xs font-medium text-slate-700">
                        Identify Enrolled Student Respondent{" "}
                        <span className="text-red-500">*</span>
                      </span>
                      {selected.reportedStudentNo &&
                        matchedStudentId &&
                        students.find((s) => s.id === matchedStudentId)
                          ?.studentId === selected.reportedStudentNo && (
                          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-[#0e7a3a]">
                            ✓ Auto-matched from ID {selected.reportedStudentNo}
                          </span>
                        )}
                    </div>
                    <select
                      className="field"
                      onChange={(e) => setMatchedStudentId(e.target.value)}
                      required
                      value={matchedStudentId}
                    >
                      <option value="">
                        — Select verified student from CHMSU directory —
                      </option>
                      {students.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.studentId} — {s.name} ({s.college} · {s.section})
                        </option>
                      ))}
                    </select>
                  </label>

                  {/* Locked & Auto-Populated Reported Handbook Offense(s) */}
                  <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                        <Lock className="text-[#0e7a3a]" size={13} />
                        {reportedOffenseIds.length > 0 && !reclassifyMode
                          ? `Reported Handbook Offense${reportedOffenseIds.length > 1 ? "s" : ""} (Auto-Locked)`
                          : "Select Official Handbook Offense"}
                      </span>
                      {reportedOffenseIds.length > 0 && (
                        <button
                          className="text-[11px] font-semibold text-[#0e7a3a] hover:underline"
                          onClick={() => {
                            if (reclassifyMode) {
                              setSelectedOffenseIds(reportedOffenseIds);
                              setReclassifyMode(false);
                            } else {
                              setReclassifyMode(true);
                            }
                          }}
                          type="button"
                        >
                          {reclassifyMode
                            ? "Restore Reported Offense(s)"
                            : "Reclassify (if fact-finding differed)"}
                        </button>
                      )}
                    </div>

                    {!reclassifyMode && reportedOffenseIds.length > 0 ? (
                      <div className="space-y-2">
                        {offenses
                          .filter((o) => reportedOffenseIds.includes(o.id))
                          .map((off) => {
                            const checked = selectedOffenseIds.includes(off.id);
                            const authority = getResponsibleAuthority(
                              off.nature || "Administrative",
                              off.category,
                            );
                            const autoRule = off.handbookNo
                              ? `CHMSU Handbook — ${off.category} Offense #${off.handbookNo} (${authority})`
                              : `CHMSU Student Handbook (${authority})`;
                            return (
                              <div
                                className="rounded-lg border border-emerald-200/80 bg-white p-2.5 text-xs"
                                key={off.id}
                              >
                                <div className="flex items-start gap-2.5">
                                  {reportedOffenseIds.length > 1 && (
                                    <input
                                      checked={checked}
                                      className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#0e7a3a]"
                                      onChange={() =>
                                        setSelectedOffenseIds((prev) =>
                                          prev.includes(off.id)
                                            ? prev.filter((id) => id !== off.id)
                                            : [...prev, off.id],
                                        )
                                      }
                                      type="checkbox"
                                    />
                                  )}
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span
                                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${severityStyles[off.category]}`}
                                      >
                                        {off.category}
                                      </span>
                                      {off.handbookNo && (
                                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-600">
                                          #{off.handbookNo}
                                        </span>
                                      )}
                                      <span className="font-semibold text-slate-900">
                                        {off.name}
                                      </span>
                                    </div>
                                    <p className="mt-1 text-[11px] text-slate-500">
                                      <strong>Rule &amp; Authority:</strong>{" "}
                                      {autoRule}
                                    </p>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <select
                          className="field bg-white"
                          onChange={(e) =>
                            setSelectedOffenseIds(
                              e.target.value ? [e.target.value] : [],
                            )
                          }
                          required
                          value={selectedOffenseIds[0] || ""}
                        >
                          {offenses
                            .filter((o) => o.isActive)
                            .map((o) => (
                              <option key={o.id} value={o.id}>
                                {o.handbookNo ? `#${o.handbookNo} ` : ""}[
                                {o.category}] {o.name}
                              </option>
                            ))}
                        </select>
                        {(() => {
                          const chosen = offenses.find(
                            (o) => o.id === selectedOffenseIds[0],
                          );
                          if (!chosen) return null;
                          const authority = getResponsibleAuthority(
                            chosen.nature || "Administrative",
                            chosen.category,
                          );
                          return (
                            <p className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-[11px] text-slate-600">
                              <strong>Auto-Assigned Rule &amp; Authority:</strong>{" "}
                              {chosen.handbookNo
                                ? `CHMSU Handbook — ${chosen.category} Offense #${chosen.handbookNo} (${authority})`
                                : `CHMSU Student Handbook (${authority})`}
                            </p>
                          );
                        })()}
                      </div>
                    )}
                  </div>

                  <label className="block">
                    <span className="mb-1 block text-xs font-medium text-slate-700">
                      OSAS Verification Note (appended to violation record)
                    </span>
                    <textarea
                      className="field min-h-20 resize-none"
                      onChange={(e) => setResolutionNotes(e.target.value)}
                      placeholder="e.g. Verified via Guard Logbook #112 and witness confirmation."
                      value={resolutionNotes}
                    />
                  </label>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
                      onClick={() => setConvertMode(false)}
                      type="button"
                    >
                      Back
                    </button>
                    <button
                      className="rounded-lg bg-[#0e7a3a] px-5 py-2 text-xs font-semibold text-white hover:bg-[#095929] disabled:opacity-60"
                      disabled={converting}
                      type="submit"
                    >
                      {converting
                        ? "Creating Official Case..."
                        : "Verify & Create Violation"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
