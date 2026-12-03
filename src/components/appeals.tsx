import { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  FileText,
  Inbox,
  Printer,
  Scale,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  getAppealBadgeMeta,
  getPhTodayIso,
  getViolationDisplayState,
  getViolationStatus,
  isWithinAppeal48Hours,
  type Appeal,
  type AppealDecision,
  type AppealStatus,
  type Sanction,
  type Screen,
  type Student,
  type Violation,
} from "./mock-data";

interface AppealsManagementProps {
  appeals: Appeal[];
  records: Violation[];
  onUpdate: (
    appeal: Appeal,
    modifiedSanction?: string,
  ) => Promise<void> | void;
  onUpdateViolation?: (record: Violation) => Promise<void> | void;
  navigate?: (screen: Screen, studentId?: string) => void;
  students?: Student[];
  sanctions?: Sanction[];
  verifierName?: string;
}

const PAGE_SIZE = 10;

function getDaysSince(dateStr: string): number {
  const parsed = new Date(`${dateStr.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return 0;
  const diffMs = Date.now() - parsed.getTime();
  return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
}

function getAppealStepIndex(status: AppealStatus): number {
  switch (status) {
    case "Submitted":
      return 0;
    case "Under Review":
      return 1;
    case "Arbitration / Settlement":
      return 2;
    case "Referred to Legal Office":
      return 3;
    case "Decided":
      return 4;
  }
}

export function AppealsManagement({
  appeals,
  records,
  onUpdate,
  navigate,
  students = [],
  sanctions = [],
  verifierName = "OSAS Discipline Officer",
}: AppealsManagementProps) {
  const decisionSectionRef = useRef<HTMLDivElement | null>(null);
  const [status, setStatus] = useState<"All" | AppealStatus>("All");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = useMemo(
    () => (selectedId ? appeals.find((a) => a.id === selectedId) ?? null : null),
    [appeals, selectedId],
  );
  const setSelected = (appeal: Appeal | null) => setSelectedId(appeal ? appeal.id : null);
  const [decision, setDecision] = useState<AppealDecision>("Upheld");
  const [modifiedSanction, setModifiedSanction] = useState(
    "Verbal warning / written reprimand with community service",
  );
  const [reasoning, setReasoning] = useState("");
  const [escalationNotes, setEscalationNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(
    () =>
      appeals.filter(
        (appeal) =>
          (status === "All" || appeal.status === status) &&
          `${appeal.studentName} ${appeal.violationId} ${appeal.reason}`
            .toLowerCase()
            .includes(query.toLowerCase()),
      ),
    [appeals, query, status],
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );

  const overdueCount = useMemo(
    () =>
      appeals.filter(
        (a) => a.status !== "Decided" && getDaysSince(a.submittedAt) > 5,
      ).length,
    [appeals],
  );

  const submitDecision = async () => {
    if (!selected || reasoning.trim().length < 10) {
      toast.error(
        "Written decision reasoning is required (at least 10 characters).",
      );
      return;
    }
    if (decision === "Modified" && !modifiedSanction) {
      toast.error(
        "Please activate or select a valid sanction before modifying this case.",
      );
      return;
    }
    const decidedDate = getPhTodayIso();
    setSaving(true);
    try {
      await onUpdate(
        {
          ...selected,
          status: "Decided",
          escalationNotes: escalationNotes.trim() || selected.escalationNotes,
          decision,
          decisionReason: reasoning.trim(),
          decidedAt: decidedDate,
        },
        decision === "Modified" ? modifiedSanction : undefined,
      );

      setSelected(null);
      setReasoning("");
      toast.success(
        decision === "Dismissed"
          ? "Appeal approved: violation dismissed and student clearance updated."
          : decision === "Modified"
            ? `Appeal decided: sanction modified to "${modifiedSanction}".`
            : "Appeal decision saved and the student was notified.",
      );
    } catch {
      // Error toast already handled by App
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateStage = async (
    nextStatus:
      | "Under Review"
      | "Arbitration / Settlement"
      | "Referred to Legal Office",
  ) => {
    if (!selected) return;
    if (
      nextStatus === "Referred to Legal Office" &&
      escalationNotes.trim().length < 10
    ) {
      toast.error(
        "Please enter referral notes (at least 10 characters) for the Legal Office / College President.",
      );
      return;
    }
    setSaving(true);
    try {
      const updated: Appeal = {
        ...selected,
        status: nextStatus,
        escalationNotes: escalationNotes.trim() || selected.escalationNotes,
      };
      await onUpdate(updated);
      setSelected(updated);
      toast.success(
        nextStatus === "Referred to Legal Office"
          ? "Appeal forwarded to the CHMSU Legal Office. You can now print the official referral letter."
          : nextStatus === "Arbitration / Settlement"
            ? "Appeal moved to Settlement Talk."
            : "Appeal moved to Under Review.",
      );
    } catch {
      // Error toast handled by App
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-black text-slate-800">
            Appeals Management
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Review contested CHMSU disciplinary decisions filed within the
            48-hour SGDT appeal window (due process, abuse of discretion,
            additional evidence, or additional witnesses).
          </p>
        </div>
        {overdueCount > 0 && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-bold text-red-700">
            <AlertTriangle size={14} /> {overdueCount} Overdue Review (&gt; 5
            days)
          </span>
        )}
      </div>

      <section className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row">
        <div className="relative flex-1">
          <Search
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            size={15}
          />
          <input
            className="field pl-9"
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            placeholder="Search student, record, or reason..."
            value={query}
          />
        </div>
        <select
          className="field sm:w-56"
          onChange={(event) => {
            setStatus(event.target.value as typeof status);
            setPage(1);
          }}
          value={status}
        >
          <option value="All">All Statuses</option>
          <option value="Submitted">Submitted</option>
          <option value="Under Review">Under Review</option>
          <option value="Arbitration / Settlement">
            Arbitration / Settlement
          </option>
          <option value="Referred to Legal Office">
            Referred to Legal Office
          </option>
          <option value="Decided">Decided</option>
        </select>
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {paginated.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <Inbox className="mx-auto opacity-30" size={38} />
            <h3 className="mt-3 font-bold text-slate-700">
              No appeals in this queue
            </h3>
            <p className="mt-1 text-sm">Try another status or search term.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {paginated.map((appeal) => {
              const student = students.find((s) => s.id === appeal.studentId);
              const linkedViolation = records.find(
                (r) => r.id === appeal.violationId,
              );
              const within48 =
                appeal.filedWithin48Hours ??
                (linkedViolation
                  ? isWithinAppeal48Hours(linkedViolation.date, appeal.submittedAt)
                  : true);
              const ageDays = getDaysSince(appeal.submittedAt);
              const isOverdue = appeal.status !== "Decided" && ageDays > 5;
              return (
                <button
                  className="flex w-full flex-col gap-3 px-5 py-4 text-left hover:bg-slate-50 sm:flex-row sm:items-center"
                  key={appeal.id}
                  onClick={() => {
                    setSelected(appeal);
                    setDecision(appeal.decision ?? "Upheld");
                    setReasoning(appeal.decisionReason ?? "");
                    setEscalationNotes(appeal.escalationNotes ?? "");
                    setModifiedSanction(
                      sanctions.find((s) => s.isActive)?.name ?? "",
                    );
                  }}
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-[var(--chmsu-green)]">
                    <FileText size={18} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-800">
                        {appeal.studentName}
                      </span>
                      {student && (
                        <>
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                            ID: {student.studentId}
                          </span>
                          <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--chmsu-green)]">
                            {student.college}
                          </span>
                        </>
                      )}
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          within48
                            ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "border border-amber-200 bg-amber-50 text-amber-800"
                        }`}
                      >
                        {within48 ? "Within 48 hrs" : "Late Filing (>48 hrs)"}
                      </span>
                      {isOverdue && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-700">
                          <AlertTriangle size={10} /> Overdue Review ({ageDays}d)
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 block text-xs text-slate-400">
                      {appeal.id} · {appeal.violationId} · Submitted{" "}
                      {appeal.submittedAt}
                      {appeal.status !== "Decided"
                        ? ` (${ageDays} day${ageDays === 1 ? "" : "s"} open)`
                        : ""}
                    </span>
                    <span className="mt-2 block truncate text-sm text-slate-600">
                      {appeal.reason}
                    </span>
                  </span>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <StatusBadge
                      decision={appeal.decision}
                      status={appeal.status}
                    />
                    {appeal.status === "Decided" &&
                      linkedViolation &&
                      getViolationStatus(linkedViolation) === "pending" && (
                        <span className="rounded-full border border-amber-200 bg-amber-50/70 px-2 py-0.5 text-[10px] font-medium text-amber-800">
                          {linkedViolation.sanction
                            ? "Case: Pending Sanction"
                            : "Case: Awaiting Sanction"}
                        </span>
                      )}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {filtered.length > PAGE_SIZE && (
          <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-xs text-slate-600">
            <span>
              Showing {(safePage - 1) * PAGE_SIZE + 1}–
              {Math.min(safePage * PAGE_SIZE, filtered.length)} of{" "}
              {filtered.length} appeals
            </span>
            <div className="flex items-center gap-1.5">
              <button
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-medium hover:bg-slate-50 disabled:opacity-40"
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
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-medium hover:bg-slate-50 disabled:opacity-40"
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

      {selected && (
        <div className="no-print fixed inset-0 z-[70] flex justify-end">
          <button
            aria-label="Close review drawer"
            className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm"
            onClick={() => setSelected(null)}
          />
          <section className="relative z-10 h-full w-full max-w-xl overflow-y-auto bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <h3 className="font-bold text-slate-800">{selected.id}</h3>
                <div className="mt-0.5 flex flex-wrap items-center gap-2">
                  <p className="text-xs text-slate-500">
                    {selected.studentName}
                  </p>
                  {navigate && (
                    <button
                      className="text-xs font-semibold text-[var(--chmsu-green)] hover:underline"
                      onClick={() => {
                        const targetStudentId = selected.studentId;
                        setSelected(null);
                        navigate("violator-profile", targetStudentId);
                      }}
                      type="button"
                    >
                      View Student Profile →
                    </button>
                  )}
                </div>
              </div>
              <button
                aria-label="Close"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                onClick={() => setSelected(null)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="space-y-5 p-6">
              {/* Live Appeal Progress Stepper */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Appeal Progress
                  </p>
                  <StatusBadge
                    decision={selected.decision}
                    status={selected.status}
                  />
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {[
                    "1. Filed",
                    "2. Review",
                    "3. Settlement",
                    "4. Legal Office",
                    selected.status === "Decided" && selected.decision
                      ? `5. ${selected.decision}`
                      : "5. Decided",
                  ].map((label, idx) => {
                    const currentIdx = getAppealStepIndex(selected.status);
                    const isDone = idx < currentIdx;
                    const isActive = idx === currentIdx;
                    const activeStepClass =
                      selected.status === "Referred to Legal Office"
                        ? "border-purple-600 bg-purple-600 text-white"
                        : selected.status === "Decided" &&
                            selected.decision === "Modified"
                          ? "border-amber-600 bg-amber-600 text-white"
                          : selected.status === "Decided" &&
                              selected.decision === "Upheld"
                            ? "border-slate-700 bg-slate-700 text-white"
                            : "border-[#0e7a3a] bg-[#0e7a3a] text-white";
                    return (
                      <div
                        className={`rounded-lg border px-1.5 py-1.5 text-center text-[10px] font-semibold ${
                          isActive
                            ? activeStepClass
                            : isDone
                              ? "border-emerald-200 bg-emerald-50 text-[#0e7a3a]"
                              : "border-slate-200 bg-white text-slate-400"
                        }`}
                        key={label}
                      >
                        {label}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Next-step action banner right at the top when appeal is already Decided */}
              {selected.status === "Decided" && (() => {
                const linkedVio = records.find(
                  (r) => r.id === selected.violationId,
                );
                if (!linkedVio) return null;
                const vioState = getViolationDisplayState(linkedVio, selected);
                return (
                  <div
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs ${
                      vioState.key === "cleared"
                        ? "border-emerald-200 bg-emerald-50/70 text-[#0e7a3a]"
                        : "border-amber-200 bg-amber-50/80 text-amber-900"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-bold">
                        {vioState.key === "cleared"
                          ? "Appeal Decided · Case Cleared"
                          : `Appeal Decided (${selected.decision}) · Next Step: ${vioState.label}`}
                      </p>
                      <p className="mt-0.5 text-[11px] leading-relaxed">
                        {vioState.key === "cleared"
                          ? "This appeal is closed and the linked violation has already been cleared."
                          : linkedVio.sanction
                            ? `This appeal is already finalized. To complete and clear this case once the student finishes "${linkedVio.sanction}", open the student's profile and click "Mark as completed".`
                            : 'This appeal is finalized, but the violation still needs a sanction assigned. Open the student profile to click "Apply Sanction".'}
                      </p>
                    </div>
                    {navigate && vioState.key !== "cleared" && (
                      <button
                        className="shrink-0 cursor-pointer rounded-lg bg-[#0e7a3a] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#095929] active:scale-[0.98]"
                        onClick={() => {
                          const targetStudentId = selected.studentId;
                          setSelected(null);
                          navigate("violator-profile", targetStudentId);
                        }}
                        type="button"
                      >
                        {linkedVio.sanction
                          ? "Complete Sanction in Profile →"
                          : "Assign Sanction in Profile →"}
                      </button>
                    )}
                  </div>
                );
              })()}

              {(() => {
                const record = records.find(
                  (item) => item.id === selected.violationId,
                );
                const within48 =
                  selected.filedWithin48Hours ??
                  (record
                    ? isWithinAppeal48Hours(record.date, selected.submittedAt)
                    : true);
                return (
                  <div className="space-y-3">
                    <div
                      className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                        within48
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                          : "border-amber-200 bg-amber-50 text-amber-900"
                      }`}
                    >
                      <strong>48-Hour Appeal Window Check:</strong>{" "}
                      {within48
                        ? "Filed within 48 hours of the referenced case date (Handbook Section I-B.5)."
                        : "Filed beyond 48 hours of the referenced case date — confirm whether Administration accepts late filing."}
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        Original record
                      </p>
                      <p className="mt-2 font-semibold text-slate-800">
                        {record?.offense ?? selected.violationId}
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        {record?.date} at {record?.time} · {record?.location}
                      </p>
                      <p className="mt-2 text-xs text-slate-500">
                        Recorded by {record?.recordedBy}
                      </p>
                    </div>
                  </div>
                );
              })()}
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Student statement
                </p>
                <p className="mt-2 font-semibold text-slate-800">
                  {selected.reason}
                </p>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  {selected.details}
                </p>
                {selected.attachment && (
                  <span className="mt-3 inline-flex rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
                    Attachment: {selected.attachment}
                  </span>
                )}
              </div>
              {/* Stage-Aware Settlement & Legal Office Escalation Panel (Handbook p. 8) */}
              {selected.status === "Referred to Legal Office" ? (
                <div className="space-y-3 rounded-xl border border-purple-200 bg-purple-50/70 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-start gap-2">
                      <Scale
                        className="mt-0.5 shrink-0 text-purple-700"
                        size={16}
                      />
                      <div>
                        <p className="text-xs font-bold text-purple-900">
                          Forwarded to CHMSU Legal Office
                        </p>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-purple-800">
                          Awaiting Legal Office investigation and final
                          recommendation to the University President. Print the
                          official transmittal letter below, then record the
                          final ruling under <strong>Final Decision</strong>{" "}
                          once received.
                        </p>
                      </div>
                    </div>
                  </div>
                  {selected.escalationNotes && (
                    <div className="rounded-lg border border-purple-200/80 bg-white p-2.5 text-xs text-slate-700">
                      <span className="font-semibold text-purple-900">
                        Referral Notes:
                      </span>{" "}
                      {selected.escalationNotes}
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-purple-700 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-purple-800 active:scale-[0.98]"
                      onClick={() => {
                        toast.success(
                          "Official CHMSU Legal Referral Letter ready for print/PDF.",
                        );
                        window.print();
                      }}
                      type="button"
                    >
                      <Printer size={14} /> Print Legal Referral Letter (A4)
                    </button>
                    <button
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-xs transition hover:bg-slate-50 active:scale-[0.98]"
                      onClick={() =>
                        decisionSectionRef.current?.scrollIntoView({
                          behavior: "smooth",
                          block: "start",
                        })
                      }
                      type="button"
                    >
                      <ArrowDown size={13} /> Record President&apos;s Ruling
                    </button>
                  </div>
                </div>
              ) : selected.status === "Arbitration / Settlement" ? (
                <div className="space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/60 p-4">
                  <div>
                    <p className="text-xs font-bold text-indigo-900">
                      Active Stage: Peaceful Settlement Talk
                    </p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-indigo-800">
                      Try to settle the case amicably first. If both sides
                      agree, record the outcome under{" "}
                      <strong>Final Decision</strong> below. If settlement
                      fails, enter why and forward to the Legal Office.
                    </p>
                  </div>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-700">
                      Settlement Outcome / Reason for Referral
                    </span>
                    <textarea
                      className="field min-h-20 resize-none bg-white text-xs"
                      onChange={(event) =>
                        setEscalationNotes(event.target.value)
                      }
                      placeholder="Summarize what happened during the settlement talk..."
                      value={escalationNotes}
                    />
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0e7a3a] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#095929]"
                      onClick={() => {
                        setDecision("Modified");
                        if (escalationNotes.trim() && !reasoning.trim()) {
                          setReasoning(escalationNotes.trim());
                        }
                        decisionSectionRef.current?.scrollIntoView({
                          behavior: "smooth",
                          block: "start",
                        });
                      }}
                      type="button"
                    >
                      <CheckCircle2 size={13} /> Settlement Reached → Record
                      Decision
                    </button>
                    <button
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-purple-700 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-purple-800 active:scale-[0.98] disabled:opacity-50"
                      disabled={saving}
                      onClick={() =>
                        handleUpdateStage("Referred to Legal Office")
                      }
                      type="button"
                    >
                      <Scale size={13} /> Settlement Failed → Forward to Legal
                      Office
                    </button>
                  </div>
                </div>
              ) : selected.status === "Decided" ? (
                selected.escalationNotes ? (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
                    <p className="font-semibold text-slate-800">
                      Settlement / Legal Referral History
                    </p>
                    <p className="mt-1">{selected.escalationNotes}</p>
                  </div>
                ) : null
              ) : (
                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Optional: Settlement Talk or Legal Escalation
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                      You can decide this appeal directly below, or first try a
                      peaceful settlement talk. If settlement fails, forward it
                      to the Legal Office for the University President&apos;s
                      review.
                    </p>
                  </div>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-600">
                      Notes (Required if forwarding to Legal Office)
                    </span>
                    <textarea
                      className="field min-h-20 resize-none bg-white text-xs"
                      onChange={(event) =>
                        setEscalationNotes(event.target.value)
                      }
                      placeholder="Write settlement details or why this appeal needs Legal Office investigation..."
                      value={escalationNotes}
                    />
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 active:scale-[0.98] disabled:opacity-50"
                      disabled={saving}
                      onClick={() =>
                        handleUpdateStage("Arbitration / Settlement")
                      }
                      type="button"
                    >
                      Start Settlement Talk
                    </button>
                    <button
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-purple-700 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-purple-800 active:scale-[0.98] disabled:opacity-50"
                      disabled={saving}
                      onClick={() =>
                        handleUpdateStage("Referred to Legal Office")
                      }
                      type="button"
                    >
                      <Scale size={13} /> Forward to Legal Office
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-4 border-t border-slate-100 pt-4" ref={decisionSectionRef}>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Final Decision
                </span>
                <select
                  className="field"
                  disabled={selected.status === "Decided"}
                  onChange={(event) =>
                    setDecision(event.target.value as AppealDecision)
                  }
                  value={decision}
                >
                  <option value="Upheld">
                    Upheld (Keep original violation &amp; sanction)
                  </option>
                  <option value="Modified">
                    Modified (Reduce or change assigned sanction)
                  </option>
                  <option value="Dismissed">
                    Dismissed (Approve appeal &amp; clear violation)
                  </option>
                </select>
              </label>
              {decision === "Modified" && selected.status !== "Decided" && (
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-slate-600">
                    New / Modified Sanction
                  </span>
                  <select
                    className="field"
                    onChange={(event) =>
                      setModifiedSanction(event.target.value)
                    }
                    value={modifiedSanction}
                  >
                    {sanctions
                      .filter((s) => s.isActive)
                      .map((s) => (
                        <option key={s.id} value={s.name}>
                          {s.name}
                          {s.duration ? ` (${s.duration})` : ""}
                        </option>
                      ))}
                  </select>
                </label>
              )}
              <label>
                <span className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Written reasoning <span className="text-red-500">*</span>
                </span>
                <textarea
                  className="field min-h-32 resize-none"
                  disabled={selected.status === "Decided"}
                  onChange={(event) => setReasoning(event.target.value)}
                  placeholder="Explain the evidence considered and the basis for this decision..."
                  value={reasoning}
                />
              </label>
              {selected.status !== "Decided" && (
                <div className="flex justify-end gap-3">
                  <button
                    className="rounded-xl bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-600 disabled:opacity-50"
                    disabled={saving}
                    onClick={() => handleUpdateStage("Under Review")}
                    type="button"
                  >
                    Save for review
                  </button>
                  <button
                    className="rounded-xl bg-[var(--chmsu-green)] px-5 py-2.5 text-sm font-bold text-white hover:bg-[var(--chmsu-green-light)] disabled:opacity-50"
                    disabled={saving}
                    onClick={submitDecision}
                    type="button"
                  >
                    {saving ? "Saving..." : "Decide & Notify"}
                  </button>
                </div>
              )}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* Printable Official CHMSU A4 Legal Office Referral Letter (Arial 12pt) */}
      {selected && (() => {
        const student = students.find((s) => s.id === selected.studentId);
        const record = records.find((r) => r.id === selected.violationId);
        return (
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
                    <p
                      className="text-xs font-medium"
                      style={{ color: "#1326c8" }}
                    >
                      Alijis Campus • Binalbagan Campus • Fortune Towne Campus •
                      Talisay (Main) Campus
                    </p>
                    <p
                      className="mt-1 text-xs font-bold italic"
                      style={{ color: "#15803d" }}
                    >
                      Office of Student Affairs and Services (OSAS) — Talisay
                      (Main) Campus
                    </p>
                  </div>
                </div>
                <div
                  className="mt-3 h-[3px] w-full"
                  style={{ backgroundColor: "#15803d" }}
                />
              </header>

              <div className="mt-5 space-y-3 text-black">
                <p className="text-right">
                  {new Date().toLocaleDateString("en-US", {
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  })}
                </p>

                <div className="grid grid-cols-[100px_1fr] gap-y-1">
                  <span className="font-bold">TO</span>
                  <span>
                    : <strong>UNIVERSITY LEGAL OFFICE</strong> (For Investigation
                    &amp; Recommendation to the Office of the University
                    President)
                  </span>
                  <span className="font-bold">FROM</span>
                  <span>
                    : <strong>OFFICE OF STUDENT AFFAIRS AND SERVICES (OSAS)</strong>
                  </span>
                  <span className="font-bold">SUBJECT</span>
                  <span>
                    :{" "}
                    <strong>
                      OFFICIAL REFERRAL OF CONTESTED STUDENT APPEAL (
                      {selected.id})
                    </strong>
                  </span>
                </div>

                <hr className="border-t border-black" />

                <p className="text-justify leading-relaxed">
                  Pursuant to Section I-B.5 (Appeal) of the{" "}
                  <em>
                    CHMSU Student Handbook — School Disciplinary Measures,
                    Offenses and Penalties
                  </em>
                  , this office respectfully refers the contested appeal below
                  to the Legal Office for proper investigation and
                  recommendation to the University President, amicable
                  settlement having not been reached.
                </p>

                <table className="w-full border-collapse border border-black text-black">
                  <tbody>
                    <tr className="border-b border-black">
                      <td className="w-48 border-r border-black bg-gray-100 px-2.5 py-1.5 font-bold">
                        Appeal Reference
                      </td>
                      <td className="px-2.5 py-1.5">
                        {selected.id} (Filed: {selected.submittedAt})
                      </td>
                    </tr>
                    <tr className="border-b border-black">
                      <td className="border-r border-black bg-gray-100 px-2.5 py-1.5 font-bold">
                        Student &amp; 8-Digit ID
                      </td>
                      <td className="px-2.5 py-1.5">
                        {selected.studentName} —{" "}
                        <strong>{student?.studentId || record?.studentNo}</strong>{" "}
                        ({student?.college || "CHMSU"} ·{" "}
                        {student?.course || "Student"})
                      </td>
                    </tr>
                    <tr className="border-b border-black">
                      <td className="border-r border-black bg-gray-100 px-2.5 py-1.5 font-bold">
                        Contested Violation
                      </td>
                      <td className="px-2.5 py-1.5">
                        <strong>{record?.offense || selected.violationId}</strong>{" "}
                        ({record?.offenseCategory || "Official Case"} —{" "}
                        {record?.date} at {record?.location})
                      </td>
                    </tr>
                    <tr className="border-b border-black">
                      <td className="border-r border-black bg-gray-100 px-2.5 py-1.5 font-bold">
                        Official Ground
                      </td>
                      <td className="px-2.5 py-1.5">{selected.reason}</td>
                    </tr>
                    <tr className="border-b border-black">
                      <td className="border-r border-black bg-gray-100 px-2.5 py-1.5 font-bold">
                        Student Statement
                      </td>
                      <td className="px-2.5 py-1.5">{selected.details}</td>
                    </tr>
                    <tr>
                      <td className="border-r border-black bg-gray-100 px-2.5 py-1.5 font-bold">
                        OSAS Referral Notes
                      </td>
                      <td className="px-2.5 py-1.5">
                        {selected.escalationNotes ||
                          escalationNotes ||
                          "Amicable settlement unsuccessful; forwarded for Legal Office investigation."}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <footer className="mt-10 pt-4 text-black">
              <div className="grid grid-cols-2 gap-8">
                <div>
                  <p>Referred by:</p>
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
        );
      })()}
    </div>
  );
}

function StatusBadge({
  status,
  decision,
}: {
  status: AppealStatus;
  decision?: AppealDecision;
}) {
  const meta = getAppealBadgeMeta(status, decision);
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${meta.pillClass}`}
    >
      {status === "Decided" ? (
        <CheckCircle2 size={12} />
      ) : (
        <Clock3 size={12} />
      )}
      {meta.label}
    </span>
  );
}
