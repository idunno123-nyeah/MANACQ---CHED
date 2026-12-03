import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ClipboardList,
  FileWarning,
  MessageCircle,
  MessageSquareWarning,
  Search,
  Send,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "../api";
import {
  generateUniqueRecordId,
  getAppealBadgeMeta,
  getPhTodayIso,
  getStudentClearance,
  getViolationDisplayState,
  getViolationStatus,
  isWithinAppeal48Hours,
  locationOptions,
  officialAppealGrounds,
  studentProofBasisOptions,
  type Appeal,
  type IncidentReport,
  type Offense,
  type Screen,
  type Student,
  type Violation,
} from "./mock-data";

interface StudentPortalProps {
  studentId: string;
  records: Violation[];
  appeals: Appeal[];
  incidents?: IncidentReport[];
  offenses?: Offense[];
  onCreateAppeal: (appeal: Appeal) => Promise<void> | void;
  onCreateIncident?: (incident: IncidentReport) => Promise<void> | void;
  students?: Student[];
  navigate?: (screen: Screen, studentId?: string) => void;
}

const OTHER_INCIDENT_TYPE =
  "Other / General Safety Concern (For OSAS Classification)";

export function StudentPortal({
  studentId,
  records,
  appeals,
  incidents = [],
  offenses = [],
  onCreateAppeal,
  onCreateIncident,
  students = [],
  navigate,
}: StudentPortalProps) {
  const [activeTab, setActiveTab] = useState<"violations" | "report">(
    "violations",
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [appealRecord, setAppealRecord] = useState<Violation | null>(null);
  const [reason, setReason] = useState<string>(officialAppealGrounds[0]);
  const [details, setDetails] = useState("");
  const [attachment, setAttachment] = useState("");
  const [submittingAppeal, setSubmittingAppeal] = useState(false);

  const todayIso = getPhTodayIso();
  const activeHandbookOffenses = useMemo(
    () =>
      offenses
        .filter((o) => o.isActive)
        .sort((a, b) => (a.handbookNo ?? 999) - (b.handbookNo ?? 999)),
    [offenses],
  );

  // Student Incident Report form state (NO manual severity selector — system auto-flags!)
  const [incSelectedTypes, setIncSelectedTypes] = useState<string[]>([]);
  const [incSearch, setIncSearch] = useState("");
  const [incNatureFilter, setIncNatureFilter] = useState<
    "All" | "Personal" | "Academic" | "Administrative"
  >("All");
  const getDefaultCampusTime = () => {
    const now = new Date().toTimeString().slice(0, 5);
    if (now < "06:00") return "08:00";
    if (now > "19:00") return "19:00";
    return now;
  };
  const [incDate, setIncDate] = useState(todayIso);
  const [incTime, setIncTime] = useState(getDefaultCampusTime);
  const [incLocation, setIncLocation] = useState(locationOptions[0] || "");
  const [incRespondentMode, setIncRespondentMode] = useState<"known" | "unknown">(
    "known",
  );
  const [incReportedStudentNo, setIncReportedStudentNo] = useState("");
  const [incReportedName, setIncReportedName] = useState("");
  const [incReportedSection, setIncReportedSection] = useState("");
  const [idLookupState, setIdLookupState] = useState<
    "idle" | "loading" | "found" | "not_found" | "self"
  >("idle");
  const autoFilledFromIdRef = useRef(false);
  const [incUnknownUniform, setIncUnknownUniform] = useState(
    "Not sure / Civilian clothes",
  );
  const [incUnknownDesc, setIncUnknownDesc] = useState("");
  const [incProofBasis, setIncProofBasis] = useState<string>(
    studentProofBasisOptions[0],
  );
  const [incProofRef, setIncProofRef] = useState("");
  const [incWitness, setIncWitness] = useState("");
  const [incDescription, setIncDescription] = useState("");
  const [submittingIncident, setSubmittingIncident] = useState(false);

  const filteredHandbookOffenses = useMemo(() => {
    const q = incSearch.trim().toLowerCase();
    return activeHandbookOffenses.filter((o) => {
      const nature = o.nature || "Administrative";
      if (incNatureFilter !== "All" && nature !== incNatureFilter) {
        return false;
      }
      if (!q) return true;
      return (
        o.name.toLowerCase().includes(q) ||
        (o.description || "").toLowerCase().includes(q) ||
        (o.handbookNo ? `#${o.handbookNo}`.includes(q) || String(o.handbookNo) === q : false)
      );
    });
  }, [activeHandbookOffenses, incNatureFilter, incSearch]);

  const toggleIncidentType = (label: string) => {
    setIncSelectedTypes((prev) => {
      if (prev.includes(label)) {
        return prev.filter((item) => item !== label);
      }
      if (prev.length >= 5) {
        toast.error("You can select up to 5 incident types per report.");
        return prev;
      }
      return [...prev, label];
    });
  };

  const studentProfile =
    students.find((s) => s.id === studentId) ?? {
      id: studentId || "",
      studentId: "Unlinked",
      name: "Student Account",
      college: "COENG" as const,
      course: "Unlinked Student Record",
      section: "—",
      year: "—",
      email: "",
      phone: "",
      address: "",
      clearanceStatus: "Cleared" as const,
    };

  // Auto-fill reported student's name & section when an exact 8-digit CHMSU Student ID is entered
  useEffect(() => {
    if (incRespondentMode !== "known") {
      setIdLookupState("idle");
      return;
    }
    const digits = incReportedStudentNo.replace(/\D/g, "");
    if (digits.length < 8) {
      setIdLookupState("idle");
      if (autoFilledFromIdRef.current) {
        setIncReportedName("");
        setIncReportedSection("");
        autoFilledFromIdRef.current = false;
      }
      return;
    }
    if (digits === studentProfile.studentId) {
      setIdLookupState("self");
      if (autoFilledFromIdRef.current) {
        setIncReportedName("");
        setIncReportedSection("");
        autoFilledFromIdRef.current = false;
      }
      return;
    }
    let cancelled = false;
    setIdLookupState("loading");
    api
      .lookupStudentByNo(digits)
      .then((match) => {
        if (cancelled) return;
        if (match) {
          setIncReportedName(match.name);
          setIncReportedSection(
            match.college
              ? `${match.section} (${match.college})`
              : match.section,
          );
          autoFilledFromIdRef.current = true;
          setIdLookupState("found");
        } else {
          if (autoFilledFromIdRef.current) {
            setIncReportedName("");
            setIncReportedSection("");
            autoFilledFromIdRef.current = false;
          }
          setIdLookupState("not_found");
        }
      })
      .catch(() => {
        if (!cancelled) {
          setIdLookupState("idle");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [incReportedStudentNo, incRespondentMode, studentProfile.studentId]);

  const studentRecords = useMemo(
    () =>
      records.filter(
        (record) =>
          record.studentId === studentId && record.status !== "deleted",
      ),
    [records, studentId],
  );
  const studentAppeals = appeals.filter(
    (appeal) => appeal.studentId === studentId,
  );
  const myIncidents = incidents.filter(
    (inc) => inc.reporterStudentId === studentId,
  );
  const selected = studentRecords.find((record) => record.id === selectedId);
  const clearance = getStudentClearance(studentId, records);
  const unappealedPendingRecord = studentRecords.find(
    (rec) =>
      getViolationStatus(rec) === "pending" &&
      !studentAppeals.some((a) => a.violationId === rec.id),
  );
  const firstPendingRecord = studentRecords.find(
    (rec) => getViolationStatus(rec) === "pending",
  );

  const submitAppeal = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!appealRecord) return;
    if (reason.trim().length < 5) {
      toast.error("Summary of explanation must be at least 5 characters.");
      return;
    }
    if (details.trim().length < 15) {
      toast.error(
        "Detailed written statement must be at least 15 meaningful characters.",
      );
      return;
    }
    setSubmittingAppeal(true);
    try {
      const filedDate = getPhTodayIso();
      await onCreateAppeal({
        id: generateUniqueRecordId("APL"),
        violationId: appealRecord.id,
        studentId,
        studentName: appealRecord.studentName,
        submittedAt: filedDate,
        reason: reason.trim(),
        details: details.trim(),
        attachment: attachment.trim() || undefined,
        status: "Submitted",
        filedWithin48Hours: isWithinAppeal48Hours(appealRecord.date, filedDate),
      });
      setAppealRecord(null);
      setReason(officialAppealGrounds[0]);
      setDetails("");
      setAttachment("");
      toast.success("Appeal submitted. CHMSU OSAS has been notified.");
    } catch {
      // Error toast already shown by App
    } finally {
      setSubmittingAppeal(false);
    }
  };

  const submitIncident = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!onCreateIncident) return;
    if (incSelectedTypes.length === 0) {
      toast.error(
        "Please check at least one incident type (or select 'Other / General Safety Concern').",
      );
      return;
    }
    if (!incLocation) {
      toast.error("Please select the Talisay Campus facility.");
      return;
    }
    if (incDate > todayIso) {
      toast.error("Incident date cannot be in the future.");
      return;
    }
    if (!incTime || incTime < "06:00" || incTime > "19:00") {
      toast.error(
        "Incident time must be within CHMSU campus hours (6:00 AM – 7:00 PM).",
      );
      return;
    }

    let formattedInvolved = "";
    let cleanReportedNo: string | undefined = undefined;

    if (incRespondentMode === "known") {
      const idDigits = incReportedStudentNo.replace(/\D/g, "");
      const cleanName = incReportedName.trim();
      const cleanSection = incReportedSection.trim();
      if (idDigits.length > 0 && idDigits.length !== 8) {
        toast.error(
          "Reported Student ID must be exactly 8 digits (e.g., 20210831).",
        );
        return;
      }
      if (idDigits && idDigits === studentProfile.studentId) {
        toast.error(
          "Please enter the 8-digit Student ID of the student being reported, not your own ID.",
        );
        return;
      }
      if (!idDigits && cleanName.length < 3) {
        toast.error(
          "Enter the reported student's 8-digit Student ID or full name (at least 3 characters).",
        );
        return;
      }
      cleanReportedNo = idDigits || undefined;
      if (cleanName && idDigits) {
        formattedInvolved = cleanSection
          ? `${cleanName} (ID: ${idDigits} · ${cleanSection})`
          : `${cleanName} (ID: ${idDigits})`;
      } else if (idDigits) {
        formattedInvolved = cleanSection
          ? `Student ID: ${idDigits} (${cleanSection})`
          : `Student ID: ${idDigits}`;
      } else {
        formattedInvolved = cleanSection
          ? `${cleanName} (${cleanSection})`
          : cleanName;
      }
    } else {
      const cleanDesc = incUnknownDesc.trim();
      if (cleanDesc.length < 10) {
        toast.error(
          "Please provide an identifying description (at least 10 characters) so OSAS can verify via CCTV or schedules.",
        );
        return;
      }
      formattedInvolved = `[Unidentified — ${incUnknownUniform}] ${cleanDesc}`;
    }

    if (incDescription.trim().length < 15) {
      toast.error(
        "Please provide clear incident details (at least 15 characters) so OSAS can verify the report.",
      );
      return;
    }
    setSubmittingIncident(true);
    try {
      await onCreateIncident({
        id: generateUniqueRecordId("INC"),
        reporterStudentId: studentId || studentProfile.id,
        reporterName: studentProfile.name,
        reporterStudentNo: studentProfile.studentId,
        incidentType: incSelectedTypes.join(" | "),
        // Placeholder only — server authoritatively auto-classifies severity from Handbook + narrative
        category: "Minor",
        incidentDate: incDate,
        incidentTime: incTime,
        location: incLocation,
        reportedStudentNo: cleanReportedNo,
        involvedPerson: formattedInvolved,
        proofBasis: incProofBasis || undefined,
        proofReference:
          incProofBasis === "Campus CCTV Timestamp Reference"
            ? incProofRef.trim() || undefined
            : undefined,
        witness: incWitness.trim() || undefined,
        description: incDescription.trim(),
        status: "Pending Verification",
        submittedAt: todayIso,
      });
      setIncSelectedTypes([]);
      setIncSearch("");
      setIncNatureFilter("All");
      setIncRespondentMode("known");
      setIncReportedStudentNo("");
      setIncReportedName("");
      setIncReportedSection("");
      setIncUnknownUniform("Not sure / Civilian clothes");
      setIncUnknownDesc("");
      setIncProofRef("");
      setIncWitness("");
      setIncDescription("");
      toast.success(
        "Incident report submitted. The system automatically flagged its priority for CHMSU OSAS review.",
      );
    } catch {
      // Error toast already shown by App
    } finally {
      setSubmittingIncident(false);
    }
  };

  if (selected) {
    const recordAppeal = studentAppeals.find(
      (appeal) => appeal.violationId === selected.id,
    );
    const isCleared = getViolationStatus(selected) === "cleared";

    return (
      <div className="mx-auto max-w-4xl space-y-5">
        <button
          className="flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900"
          onClick={() => setSelectedId(null)}
        >
          <ChevronLeft size={15} /> Back to My Violations &amp; Clearance Tracker
        </button>

        <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-2xs">
          {(() => {
            const displayState = getViolationDisplayState(
              selected,
              recordAppeal,
            );
            return (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    {selected.offense} ({selected.id})
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Review your disciplinary case details, assigned sanction,
                    and clearance status.
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-0.5 text-xs font-semibold ${displayState.pillClass}`}
                >
                  {displayState.label}
                </span>
              </div>
            );
          })()}

          <div className="sis-info-box mt-4 space-y-2 p-4 text-xs">
            <div className="flex flex-col sm:flex-row sm:items-center">
              <span className="w-36 shrink-0 font-semibold text-[#0e7a3a]">
                Case Reference:
              </span>
              <span className="font-mono text-slate-700">{selected.id}</span>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center">
              <span className="w-36 shrink-0 font-semibold text-[#0e7a3a]">
                Facility &amp; Date:
              </span>
              <span className="text-slate-600">
                {selected.location} · {selected.date} at {selected.time}
              </span>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center">
              <span className="w-36 shrink-0 font-semibold text-[#0e7a3a]">
                Handbook Rule:
              </span>
              <span className="flex flex-wrap items-center gap-2 text-slate-600">
                <span>{selected.ruleSection}</span>
                {navigate && (
                  <button
                    className="font-semibold text-[#0e7a3a] hover:underline"
                    onClick={() => navigate("policies")}
                    type="button"
                  >
                    Read Full Policy →
                  </button>
                )}
              </span>
            </div>
            {selected.proofBasis && (
              <div className="flex flex-col sm:flex-row sm:items-center">
                <span className="w-36 shrink-0 font-semibold text-[#0e7a3a]">
                  Verification Basis:
                </span>
                <span className="text-slate-600">
                  {selected.proofBasis}
                  {selected.proofReference
                    ? ` (${selected.proofReference})`
                    : ""}
                </span>
              </div>
            )}
            <div className="flex flex-col sm:flex-row sm:items-center">
              <span className="w-36 shrink-0 font-semibold text-[#0e7a3a]">
                Sanction:
              </span>
              <span className="text-slate-600">
                {selected.sanction ?? "Awaiting sanction assignment"}
              </span>
            </div>
          </div>

          <div className="mt-5 border-t border-gray-100 pt-4">
            {recordAppeal ? (
              (() => {
                const appealMeta = getAppealBadgeMeta(
                  recordAppeal.status,
                  recordAppeal.decision,
                );
                return (
                  <div
                    className={`rounded-xl border p-4 text-xs ${appealMeta.cardClass}`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className={`font-bold ${appealMeta.titleClass}`}>
                          Appeal Status: {appealMeta.label}
                        </p>
                        {recordAppeal.decidedAt && (
                          <span className="text-[11px] text-slate-500">
                            · Decided {recordAppeal.decidedAt}
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-[11px] text-slate-500">
                        {recordAppeal.id}
                      </span>
                    </div>
                    {recordAppeal.escalationNotes && (
                      <p className="mt-2 text-slate-700">
                        <strong>Administration / Legal Referral:</strong>{" "}
                        {recordAppeal.escalationNotes}
                      </p>
                    )}
                    {recordAppeal.decisionReason && (
                      <p className="mt-2 text-slate-700">
                        <strong>Decision Notes ({recordAppeal.decision}):</strong>{" "}
                        {recordAppeal.decisionReason}
                      </p>
                    )}
                    {recordAppeal.status === "Decided" &&
                      !isCleared &&
                      (recordAppeal.decision === "Modified" ||
                        recordAppeal.decision === "Upheld") && (
                        <p className="mt-2.5 rounded-lg border border-amber-200/80 bg-white/80 px-3 py-2 text-[11px] font-medium text-amber-900">
                          <strong>Next Step:</strong>{" "}
                          {selected.sanction
                            ? `Complete your assigned sanction (${selected.sanction}) and coordinate with OSAS to verify completion so your clearance can be updated.`
                            : "Coordinate with the OSAS Discipline Officer for your final sanction compliance and clearance verification."}
                        </p>
                      )}
                  </div>
                );
              })()
            ) : !isCleared ? (
              <button
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0e7a3a] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#095929]"
                onClick={() => {
                  setSelectedId(null);
                  setAppealRecord(selected);
                }}
              >
                <MessageSquareWarning size={14} /> Submit Appeal
              </button>
            ) : (
              <p className="text-xs font-medium text-[#0e7a3a]">
                This case is already cleared and requires no appeal.
              </p>
            )}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Centered Header */}
      <div className="text-center">
        <h2 className="text-2xl font-bold text-slate-900">Student Portal</h2>
        <p className="mt-1 text-xs text-slate-500">
          Monitor your disciplinary clearance, file an appeal, or submit a
          campus incident report to OSAS.
        </p>
      </div>

      {/* Tab Switcher */}
      <div className="flex justify-center">
        <div className="inline-flex rounded-xl border border-gray-200 bg-white p-1 shadow-2xs">
          <button
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
              activeTab === "violations"
                ? "bg-[#0e7a3a] text-white"
                : "text-slate-600 hover:bg-gray-100"
            }`}
            onClick={() => setActiveTab("violations")}
            type="button"
          >
            <ClipboardList size={14} /> My Violations &amp; Clearance
          </button>
          <button
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
              activeTab === "report"
                ? "bg-[#0e7a3a] text-white"
                : "text-slate-600 hover:bg-gray-100"
            }`}
            onClick={() => setActiveTab("report")}
            type="button"
          >
            <FileWarning size={14} /> Report an Incident
            {myIncidents.length > 0 && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                  activeTab === "report"
                    ? "bg-white/20 text-white"
                    : "bg-emerald-50 text-[#0e7a3a]"
                }`}
              >
                {myIncidents.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {activeTab === "violations" ? (
        <div className="animate-tab space-y-6" key="tab-violations">
          {/* Main Progress & Callout Card */}
          <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-2xs sm:p-8">
            <h3 className="text-sm font-semibold text-slate-900">
              Clearance Progress
            </h3>

            {/* 4-Node Horizontal Stepper */}
            <div className="my-7 px-2 sm:px-8">
              <div className="relative flex items-center justify-between">
                <div
                  className={`absolute left-8 right-8 top-4 -z-0 h-1 ${
                    clearance === "cleared"
                      ? "bg-[#0e7a3a]"
                      : "bg-gradient-to-r from-[#0e7a3a] via-[#0e7a3a] to-[#c2851a]"
                  }`}
                />
                {[
                  { label: "ID Verified", done: true },
                  { label: "Recorded", done: true },
                  { label: "Notified", done: true },
                  {
                    label: clearance === "cleared" ? "Cleared" : "Pending",
                    done: clearance === "cleared",
                  },
                ].map((step) => (
                  <div
                    className="relative z-10 flex max-w-[78px] flex-col items-center gap-2 bg-white px-1 text-center sm:max-w-none sm:px-2"
                    key={step.label}
                  >
                    {step.done ? (
                      <span className="grid h-8 w-8 place-items-center rounded-full bg-[#0e7a3a] text-white ring-2 ring-[#0e7a3a] ring-offset-2">
                        <Check size={15} strokeWidth={3} />
                      </span>
                    ) : (
                      <span className="grid h-8 w-8 place-items-center rounded-full bg-[#c2851a] text-white ring-2 ring-[#c2851a] ring-offset-2">
                        <span className="text-sm font-black">!</span>
                      </span>
                    )}
                    <span
                      className={`text-[10px] leading-tight sm:text-[11px] ${
                        step.done
                          ? "font-medium text-slate-700"
                          : "font-semibold text-[#b4690e]"
                      }`}
                    >
                      {step.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {clearance === "pending" ? (
              (() => {
                const activeAppealForFirst = firstPendingRecord
                  ? appeals.find(
                      (a) =>
                        a.violationId === firstPendingRecord.id &&
                        a.status !== "Decided",
                    )
                  : undefined;
                const allPendingOnAppeal =
                  !unappealedPendingRecord && Boolean(activeAppealForFirst);
                const pendingSanctionRecord = studentRecords.find(
                  (r) =>
                    getViolationStatus(r) === "pending" && Boolean(r.sanction),
                );
                return (
                  <div
                    className={`rounded-xl border px-6 py-8 text-center ${
                      allPendingOnAppeal
                        ? "border-purple-200 bg-purple-50/70"
                        : "border-[#e5d0ae] bg-[#f7f0e4]"
                    }`}
                  >
                    <div
                      className={`mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full ${
                        allPendingOnAppeal
                          ? "bg-purple-100 text-purple-800"
                          : "bg-[#eddabb] text-[#b4690e]"
                      }`}
                    >
                      <AlertCircle size={24} />
                    </div>
                    <span
                      className={`inline-block rounded-full border px-3 py-0.5 text-[10px] font-medium ${
                        allPendingOnAppeal
                          ? "border-purple-200 bg-purple-100 text-purple-900"
                          : "border-[#e2c89c] bg-[#f3e6cf] text-[#9a5b13]"
                      }`}
                    >
                      {allPendingOnAppeal
                        ? `Active Appeal · ${activeAppealForFirst?.status}`
                        : pendingSanctionRecord
                          ? "Pending Sanction Completion"
                          : "Awaiting OSAS Sanction"}
                    </span>
                    <h4
                      className={`mt-2.5 text-lg font-bold ${
                        allPendingOnAppeal
                          ? "text-purple-900"
                          : "text-[#b4690e]"
                      }`}
                    >
                      {allPendingOnAppeal
                        ? "Clearance Pending Appeal Decision"
                        : pendingSanctionRecord
                          ? "Action Required: Complete Assigned Sanction"
                          : "Pending OSAS Sanction Review"}
                    </h4>
                    <p
                      className={`mx-auto mt-2 max-w-lg text-xs leading-relaxed ${
                        allPendingOnAppeal
                          ? "text-purple-900/90"
                          : "text-[#b4690e]/90"
                      }`}
                    >
                      {allPendingOnAppeal ? (
                        <>
                          Your disciplinary case under Student ID (
                          <strong className="font-mono">
                            {studentProfile.studentId}
                          </strong>
                          ) is currently under active appeal (
                          <strong>{activeAppealForFirst?.id}</strong> —{" "}
                          <strong>{activeAppealForFirst?.status}</strong>).
                          Clearance remains on hold while OSAS / University
                          Administration completes the appeal review.
                        </>
                      ) : pendingSanctionRecord ? (
                        <>
                          You have an assigned sanction (
                          <strong>{pendingSanctionRecord.sanction}</strong>)
                          under Student ID (
                          <strong className="font-mono">
                            {studentProfile.studentId}
                          </strong>
                          ) that has not been verified complete yet. Coordinate
                          with the OSAS Student Discipline Unit on the Talisay
                          Campus once completed to clear your record.
                        </>
                      ) : (
                        <>
                          You have an active disciplinary record under Student
                          ID (
                          <strong className="font-mono">
                            {studentProfile.studentId}
                          </strong>
                          ) awaiting OSAS sanction assignment. Coordinate with
                          OSAS or submit an appeal below if you wish to contest
                          the case.
                        </>
                      )}
                    </p>
                    {unappealedPendingRecord ? (
                      <button
                        className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-[#0e7a3a] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#095929]"
                        onClick={() => setAppealRecord(unappealedPendingRecord)}
                        type="button"
                      >
                        <MessageCircle size={14} /> Submit Appeal (
                        {unappealedPendingRecord.id})
                      </button>
                    ) : firstPendingRecord ? (
                      <button
                        className={`mt-5 inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white transition ${
                          allPendingOnAppeal
                            ? "bg-purple-700 hover:bg-purple-800"
                            : "bg-[#0e7a3a] hover:bg-[#095929]"
                        }`}
                        onClick={() => setSelectedId(firstPendingRecord.id)}
                        type="button"
                      >
                        <MessageCircle size={14} />{" "}
                        {allPendingOnAppeal
                          ? "View Pending Case & Appeal Status"
                          : "View Case & Sanction Details"}
                      </button>
                    ) : null}
                  </div>
                );
              })()
            ) : (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-6 py-7 text-center">
                <h4 className="text-base font-bold text-[#0e7a3a]">
                  Disciplinary Clearance Verified
                </h4>
                <p className="mx-auto mt-1 max-w-md text-xs text-slate-600">
                  All disciplinary obligations for Student ID{" "}
                  <strong className="font-mono">
                    {studentProfile.studentId}
                  </strong>{" "}
                  are resolved and cleared for enrollment and Registrar release.
                </p>
              </div>
            )}
          </section>

          {/* Student Profile & Conduct Checklist */}
          <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-2xs">
            <h3 className="text-sm font-semibold text-slate-900">
              Student Profile &amp; Conduct Checklist
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Review your academic program details and complete disciplinary
              case history.
            </p>

            <div className="sis-info-box mt-4 space-y-2 p-4 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center">
                <span className="w-32 shrink-0 font-semibold text-[#0e7a3a]">
                  Program:
                </span>
                <span className="text-slate-600">
                  {studentProfile.course} ({studentProfile.college})
                </span>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center">
                <span className="w-32 shrink-0 font-semibold text-[#0e7a3a]">
                  Student ID:
                </span>
                <span className="font-mono text-slate-600">
                  {studentProfile.studentId} · {studentProfile.section}
                </span>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center">
                <span className="w-32 shrink-0 font-semibold text-[#0e7a3a]">
                  Handbook Basis:
                </span>
                <span className="text-slate-600">
                  CHMSU Student Handbook — School Disciplinary Measures, Offenses and Penalties
                </span>
              </div>
            </div>

            <div className="mt-5 rounded-xl border border-gray-200 bg-white p-4">
              <div className="mb-3 flex items-center justify-between">
                <h4 className="text-sm font-semibold text-slate-900">
                  Recorded Disciplinary Cases
                </h4>
                <span className="text-xs text-slate-600">
                  Total Cases: {studentRecords.length}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-xs">
                  <thead>
                    <tr className="border-b border-gray-100 text-left font-semibold text-slate-800">
                      <th className="px-3 py-3">Case Code</th>
                      <th className="px-3 py-3">Infraction Title</th>
                      <th className="px-3 py-3">Talisay Facility</th>
                      <th className="px-3 py-3 text-center">Date</th>
                      <th className="px-3 py-3 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {studentRecords.length === 0 ? (
                      <tr>
                        <td
                          className="px-3 py-8 text-center text-slate-400"
                          colSpan={5}
                        >
                          No disciplinary cases recorded under your Student ID.
                        </td>
                      </tr>
                    ) : (
                      studentRecords.map((record) => {
                        const recAppeal = appeals.find(
                          (a) => a.violationId === record.id,
                        );
                        const displayState = getViolationDisplayState(
                          record,
                          recAppeal,
                        );
                        const showDecidedAppealSub =
                          recAppeal?.status === "Decided" &&
                          displayState.key !== "cleared" &&
                          Boolean(recAppeal.decision);
                        return (
                          <tr
                            className="cursor-pointer transition hover:bg-gray-50"
                            key={record.id}
                            onClick={() => setSelectedId(record.id)}
                          >
                            <td className="px-3 py-3.5 font-mono text-slate-700">
                              {record.id}
                            </td>
                            <td className="px-3 py-3.5 text-slate-700">
                              {record.offense}
                            </td>
                            <td className="px-3 py-3.5 text-slate-600">
                              {record.location}
                            </td>
                            <td className="px-3 py-3.5 text-center text-slate-600">
                              {record.date}
                            </td>
                            <td className="px-3 py-3.5 text-center">
                              <div className="flex flex-col items-center gap-1">
                                <span
                                  className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${displayState.pillClass}`}
                                >
                                  {displayState.label}
                                </span>
                                {showDecidedAppealSub && (
                                  <span className="text-[10px] font-medium text-slate-500">
                                    Appeal: {recAppeal?.decision}
                                  </span>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </div>
      ) : (
        <div className="animate-tab space-y-6" key="tab-report">
          <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-2xs">
            <h3 className="text-sm font-semibold text-slate-900">
              Submit a Campus Incident Report to OSAS
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Report misconduct, vandalism, or campus safety concerns on the
              Talisay Campus. Select what happened—the system automatically
              flags severity based on the CHMSU Student Handbook, and OSAS
              officers verify every report before any disciplinary record is
              created.
            </p>

            <form className="mt-5 space-y-4" onSubmit={submitIncident}>
              {/* Full-Width Searchable Checkbox Incident Picker */}
              <div className="rounded-xl border border-gray-200 bg-gray-50/50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-semibold text-slate-800">
                      Type of Incident(s){" "}
                      <span className="text-red-500">*</span>
                    </span>
                    <p className="text-[11px] text-slate-500">
                      Search and check all that apply (up to 5). Severity is
                      automatically flagged by the system.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        incSelectedTypes.length > 0
                          ? "bg-emerald-100 text-[#0e7a3a]"
                          : "bg-gray-200 text-slate-600"
                      }`}
                    >
                      {incSelectedTypes.length} selected
                    </span>
                    {incSelectedTypes.length > 0 && (
                      <button
                        className="text-[11px] font-semibold text-slate-500 hover:text-red-600"
                        onClick={() => setIncSelectedTypes([])}
                        type="button"
                      >
                        Clear all
                      </button>
                    )}
                  </div>
                </div>

                {/* Selected Chips Bar */}
                {incSelectedTypes.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {incSelectedTypes.map((label) => (
                      <span
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-[#0e7a3a]"
                        key={label}
                      >
                        <span className="max-w-xs truncate sm:max-w-md">
                          {label}
                        </span>
                        <button
                          aria-label={`Remove ${label}`}
                          className="rounded hover:bg-emerald-200/70"
                          onClick={() => toggleIncidentType(label)}
                          type="button"
                        >
                          <X size={12} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                {/* Search + Quick Category Filter Pills */}
                <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-center">
                  <div className="relative flex-1">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                      size={14}
                    />
                    <input
                      className="field bg-white py-2 pl-8 pr-3 text-xs"
                      onChange={(e) => setIncSearch(e.target.value)}
                      placeholder="Search by keyword (e.g., bullying, smoking, cheating, theft, ID, dress code)..."
                      type="search"
                      value={incSearch}
                    />
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {(
                      [
                        { key: "All", label: "All" },
                        { key: "Personal", label: "Personal / Safety" },
                        { key: "Academic", label: "Academic" },
                        { key: "Administrative", label: "Campus Rules" },
                      ] as const
                    ).map((pill) => (
                      <button
                        className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                          incNatureFilter === pill.key
                            ? "bg-[#0e7a3a] text-white"
                            : "border border-gray-200 bg-white text-slate-600 hover:bg-gray-100"
                        }`}
                        key={pill.key}
                        onClick={() => setIncNatureFilter(pill.key)}
                        type="button"
                      >
                        {pill.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Scrollable Checkbox List */}
                <div className="mt-3 max-h-60 divide-y divide-gray-100 overflow-y-auto rounded-xl border border-gray-200 bg-white">
                  {filteredHandbookOffenses.length === 0 ? (
                    <div className="px-4 py-6 text-center text-xs text-slate-400">
                      No handbook offenses match &ldquo;{incSearch}&rdquo;. You
                      can check <strong>Other / General Safety Concern</strong>{" "}
                      below so OSAS can classify it.
                    </div>
                  ) : (
                    filteredHandbookOffenses.map((o) => {
                      const checked = incSelectedTypes.includes(o.name);
                      const natureLabel =
                        o.nature === "Administrative"
                          ? "Campus Rules"
                          : o.nature || "Campus Rules";
                      return (
                        <label
                          className={`flex cursor-pointer items-start gap-3 px-3.5 py-2.5 text-xs transition ${
                            checked
                              ? "bg-emerald-50/70"
                              : "hover:bg-gray-50"
                          }`}
                          key={o.id}
                        >
                          <input
                            checked={checked}
                            className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#0e7a3a]"
                            onChange={() => toggleIncidentType(o.name)}
                            type="checkbox"
                          />
                          <span className="min-w-0 flex-1 leading-snug text-slate-800">
                            {o.handbookNo && (
                              <span className="mr-1.5 inline-block rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-600">
                                #{o.handbookNo}
                              </span>
                            )}
                            <span className={checked ? "font-semibold text-[#0e7a3a]" : ""}>
                              {o.name}
                            </span>
                          </span>
                          <span className="shrink-0 rounded-full border border-gray-200 bg-gray-50 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                            {natureLabel}
                          </span>
                        </label>
                      );
                    })
                  )}

                  {/* Pinned "Other" Fallback Checkbox */}
                  <label
                    className={`flex cursor-pointer items-start gap-3 border-t-2 border-gray-100 px-3.5 py-2.5 text-xs transition ${
                      incSelectedTypes.includes(OTHER_INCIDENT_TYPE)
                        ? "bg-amber-50/70"
                        : "bg-gray-50/60 hover:bg-gray-100/70"
                    }`}
                  >
                    <input
                      checked={incSelectedTypes.includes(OTHER_INCIDENT_TYPE)}
                      className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#0e7a3a]"
                      onChange={() => toggleIncidentType(OTHER_INCIDENT_TYPE)}
                      type="checkbox"
                    />
                    <span className="min-w-0 flex-1 leading-snug font-medium text-slate-700">
                      {OTHER_INCIDENT_TYPE}
                    </span>
                    <span className="shrink-0 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-800">
                      OSAS Review
                    </span>
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-slate-700">
                    Date of Incident <span className="text-red-500">*</span>
                  </span>
                  <input
                    className="field"
                    max={todayIso}
                    onChange={(e) => setIncDate(e.target.value)}
                    required
                    type="date"
                    value={incDate}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-slate-700">
                    Approximate Time{" "}
                    <span className="font-normal text-slate-500">
                      (6 AM–7 PM)
                    </span>{" "}
                    <span className="text-red-500">*</span>
                  </span>
                  <input
                    className="field"
                    max="19:00"
                    min="06:00"
                    onChange={(e) => setIncTime(e.target.value)}
                    required
                    type="time"
                    value={incTime}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-slate-700">
                    Talisay Campus Facility{" "}
                    <span className="text-red-500">*</span>
                  </span>
                  <select
                    className="field"
                    onChange={(e) => setIncLocation(e.target.value)}
                    required
                    value={incLocation}
                  >
                    {locationOptions.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Student Being Reported: Known Student (ID / Name) vs Unidentified Option */}
              <div className="rounded-xl border border-gray-200 bg-gray-50/50 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-semibold text-slate-800">
                      Student Being Reported{" "}
                      <span className="text-red-500">*</span>
                    </span>
                    <p className="text-[11px] text-slate-500">
                      Enter the student&apos;s 8-digit Student ID or name, or
                      switch to unidentified if you don&apos;t know who they
                      are.
                    </p>
                  </div>
                  <div className="inline-flex rounded-lg border border-gray-200 bg-white p-0.5 text-[11px] font-semibold">
                    <button
                      className={`rounded-md px-3 py-1 transition ${
                        incRespondentMode === "known"
                          ? "bg-[#0e7a3a] text-white"
                          : "text-slate-600 hover:bg-gray-100"
                      }`}
                      onClick={() => setIncRespondentMode("known")}
                      type="button"
                    >
                      I Know the Student
                    </button>
                    <button
                      className={`rounded-md px-3 py-1 transition ${
                        incRespondentMode === "unknown"
                          ? "bg-[#0e7a3a] text-white"
                          : "text-slate-600 hover:bg-gray-100"
                      }`}
                      onClick={() => setIncRespondentMode("unknown")}
                      type="button"
                    >
                      Unidentified Student
                    </button>
                  </div>
                </div>

                {incRespondentMode === "known" ? (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-3">
                      <label className="block">
                        <span className="mb-1 block text-xs font-medium text-slate-700">
                          8-Digit Student ID Number
                        </span>
                        <input
                          className="field bg-white font-mono"
                          inputMode="numeric"
                          maxLength={8}
                          onChange={(e) =>
                            setIncReportedStudentNo(
                              e.target.value.replace(/\D/g, "").slice(0, 8),
                            )
                          }
                          placeholder="e.g. 20210831"
                          value={incReportedStudentNo}
                        />
                      </label>
                      <label className="block">
                        <span className="mb-1 block text-xs font-medium text-slate-700">
                          Student Name
                        </span>
                        <input
                          className="field bg-white"
                          maxLength={120}
                          onChange={(e) => {
                            autoFilledFromIdRef.current = false;
                            setIncReportedName(e.target.value);
                          }}
                          placeholder="Auto-fills when 8-digit ID is entered"
                          value={incReportedName}
                        />
                      </label>
                      <label className="block">
                        <span className="mb-1 block text-xs font-medium text-slate-700">
                          Course / Section (Optional)
                        </span>
                        <input
                          className="field bg-white"
                          maxLength={60}
                          onChange={(e) => {
                            autoFilledFromIdRef.current = false;
                            setIncReportedSection(e.target.value);
                          }}
                          placeholder="Auto-fills when 8-digit ID is entered"
                          value={incReportedSection}
                        />
                      </label>
                    </div>
                    {idLookupState === "loading" && (
                      <p className="text-[11px] text-slate-500">
                        Looking up 8-digit CHMSU Student ID...
                      </p>
                    )}
                    {idLookupState === "found" && (
                      <p className="text-[11px] font-semibold text-[#0e7a3a]">
                        ✓ Enrolled CHMSU student matched — name and section
                        auto-filled.
                      </p>
                    )}
                    {idLookupState === "not_found" && (
                      <p className="text-[11px] font-medium text-amber-800">
                        No enrolled student found for ID{" "}
                        <span className="font-mono">{incReportedStudentNo}</span>
                        . Double-check the ID or enter their name manually.
                      </p>
                    )}
                    {idLookupState === "self" && (
                      <p className="text-[11px] font-medium text-red-600">
                        That is your own Student ID — please enter the Student
                        ID of the student being reported.
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-3">
                    <label className="block">
                      <span className="mb-1 block text-xs font-medium text-slate-700">
                        Uniform / College Observed
                      </span>
                      <select
                        className="field bg-white"
                        onChange={(e) => setIncUnknownUniform(e.target.value)}
                        value={incUnknownUniform}
                      >
                        <option value="Not sure / Civilian clothes">
                          Not sure / Civilian clothes
                        </option>
                        <option value="COENG Uniform">COENG Uniform</option>
                        <option value="CIT Workshop / Uniform">
                          CIT Workshop / Uniform
                        </option>
                        <option value="COED Uniform">COED Uniform</option>
                        <option value="CAS Uniform">CAS Uniform</option>
                        <option value="CBMA Uniform">CBMA Uniform</option>
                        <option value="PE / NSTP Uniform">
                          PE / NSTP Uniform
                        </option>
                      </select>
                    </label>
                    <label className="block sm:col-span-2">
                      <span className="mb-1 block text-xs font-medium text-slate-700">
                        Identifying Description{" "}
                        <span className="font-normal text-slate-500">
                          (for CCTV / OSAS)
                        </span>{" "}
                        <span className="text-red-500">*</span>
                      </span>
                      <input
                        className="field bg-white"
                        maxLength={200}
                        onChange={(e) => setIncUnknownDesc(e.target.value)}
                        placeholder="e.g. Male student with black backpack near Table 4 who exited toward ETG stairs"
                        required
                        value={incUnknownDesc}
                      />
                    </label>
                  </div>
                )}
              </div>

              <div
                className={`grid grid-cols-1 items-end gap-4 ${
                  incProofBasis === "Campus CCTV Timestamp Reference"
                    ? "sm:grid-cols-3"
                    : "sm:grid-cols-2"
                }`}
              >
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-slate-700">
                    Proof / Verification Basis
                  </span>
                  <select
                    className="field"
                    onChange={(e) => {
                      const next = e.target.value;
                      setIncProofBasis(next);
                      if (next !== "Campus CCTV Timestamp Reference") {
                        setIncProofRef("");
                      }
                    }}
                    value={incProofBasis}
                  >
                    {studentProofBasisOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </label>
                {incProofBasis === "Campus CCTV Timestamp Reference" && (
                  <label className="block">
                    <span className="mb-1 block text-xs font-medium text-slate-700">
                      CCTV Camera &amp; Timestamp
                    </span>
                    <input
                      className="field"
                      maxLength={200}
                      onChange={(e) => setIncProofRef(e.target.value)}
                      placeholder="e.g. CCTV Cam 4 @ 14:20"
                      value={incProofRef}
                    />
                  </label>
                )}
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-slate-700">
                    Witness(es) (Optional)
                  </span>
                  <input
                    className="field"
                    maxLength={150}
                    onChange={(e) => setIncWitness(e.target.value)}
                    placeholder="Name or role of witness"
                    value={incWitness}
                  />
                </label>
              </div>

              <label className="block">
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-700">
                    Incident Details / Narrative{" "}
                    <span className="text-red-500">*</span>
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {incDescription.trim().length} / 15 min chars
                  </span>
                </div>
                <textarea
                  className="field min-h-28 resize-none"
                  maxLength={2000}
                  minLength={15}
                  onChange={(e) => setIncDescription(e.target.value)}
                  placeholder="Describe clearly what happened, who was involved, and any immediate actions taken..."
                  required
                  value={incDescription}
                />
              </label>

              <div className="flex justify-end">
                <button
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0e7a3a] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#095929] disabled:opacity-60"
                  disabled={submittingIncident}
                  type="submit"
                >
                  <Send size={14} />{" "}
                  {submittingIncident
                    ? "Submitting Report..."
                    : "Submit Incident Report"}
                </button>
              </div>
            </form>
          </section>

          {/* My Submitted Incident Reports */}
          <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-2xs">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                My Submitted Incident Reports
              </h3>
              <span className="text-xs text-slate-500">
                Total: {myIncidents.length}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-xs">
                <thead>
                  <tr className="border-b border-gray-100 text-left font-semibold text-slate-800">
                    <th className="px-3 py-2.5">Report ID</th>
                    <th className="px-3 py-2.5">Facility &amp; Date</th>
                    <th className="px-3 py-2.5">Summary</th>
                    <th className="px-3 py-2.5 text-center">OSAS Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {myIncidents.length === 0 ? (
                    <tr>
                      <td
                        className="px-3 py-8 text-center text-slate-400"
                        colSpan={4}
                      >
                        You have not submitted any campus incident reports yet.
                      </td>
                    </tr>
                  ) : (
                    myIncidents.map((inc) => (
                      <tr key={inc.id}>
                        <td className="px-3 py-3 font-mono font-semibold text-slate-700">
                          {inc.id}
                        </td>
                        <td className="px-3 py-3 text-slate-600">
                          <p className="font-medium text-slate-800">
                            {inc.location}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {inc.incidentDate} · {inc.incidentTime}
                          </p>
                        </td>
                        <td className="max-w-xs px-3 py-3 text-slate-600">
                          {inc.incidentType && (
                            <div className="mb-1 flex flex-wrap gap-1">
                              {inc.incidentType.split("|").map((t) => (
                                <span
                                  className="inline-block max-w-[260px] truncate rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#0e7a3a]"
                                  key={t.trim()}
                                  title={t.trim()}
                                >
                                  {t.trim()}
                                </span>
                              ))}
                            </div>
                          )}
                          <p className="truncate font-medium text-slate-800">
                            {inc.involvedPerson}
                          </p>
                          <p className="truncate text-[11px] text-slate-500">
                            {inc.description}
                          </p>
                          {inc.remedySought && (
                            <p className="mt-0.5 truncate text-[11px] text-slate-500">
                              <span className="font-semibold text-slate-600">
                                Remedy:
                              </span>{" "}
                              {inc.remedySought}
                            </p>
                          )}
                          {(inc.meetingDate ||
                            inc.preliminaryInquiryDate ||
                            inc.writtenNoticeDate ||
                            inc.hearingDate) && (
                            <p className="mt-1 text-[11px] font-medium text-blue-700">
                              {inc.hearingDate
                                ? `SGDT Hearing: ${inc.hearingDate}`
                                : inc.writtenNoticeDate
                                  ? `Written Notice Issued: ${inc.writtenNoticeDate}`
                                  : inc.preliminaryInquiryDate
                                    ? `Preliminary Inquiry: ${inc.preliminaryInquiryDate}`
                                    : `Informal Meeting: ${inc.meetingDate}`}
                            </p>
                          )}
                          {inc.resolutionNotes && (
                            <p className="mt-1 text-[11px] font-medium text-[#0e7a3a]">
                              OSAS Note: {inc.resolutionNotes}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-3 text-center">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                              inc.status === "Resolved via Promissory Agreement"
                                ? "badge-cleared"
                                : inc.status === "Converted to Violation"
                                  ? "border border-blue-200 bg-blue-50 text-blue-800"
                                  : inc.status === "Elevated to SGDT" ||
                                      inc.status === "Written Notice Issued"
                                    ? "border border-purple-200 bg-purple-50 text-purple-800"
                                    : inc.status === "Preliminary Inquiry"
                                      ? "border border-indigo-200 bg-indigo-50 text-indigo-800"
                                      : inc.status === "Closed"
                                        ? "bg-gray-100 text-slate-600"
                                        : "badge-pending"
                            }`}
                          >
                            {inc.status === "Converted to Violation"
                              ? "Official Case Opened"
                              : inc.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {appealRecord && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <button
            aria-label="Close appeal form"
            className="animate-backdrop absolute inset-0 bg-slate-950/40"
            onClick={() => setAppealRecord(null)}
          />
          <section className="animate-modal relative z-10 w-full max-w-lg rounded-2xl border border-gray-200 bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-gray-100 px-6 py-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Submit Appeal
                </h3>
                <p className="text-xs text-slate-500">{appealRecord.id}</p>
              </div>
              <button
                aria-label="Close"
                className="rounded-lg p-1 text-slate-400 hover:bg-gray-100"
                onClick={() => setAppealRecord(null)}
              >
                <X size={18} />
              </button>
            </div>
            <form className="space-y-4 p-6" onSubmit={submitAppeal}>
              {(() => {
                const within48 = isWithinAppeal48Hours(
                  appealRecord.date,
                  todayIso,
                );
                return (
                  <div
                    className={`rounded-xl border p-3 text-[11px] leading-relaxed ${
                      within48
                        ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
                        : "border-amber-200 bg-amber-50/70 text-amber-900"
                    }`}
                  >
                    <p>
                      <strong>Official CHMSU Appeal Policy (Section I-B.5):</strong>{" "}
                      Appeals from an SGDT / OSAS decision must be filed within{" "}
                      <strong>48 hours</strong> of the decision date on one of
                      the four recognized handbook grounds below.
                    </p>
                    <p className="mt-1 font-semibold">
                      {within48
                        ? "Status: Filed within the 48-hour appeal window."
                        : "Notice: More than 48 hours have elapsed since the case date — OSAS / Administration will review whether late filing is accepted."}
                    </p>
                  </div>
                );
              })()}
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-slate-700">
                  Official Ground for Appeal{" "}
                  <span className="text-red-500">*</span>
                </span>
                <select
                  className="field"
                  onChange={(event) => setReason(event.target.value)}
                  required
                  value={reason}
                >
                  {officialAppealGrounds.map((ground) => (
                    <option key={ground} value={ground}>
                      {ground}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-slate-700">
                  Detailed Written Statement{" "}
                  <span className="text-red-500">*</span>
                </span>
                <textarea
                  className="field min-h-28 resize-none"
                  onChange={(event) => setDetails(event.target.value)}
                  placeholder="Provide factual context and any supporting details..."
                  required
                  value={details}
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-slate-700">
                  Supporting Document Reference (optional)
                </span>
                <input
                  className="field"
                  onChange={(event) => setAttachment(event.target.value)}
                  placeholder="e.g. Validated_ID_Receipt.pdf"
                  value={attachment}
                />
              </label>
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
                  onClick={() => setAppealRecord(null)}
                  type="button"
                >
                  Cancel
                </button>
                <button
                  className="rounded-lg bg-[#0e7a3a] px-5 py-2 text-xs font-semibold text-white hover:bg-[#095929] disabled:opacity-60"
                  disabled={submittingAppeal}
                  type="submit"
                >
                  {submittingAppeal ? "Submitting..." : "Submit to OSAS"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
