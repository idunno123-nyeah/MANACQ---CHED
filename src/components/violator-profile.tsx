import { useState, type ReactNode } from "react";
import {
  AlertCircle,
  BookOpen,
  CalendarDays,
  CheckCircle,
  ChevronLeft,
  FileText,
  Mail,
  MapPin,
  PlusCircle,
  RotateCcw,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "../api";
import {
  getAppealBadgeMeta,
  getPhTodayIso,
  getPrescribedHandbookPenalty,
  getViolationDisplayState,
  getViolationStatus,
  isDismissedOnAppeal,
  type ActivityLog,
  type Appeal,
  type Sanction,
  type Screen,
  type Student,
  type Violation,
} from "./mock-data";

interface ViolatorProfileProps {
  studentId: string;
  navigate: (screen: Screen, studentId?: string) => void;
  records: Violation[];
  appeals?: Appeal[];
  onUpdate: (record: Violation) => Promise<void> | void;
  onLogActivity?: (
    action: string,
    type?: ActivityLog["type"],
  ) => Promise<void>;
  verifierName: string;
  students?: Student[];
  sanctions?: Sanction[];
}

const statusStyles: Record<string, string> = {
  pending: "badge-pending",
  cleared: "badge-cleared",
  deleted: "bg-slate-100 text-slate-400 border border-slate-200",
};

const categoryStyles: Record<string, string> = {
  Minor: "badge-minor",
  Major: "badge-major",
};

function Modal({
  isOpen,
  onClose,
  title,
  children,
}: {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <button
        aria-label="Close modal"
        className="animate-backdrop absolute inset-0 bg-slate-950/55 backdrop-blur-sm"
        onClick={onClose}
      />
      <section
        aria-modal="true"
        className="animate-modal relative z-10 w-full max-w-md rounded-2xl bg-white shadow-2xl"
        role="dialog"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h3 className="font-bold text-slate-800">{title}</h3>
          <button
            aria-label="Close"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>
        <div className="px-6 py-5">{children}</div>
      </section>
    </div>
  );
}

export function ViolatorProfile({
  studentId,
  navigate,
  records,
  appeals = [],
  onUpdate,
  onLogActivity,
  verifierName,
  students = [],
  sanctions = [],
}: ViolatorProfileProps) {
  const student = students.find((item) => item.id === studentId);
  const violations = records.filter((item) => item.studentId === studentId);
  const [showSanctionModal, setShowSanctionModal] = useState(false);
  const [showNotifyModal, setShowNotifyModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(
    null,
  );
  const [selectedViolation, setSelectedViolation] = useState<string | null>(
    null,
  );
  const [selectedSanction, setSelectedSanction] = useState("");
  const [notifyMessage, setNotifyMessage] = useState("");
  const [completionViolation, setCompletionViolation] =
    useState<Violation | null>(null);
  const [completionDate, setCompletionDate] = useState(getPhTodayIso());
  const [completionNotes, setCompletionNotes] = useState("");
  const [modalSaving, setModalSaving] = useState(false);
  const [profileLocation, setProfileLocation] = useState("all");

  if (!student) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-slate-400">
        <AlertCircle className="mb-4 opacity-40" size={40} />
        <p className="font-semibold">Student not found.</p>
        <button
          className="mt-4 text-sm font-semibold text-[var(--chmsu-green)]"
          onClick={() => navigate("violation-records")}
        >
          Back to records
        </button>
      </div>
    );
  }

  const activeViolations = violations.filter(
    (item) => getViolationStatus(item) !== "deleted",
  );
  const pendingViolations = violations.filter(
    (item) => getViolationStatus(item) === "pending",
  );
  const clearanceStatus =
    pendingViolations.length === 0 ? "cleared" : "pending";
  const visibleViolations =
    profileLocation === "all"
      ? violations
      : violations.filter((item) => item.location === profileLocation);

  const handleDelete = async (id: string) => {
    const violation = violations.find((item) => item.id === id);
    if (!violation) return;
    try {
      await onUpdate({ ...violation, status: "deleted" });
      setShowDeleteConfirm(null);
      toast.success("Violation record deleted.");
    } catch {
      // Error toast already handled by App
    }
  };

  const handleRecover = async (id: string) => {
    const violation = violations.find((item) => item.id === id);
    if (!violation) return;
    const restoredStatus =
      violation.sanction && violation.sanctionCompletion
        ? "cleared"
        : "pending";
    try {
      await onUpdate({ ...violation, status: restoredStatus });
      toast.success("Violation recovered.");
    } catch {
      // Error toast already handled by App
    }
  };

  const handleApplySanction = async () => {
    if (!selectedSanction || !selectedViolation || modalSaving) return;
    const violation = violations.find((item) => item.id === selectedViolation);
    if (!violation || getViolationStatus(violation) === "deleted") return;
    setModalSaving(true);
    try {
      await onUpdate({
        ...violation,
        sanction: selectedSanction,
        sanctionCompletion: undefined,
        status: "pending",
      });
      setShowSanctionModal(false);
      setSelectedViolation(null);
      setSelectedSanction("");
      toast.success(
        `Sanction "${selectedSanction}" applied. Student notified via email.`,
      );
    } catch {
      // Error toast already handled by App
    } finally {
      setModalSaving(false);
    }
  };

  const markCompleted = async () => {
    if (!completionViolation || modalSaving) return;
    const todayIso = getPhTodayIso();
    if (!completionDate) {
      toast.error("Completion date is required.");
      return;
    }
    if (completionDate < completionViolation.date) {
      toast.error(
        `Completion date cannot be earlier than the violation date (${completionViolation.date}).`,
      );
      return;
    }
    if (completionDate > todayIso) {
      toast.error("Completion date cannot be in the future.");
      return;
    }
    setModalSaving(true);
    try {
      await onUpdate({
        ...completionViolation,
        status: "cleared",
        sanctionCompletion: {
          date: completionDate,
          verifier: verifierName,
          notes: completionNotes.trim() || undefined,
        },
      });
      setCompletionViolation(null);
      setCompletionNotes("");
      toast.success(
        "Sanction completion verified and added to the OSAS audit trail.",
      );
    } catch {
      // Error toast already handled by App
    } finally {
      setModalSaving(false);
    }
  };

  const handleNotify = async () => {
    const trimmed = notifyMessage.trim();
    const actionText = trimmed
      ? `Sent disciplinary notice to ${student.name} (${student.email}): "${trimmed}"`
      : `Sent disciplinary notice to ${student.name} (${student.email})`;
    try {
      if (onLogActivity) {
        await onLogActivity(actionText, "email");
      } else {
        await api.addLog(verifierName, actionText, "email");
      }
      setShowNotifyModal(false);
      setNotifyMessage("");
      toast.success(
        `Notice logged and dispatched to ${student.email}.`,
      );
    } catch {
      // Error toast already handled
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <button
        className="flex items-center gap-1 text-sm text-slate-500 transition-smooth hover:text-slate-800"
        onClick={() => navigate("violation-records")}
      >
        <ChevronLeft size={16} />
        Back to Violation Records
      </button>

      {/* Student Profile Card */}
      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-2xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {student.name}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Student profile, violation history, and clearance status.
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
              clearanceStatus === "cleared" ? "badge-cleared" : "badge-pending"
            }`}
          >
            {clearanceStatus === "cleared" ? (
              <>
                <ShieldCheck size={14} /> Cleared
              </>
            ) : (
              <>
                <ShieldAlert size={14} /> Pending
              </>
            )}
          </span>
        </div>

        {/* Tinted Green-Label Summary Box matching Screenshot 2 */}
        <div className="sis-info-box mt-4 grid grid-cols-1 gap-3 p-4 text-xs md:grid-cols-2">
          <div className="space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center">
              <span className="w-32 shrink-0 font-semibold text-[#0e7a3a]">
                Student ID:
              </span>
              <span className="font-mono font-semibold text-slate-700">
                {student.studentId}
              </span>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center">
              <span className="w-32 shrink-0 font-semibold text-[#0e7a3a]">
                Program:
              </span>
              <span className="text-slate-600">
                {student.course} ({student.college})
              </span>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center">
              <span className="w-32 shrink-0 font-semibold text-[#0e7a3a]">
                Section & Year:
              </span>
              <span className="text-slate-600">
                {student.section} · {student.year}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center">
              <span className="w-32 shrink-0 font-semibold text-[#0e7a3a]">
                CHMSU Email:
              </span>
              <span className="text-slate-600">{student.email}</span>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center">
              <span className="w-32 shrink-0 font-semibold text-[#0e7a3a]">
                Contact &amp; City:
              </span>
              <span className="text-slate-600">
                {student.phone} · {student.address}
              </span>
            </div>
            {(student.guardianName || student.guardianPhone) && (
              <div className="flex flex-col sm:flex-row sm:items-center">
                <span className="w-32 shrink-0 font-semibold text-[#0e7a3a]">
                  Parent / Guardian:
                </span>
                <span className="text-slate-600">
                  {student.guardianName || "On file"}
                  {student.guardianPhone ? ` · ${student.guardianPhone}` : ""}
                </span>
              </div>
            )}
            <div className="flex flex-col sm:flex-row sm:items-center">
              <span className="w-32 shrink-0 font-semibold text-[#0e7a3a]">
                Case Summary:
              </span>
              <span className="text-slate-600">
                Total: <strong>{activeViolations.length}</strong> · Pending:{" "}
                <strong className="text-[#b4690e]">{pendingViolations.length}</strong> · Cleared:{" "}
                <strong className="text-[#0e7a3a]">
                  {
                    violations.filter(
                      (item) => getViolationStatus(item) === "cleared",
                    ).length
                  }
                </strong>
              </span>
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2 pt-1">
          <button
            className="flex items-center gap-1.5 rounded-lg bg-[#0e7a3a] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#095929]"
            onClick={() => navigate("violation-entry", student.id)}
            type="button"
          >
            <PlusCircle size={15} /> Add Offense
          </button>
          <button
            className="flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-semibold text-[var(--chmsu-green)] transition-smooth hover:bg-emerald-100"
            onClick={() => setShowNotifyModal(true)}
            type="button"
          >
            <Mail size={15} /> Notify Student
          </button>
          <button
            className="flex items-center gap-1.5 rounded-xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700 transition-smooth hover:bg-slate-200"
            onClick={() => {
              toast.success("Student disciplinary record ready for print/PDF.");
              window.print();
            }}
            type="button"
          >
            <FileText size={15} /> Print Record (A4)
          </button>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center">
          <h3 className="flex items-center gap-2 font-bold text-slate-800">
            <BookOpen className="text-slate-400" size={17} /> Offense History
          </h3>
          <div className="flex items-center gap-3">
            <select
              aria-label="Filter offense history by location"
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600 outline-none focus:border-[var(--chmsu-green)]"
              onChange={(event) => setProfileLocation(event.target.value)}
              value={profileLocation}
            >
              <option value="all">All locations</option>
              {[...new Set(violations.map((item) => item.location))]
                .sort()
                .map((location) => (
                  <option key={location} value={location}>
                    {location}
                  </option>
                ))}
            </select>
            <span className="text-xs text-slate-400">
              {visibleViolations.length} record
              {visibleViolations.length !== 1 ? "s" : ""}
            </span>
          </div>
        </div>

        {visibleViolations.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <CheckCircle className="mx-auto mb-3 opacity-30" size={40} />
            <p className="font-semibold">No violations at this location.</p>
            <p className="mt-1 text-xs">
              Choose another location to view records.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {visibleViolations.map((violation) => {
              const latestAppeal = appeals.find(
                (a) => a.violationId === violation.id,
              );
              const openAppeal =
                latestAppeal && latestAppeal.status !== "Decided"
                  ? latestAppeal
                  : undefined;
              const displayState = getViolationDisplayState(
                violation,
                latestAppeal,
              );
              return (
              <article
                className={`px-5 py-4 ${
                  getViolationStatus(violation) === "deleted"
                    ? "opacity-50"
                    : ""
                }`}
                key={violation.id}
              >
                <div className="flex flex-wrap items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded px-2 py-0.5 text-xs font-bold ${categoryStyles[violation.offenseCategory]}`}
                      >
                        {violation.offenseCategory}
                      </span>
                      <span className="text-sm font-semibold text-slate-800">
                        {violation.offense}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${displayState.pillClass}`}
                      >
                        {openAppeal && <Scale size={11} />}
                        {displayState.label}
                      </span>
                      {latestAppeal?.status === "Decided" &&
                        getViolationStatus(violation) === "pending" &&
                        latestAppeal.decision && (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              getAppealBadgeMeta(
                                latestAppeal.status,
                                latestAppeal.decision,
                              ).pillClass
                            }`}
                          >
                            Appeal: {latestAppeal.decision}
                          </span>
                        )}
                    </div>
                    <div className="mb-2 flex flex-wrap gap-3 text-xs text-slate-500">
                      <span className="flex items-center gap-1">
                        <CalendarDays size={12} />
                        {new Date(violation.date).toLocaleDateString("en-PH", {
                          month: "long",
                          day: "numeric",
                          year: "numeric",
                        })}
                        {" at "}
                        {violation.time}
                      </span>
                      <span className="flex items-center gap-1">
                        <MapPin size={12} /> {violation.location}
                      </span>
                      <span className="flex items-center gap-1">
                        <UserRound size={12} /> Recorded by{" "}
                        {violation.recordedBy}
                      </span>
                    </div>
                    {violation.proofBasis && (
                      <p className="mb-1 text-xs text-slate-600">
                        <strong className="text-slate-700">
                          Verification Basis:
                        </strong>{" "}
                        {violation.proofBasis}
                        {violation.proofReference
                          ? ` (${violation.proofReference})`
                          : ""}
                      </p>
                    )}
                    {violation.notes && (
                      <p className="text-xs italic text-slate-400">
                        {violation.notes}
                      </p>
                    )}
                    {openAppeal && getViolationStatus(violation) !== "deleted" && (
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-purple-200 bg-purple-50/80 px-3 py-2 text-xs text-purple-900">
                        <span>
                          <strong>Active Appeal ({openAppeal.id}):</strong>{" "}
                          Currently at <strong>{openAppeal.status}</strong>.
                          Sanction changes, completion, and deletion are paused
                          until this appeal is decided.
                        </span>
                        <button
                          className="shrink-0 cursor-pointer rounded-lg bg-purple-700 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-purple-800 active:scale-[0.98]"
                          onClick={() => navigate("appeals")}
                          type="button"
                        >
                          Review Appeal →
                        </button>
                      </div>
                    )}
                    {violation.sanction && (
                      <div className="mt-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
                        <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                          <ShieldAlert
                            className="text-[var(--chmsu-green)]"
                            size={13}
                          />
                          Sanction: {violation.sanction}
                        </p>
                        {violation.sanctionCompletion ? (
                          <p className="mt-1 text-xs text-emerald-700">
                            Verified complete on{" "}
                            {violation.sanctionCompletion.date} by{" "}
                            {violation.sanctionCompletion.verifier}
                            {violation.sanctionCompletion.notes
                              ? ` — ${violation.sanctionCompletion.notes}`
                              : ""}
                          </p>
                        ) : (
                          <p className="mt-1 text-xs text-amber-700">
                            Outstanding — verified completion required.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {getViolationStatus(violation) === "pending" &&
                      !violation.sanction &&
                      !openAppeal && (
                        <button
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-amber-700 active:scale-[0.98]"
                          onClick={() => {
                            const occurrenceCount = violations.filter(
                              (v) =>
                                getViolationStatus(v) !== "deleted" &&
                                !isDismissedOnAppeal(v) &&
                                v.offense === violation.offense,
                            ).length;
                            const rec = getPrescribedHandbookPenalty(
                              violation.offenseCategory,
                              Math.max(1, occurrenceCount),
                            );
                            const matchedActive = sanctions.find(
                              (s) => s.isActive && s.name === rec.sanction,
                            );
                            setSelectedViolation(violation.id);
                            setSelectedSanction(matchedActive?.name || "");
                            setShowSanctionModal(true);
                          }}
                          type="button"
                        >
                          <ShieldCheck size={13} /> Apply Sanction
                        </button>
                      )}
                    {violation.sanction &&
                      !violation.sanctionCompletion &&
                      getViolationStatus(violation) !== "deleted" &&
                      !openAppeal && (
                        <button
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#0e7a3a] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#095929] active:scale-[0.98]"
                          onClick={() => {
                            setCompletionDate(getPhTodayIso());
                            setCompletionNotes("");
                            setCompletionViolation(violation);
                          }}
                          type="button"
                        >
                          <CheckCircle size={13} /> Mark as Completed
                        </button>
                      )}
                    {getViolationStatus(violation) !== "deleted" ? (
                      <button
                        aria-label="Delete violation"
                        className="rounded-lg p-1.5 text-red-400 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-35"
                        disabled={Boolean(openAppeal)}
                        onClick={() => setShowDeleteConfirm(violation.id)}
                        title={
                          openAppeal
                            ? `Locked while appeal ${openAppeal.id} is open`
                            : "Delete violation"
                        }
                      >
                        <Trash2 size={15} />
                      </button>
                    ) : (
                      <button
                        aria-label="Recover violation"
                        className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50 hover:text-emerald-800"
                        onClick={() => handleRecover(violation.id)}
                      >
                        <RotateCcw size={15} />
                      </button>
                    )}
                  </div>
                </div>
              </article>
              );
            })}
          </div>
        )}
      </section>

      <Modal
        isOpen={Boolean(completionViolation)}
        onClose={() => setCompletionViolation(null)}
        title="Verify Sanction Completion"
      >
        <div className="space-y-4">
          <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4">
            <p className="text-sm font-semibold text-emerald-900">
              {completionViolation?.sanction}
            </p>
            <p className="mt-1 text-xs text-emerald-700">
              Verifier: {verifierName}
            </p>
          </div>
          <label>
            <span className="mb-1.5 block text-xs font-semibold text-slate-600">
              Completion date
            </span>
            <input
              className="field"
              max={getPhTodayIso()}
              min={completionViolation?.date}
              onChange={(event) => setCompletionDate(event.target.value)}
              required
              type="date"
              value={completionDate}
            />
          </label>
          <label>
            <span className="mb-1.5 block text-xs font-semibold text-slate-600">
              Verification notes{" "}
              <span className="font-normal text-slate-400">(optional)</span>
            </span>
            <textarea
              className="field min-h-24 resize-none"
              onChange={(event) => setCompletionNotes(event.target.value)}
              placeholder="Add evidence or completion details for the OSAS audit trail..."
              value={completionNotes}
            />
          </label>
          <div className="flex gap-3">
            <button
              className="flex-1 rounded-xl bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-600"
              onClick={() => setCompletionViolation(null)}
            >
              Cancel
            </button>
            <button
              className="flex-1 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
              disabled={modalSaving}
              onClick={markCompleted}
            >
              {modalSaving ? "Verifying..." : "Verify Completion"}
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={showSanctionModal}
        onClose={() => {
          setShowSanctionModal(false);
          setSelectedSanction("");
        }}
        title="Apply Sanction"
      >
        <div className="space-y-4">
          {(() => {
            const targetVio = violations.find((v) => v.id === selectedViolation);
            if (!targetVio) return null;
            const occ = Math.max(
              1,
              violations.filter(
                (v) =>
                  getViolationStatus(v) !== "deleted" &&
                  !isDismissedOnAppeal(v) &&
                  v.offense === targetVio.offense,
              ).length,
            );
            const rec = getPrescribedHandbookPenalty(
              targetVio.offenseCategory,
              occ,
            );
            return (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-900">
                <p className="font-semibold">
                  Recommended CHMSU Handbook Penalty ({occ}
                  {occ === 1 ? "st" : occ === 2 ? "nd" : "rd+"} Occurrence):
                </p>
                <p className="mt-0.5 font-bold text-[#0e7a3a]">
                  {rec.sanction}
                </p>
                <p className="mt-0.5 text-[11px] text-emerald-800">
                  {rec.note}
                </p>
              </div>
            );
          })()}
          <p className="text-sm leading-6 text-slate-600">
            Select a sanction for this violation. The student will be notified
            by email.
          </p>
          <div className="space-y-2">
            {sanctions
              .filter((sanction) => sanction.isActive)
              .map((sanction) => (
                <label
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-smooth ${
                    selectedSanction === sanction.name
                      ? "border-[var(--chmsu-green)] bg-emerald-50"
                      : "border-slate-200 hover:border-slate-300"
                  }`}
                  key={sanction.id}
                >
                  <input
                    checked={selectedSanction === sanction.name}
                    className="mt-0.5 accent-[var(--chmsu-green)]"
                    name="sanction"
                    onChange={() => setSelectedSanction(sanction.name)}
                    type="radio"
                    value={sanction.name}
                  />
                  <span>
                    <span className="block text-sm font-semibold text-slate-800">
                      {sanction.name}
                    </span>
                    <span className="mt-0.5 block text-xs text-slate-500">
                      {sanction.description}
                    </span>
                    {sanction.duration && (
                      <span className="mt-1 block text-xs font-semibold text-[var(--chmsu-green)]">
                        Duration: {sanction.duration}
                      </span>
                    )}
                  </span>
                </label>
              ))}
          </div>
          <div className="flex gap-3 pt-2">
            <button
              className="flex-1 rounded-xl bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-200"
              onClick={() => {
                setShowSanctionModal(false);
                setSelectedSanction("");
              }}
            >
              Cancel
            </button>
            <button
              className="flex-1 rounded-xl bg-[var(--chmsu-green)] px-4 py-2.5 text-sm font-bold text-white hover:bg-[var(--chmsu-green-light)] disabled:opacity-50"
              disabled={!selectedSanction || modalSaving}
              onClick={handleApplySanction}
            >
              {modalSaving ? "Applying..." : "Apply & Notify"}
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={showNotifyModal}
        onClose={() => setShowNotifyModal(false)}
        title="Notify Student"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Send a logged disciplinary notice to{" "}
            <strong>{student.email}</strong>.
          </p>
          {(student.guardianName || student.guardianPhone) && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
              <strong>Guardian Contact on File:</strong>{" "}
              {student.guardianName || "Parent / Guardian"}
              {student.guardianPhone ? ` (${student.guardianPhone})` : ""}
            </div>
          )}
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-600">
              Custom message (optional)
            </span>
            <textarea
              className="field min-h-28 resize-none"
              onChange={(event) => setNotifyMessage(event.target.value)}
              placeholder="Add a custom message to the notification email..."
              value={notifyMessage}
            />
          </label>
          <div className="flex gap-3">
            <button
              className="flex-1 rounded-xl bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-200"
              onClick={() => setShowNotifyModal(false)}
            >
              Cancel
            </button>
            <button
              className="flex-1 rounded-xl bg-[var(--chmsu-green)] px-4 py-2.5 text-sm font-bold text-white hover:bg-[var(--chmsu-green-light)]"
              onClick={handleNotify}
            >
              Send Notification
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={Boolean(showDeleteConfirm)}
        onClose={() => setShowDeleteConfirm(null)}
        title="Delete Violation Record"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-red-100">
              <AlertCircle className="text-red-500" size={20} />
            </div>
            <div>
              <p className="text-sm text-slate-700">
                Are you sure you want to delete this violation record?
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-400">
                It will be moved to deleted records and can be recovered later.
              </p>
            </div>
          </div>
          <div className="flex gap-3">
            <button
              className="flex-1 rounded-xl bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-200"
              onClick={() => setShowDeleteConfirm(null)}
            >
              Cancel
            </button>
            <button
              className="flex-1 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-red-700"
              onClick={() =>
                showDeleteConfirm && handleDelete(showDeleteConfirm)
              }
            >
              Delete Record
            </button>
          </div>
        </div>
      </Modal>
      {/* Printable A4 Student Disciplinary Record (Visible when printing) */}
      <article
        className="a4-paper-sheet hidden print:flex"
        id="printable-area"
      >
        <div>
          <header className="w-full">
            <div className="flex items-center gap-5">
              <img
                alt="CHMSU Seal"
                className="h-20 w-20 shrink-0 object-contain"
                src="/chmsu-logo.png"
              />
              <div>
                <h1
                  className="text-2xl font-bold"
                  style={{ color: "#1326c8" }}
                >
                  Carlos Hilado Memorial State University
                </h1>
                <p className="text-xs font-medium" style={{ color: "#1326c8" }}>
                  Alijis Campus • Binalbagan Campus • Fortune Towne Campus • Talisay (Main) Campus
                </p>
                <p
                  className="mt-1 text-xs font-bold italic"
                  style={{ color: "#15803d" }}
                >
                  Office of Student Affairs and Services (OSAS) — Student Discipline Unit
                </p>
              </div>
            </div>
            <div
              className="mt-3 h-[3px] w-full"
              style={{ backgroundColor: "#15803d" }}
            />
          </header>

          <div className="mt-5 space-y-2 text-black">
            <h2 className="text-center text-base font-bold uppercase underline">
              Individual Student Disciplinary Case Record
            </h2>
            <div className="mt-4 grid grid-cols-2 gap-2 border border-black p-3">
              <p>
                <strong>Student Name:</strong> {student.name}
              </p>
              <p>
                <strong>8-Digit Student ID:</strong> {student.studentId}
              </p>
              <p>
                <strong>College &amp; Program:</strong> {student.college} —{" "}
                {student.course}
              </p>
              <p>
                <strong>Section &amp; Year:</strong> {student.section} (
                {student.year})
              </p>
              <p>
                <strong>Clearance Status:</strong>{" "}
                {clearanceStatus === "cleared" ? "CLEARED" : "ON HOLD (PENDING)"}
              </p>
              <p>
                <strong>Date Generated:</strong>{" "}
                {new Date().toLocaleDateString("en-US", {
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                })}
              </p>
            </div>

            <h3 className="mt-4 font-bold uppercase">
              Recorded Violations ({activeViolations.length})
            </h3>
            <table className="w-full border-collapse border border-black text-black">
              <thead>
                <tr className="border-b border-black bg-gray-100 font-bold">
                  <th className="border-r border-black px-2 py-1 text-left">
                    Case ID &amp; Date
                  </th>
                  <th className="border-r border-black px-2 py-1 text-left">
                    Offense &amp; Category
                  </th>
                  <th className="border-r border-black px-2 py-1 text-left">
                    Location
                  </th>
                  <th className="px-2 py-1 text-left">Sanction &amp; Status</th>
                </tr>
              </thead>
              <tbody>
                {activeViolations.length === 0 ? (
                  <tr>
                    <td className="py-3 text-center" colSpan={4}>
                      No active disciplinary violations recorded.
                    </td>
                  </tr>
                ) : (
                  activeViolations.map((v) => (
                    <tr className="border-b border-black" key={v.id}>
                      <td className="border-r border-black px-2 py-1">
                        <strong>{v.id}</strong>
                        <br />
                        {v.date}
                      </td>
                      <td className="border-r border-black px-2 py-1">
                        <strong>{v.offense}</strong> ({v.offenseCategory})
                      </td>
                      <td className="border-r border-black px-2 py-1">
                        {v.location}
                      </td>
                      <td className="px-2 py-1">
                        {v.sanction || "Pending Sanction"} —{" "}
                        <strong>
                          {getViolationStatus(v).toUpperCase()}
                        </strong>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <footer className="mt-10 pt-4 text-black">
          <div className="grid grid-cols-2 gap-8">
            <div>
              <p>Verified by:</p>
              <div className="mt-8 border-t border-black pt-1">
                <p className="font-bold uppercase">{verifierName}</p>
                <p>OSAS Student Discipline Unit — Talisay Campus</p>
              </div>
            </div>
            <div>
              <p>Noted by:</p>
              <div className="mt-8 border-t border-black pt-1">
                <p className="font-bold uppercase">
                  DR. MARIA LOURDES SANTOS
                </p>
                <p>Director, Office of Student Affairs and Services</p>
              </div>
            </div>
          </div>
        </footer>
      </article>
    </div>
  );
}
