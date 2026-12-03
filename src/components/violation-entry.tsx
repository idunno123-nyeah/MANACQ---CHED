import { useEffect, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckSquare,
  ChevronDown,
  MessageCircle,
  Search,
  Square,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  generateUniqueRecordId,
  getPhTodayIso,
  getPrescribedHandbookPenalty,
  getResponsibleAuthority,
  getStudentClearance,
  isDismissedOnAppeal,
  locationOptions,
  proofBasisOptions,
  type Offense,
  type Screen,
  type Student,
  type Violation,
} from "./mock-data";

interface ViolationEntryProps {
  navigate: (screen: Screen, studentId?: string) => void;
  onCreate: (record: Violation | Violation[]) => Promise<void> | void;
  students?: Student[];
  offenses?: Offense[];
  records?: Violation[];
  recorderName?: string;
  initialStudentId?: string;
}

const categoryStyles = {
  Minor: {
    surface: "border-gray-200 bg-[#fafafa]",
    header: "bg-gray-100/80 border-gray-200",
    badge: "badge-minor",
  },
  Major: {
    surface: "border-amber-200/80 bg-[#fcfaf5]",
    header: "bg-[#f7f0e4] border-amber-200/80",
    badge: "badge-major",
  },
};

export function ViolationEntry({
  navigate,
  onCreate,
  students = [],
  offenses = [],
  records,
  recorderName = "Current CHMSU User",
  initialStudentId,
}: ViolationEntryProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Student[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);

  useEffect(() => {
    if (initialStudentId) {
      const match = students.find(
        (s) => s.id === initialStudentId || s.studentId === initialStudentId,
      );
      if (match) {
        setSelectedStudent(match);
        setSearchQuery(`${match.name} (${match.studentId})`);
        setSearchResults([]);
      }
    }
  }, [initialStudentId, students]);
  const [selectedOffenses, setSelectedOffenses] = useState<string[]>([]);
  const [offenseSearch, setOffenseSearch] = useState("");
  const [reporterRole, setReporterRole] = useState(
    "Campus Security Officer (Main Gate)",
  );
  const [location, setLocation] = useState("");
  const getDefaultCampusTime = () => {
    const now = new Date().toTimeString().slice(0, 5);
    if (now < "06:00") return "08:00";
    if (now > "19:00") return "19:00";
    return now;
  };
  const [date, setDate] = useState(getPhTodayIso());
  const [time, setTime] = useState(getDefaultCampusTime);
  const [notes, setNotes] = useState("");
  const [proofBasis, setProofBasis] = useState<string>(proofBasisOptions[0]);
  const [proofReference, setProofReference] = useState("");
  const [witnesses, setWitnesses] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const searchStudents = (query: string) =>
    students.filter((student) => {
      const searchValue = query.toLowerCase().trim();
      return (
        student.name.toLowerCase().includes(searchValue) ||
        student.studentId.toLowerCase().includes(searchValue) ||
        student.section.toLowerCase().includes(searchValue) ||
        student.course.toLowerCase().includes(searchValue) ||
        student.college.toLowerCase().includes(searchValue)
      );
    });

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    const trimmed = query.trim();
    const exactIdMatch =
      /^\d{8}$/.test(trimmed) &&
      students.find((student) => student.studentId === trimmed);
    if (exactIdMatch) {
      setSelectedStudent(exactIdMatch);
      setSearchResults([]);
      return;
    }
    setSelectedStudent(null);
    setSearchResults(trimmed.length < 2 ? [] : searchStudents(query));
  };

  const selectStudent = (student: Student) => {
    setSelectedStudent(student);
    setSearchQuery(`${student.name} (${student.studentId})`);
    setSearchResults([]);
  };

  const clearStudent = () => {
    setSelectedStudent(null);
    setSearchQuery("");
    setSearchResults([]);
    setSelectedOffenses([]);
  };

  const toggleOffense = (offenseName: string) => {
    setSelectedOffenses((current) =>
      current.includes(offenseName)
        ? current.filter((item) => item !== offenseName)
        : [...current, offenseName],
    );
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    if (!selectedStudent) {
      toast.error("Please select a student first.");
      return;
    }
    if (selectedOffenses.length === 0) {
      toast.error("Please select at least one offense.");
      return;
    }
    if (!location) {
      toast.error("Please select the Talisay Campus location.");
      return;
    }
    const extraMetadata = [
      notes.trim(),
      witnesses.trim() ? `Witness(es): ${witnesses.trim()}` : "",
    ]
      .filter(Boolean)
      .join(" | ");

    const newRecords: Violation[] = selectedOffenses.map((offenseName) => {
      const offense = offenses.find((item) => item.name === offenseName);
      return {
        id: generateUniqueRecordId("VIO"),
          studentId: selectedStudent.id,
          studentName: selectedStudent.name,
          studentNo: selectedStudent.studentId,
          offense: offenseName,
          offenseCategory: offense?.category ?? "Minor",
          status: "pending",
          date,
          time,
          location,
          recordedBy: `${recorderName} (${reporterRole})`,
          proofBasis: proofBasis || undefined,
          proofReference:
            proofBasis === "Campus CCTV Timestamp Reference"
              ? proofReference.trim() || undefined
              : undefined,
          notes: extraMetadata || undefined,
          ruleSection: offense?.handbookNo
            ? `CHMSU Handbook — ${offense.category} Offense #${offense.handbookNo} (${offense.nature ?? "Administrative"})`
            : `CHMSU Handbook — ${offense?.category ?? "Minor"} Offense`,
        };
      },
    );
    if (!time || time < "06:00" || time > "19:00") {
      toast.error(
        "Violation time must be within CHMSU campus hours (6:00 AM – 7:00 PM).",
      );
      return;
    }
    setSubmitting(true);
    try {
      await onCreate(newRecords);
      setSubmitted(true);
      toast.success(
        `Violation recorded for ${selectedStudent.name} (${selectedStudent.studentId}).`,
      );
    } catch {
      // Error toast already handled by App
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setSubmitted(false);
    setSelectedStudent(null);
    setSearchQuery("");
    setSearchResults([]);
    setSelectedOffenses([]);
    setLocation("");
    setDate(getPhTodayIso());
    setTime(getDefaultCampusTime());
    setNotes("");
    setProofBasis(proofBasisOptions[0]);
    setProofReference("");
    setWitnesses("");
  };

  const activeOffenses = offenses.filter((offense) => offense.isActive);
  const selectedStudentClearance = selectedStudent
    ? getStudentClearance(selectedStudent.id, records)
    : "cleared";

  const step1Done = Boolean(selectedStudent);
  const step2Done = selectedOffenses.length > 0;
  const step3Done = Boolean(location);

  if (submitted) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-slate-900">
            Violation Recorded
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            The violation record has been saved and the student has been notified.
          </p>
        </div>

        {/* CHMSU SIS Tracker Card */}
        <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-2xs sm:p-8">
          <h3 className="text-sm font-semibold text-slate-900">
            Case Progress
          </h3>

          {/* 4-Node Horizontal Connected Stepper */}
          <div className="my-7 px-2 sm:px-6">
            <div className="relative flex items-center justify-between">
              <div className="absolute left-6 right-6 top-4 -z-0 h-1 bg-gradient-to-r from-[#0e7a3a] via-[#0e7a3a] to-[#c2851a]" />
              {[
                { label: "Recorded", done: true },
                { label: "Queued", done: true },
                { label: "Student Notified", done: true },
                { label: "Pending Sanction", done: false },
              ].map((step) => (
                <div
                  className="relative z-10 flex flex-col items-center gap-2 bg-white px-2"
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
                    className={`text-[11px] font-medium ${
                      step.done ? "text-slate-700" : "font-semibold text-[#b4690e]"
                    }`}
                  >
                    {step.label}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Warm Amber Callout Box */}
          <div className="rounded-xl border border-[#e5d0ae] bg-[#f7f0e4] px-6 py-8 text-center">
            <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-[#eddabb] text-[#b4690e]">
              <AlertCircle size={24} />
            </div>
            <span className="inline-block rounded-full border border-[#e2c89c] bg-[#f3e6cf] px-3 py-0.5 text-[10px] font-medium text-[#9a5b13]">
              Notification Sent
            </span>
            <h4 className="mt-2.5 text-lg font-bold text-[#b4690e]">
              Violation Saved &amp; Clearance on Hold
            </h4>
            <p className="mx-auto mt-2 max-w-lg text-xs leading-relaxed text-[#b4690e]/90">
              A violation record was saved for{" "}
              <strong>{selectedStudent?.name}</strong> (ID:{" "}
              <strong className="font-mono">{selectedStudent?.studentId}</strong>). An
              email notification has been sent to{" "}
              <strong>{selectedStudent?.email}</strong>. The student&apos;s
              clearance is marked as pending until the sanction is completed.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <button
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0e7a3a] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#095929]"
                onClick={() => navigate("violator-profile", selectedStudent?.id)}
              >
                <MessageCircle size={14} /> View Student Profile
              </button>
              <button
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#d6bc92] bg-white px-4 py-2 text-xs font-semibold text-[#9a5b13] transition hover:bg-[#fcf8f2]"
                onClick={handleReset}
              >
                Record Another
              </button>
            </div>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Centered Page Header */}
      <div className="text-center">
        <h2 className="text-2xl font-bold text-slate-900">
          Record Violation
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Search for a student, select the offense, and fill in the violation details.
        </p>
      </div>

      {/* Progress Stepper Card */}
      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-2xs">
        <h3 className="text-sm font-semibold text-slate-900">
          Recording Steps
        </h3>
        <div className="mt-6 px-2 sm:px-8">
          <div className="relative flex items-center justify-between">
            <div className="absolute left-8 right-8 top-4 -z-0 h-1 bg-gray-200" />
            <div
              className="absolute left-8 top-4 -z-0 h-1 bg-[#0e7a3a] transition-all duration-300"
              style={{
                width:
                  step1Done && step2Done && step3Done
                    ? "calc(100% - 4rem)"
                    : step1Done && step2Done
                      ? "66%"
                      : step1Done
                        ? "33%"
                        : "0%",
              }}
            />
            {[
              { label: "Select Student", done: step1Done, active: !step1Done },
              {
                label: "Select Offense",
                done: step2Done,
                active: step1Done && !step2Done,
              },
              {
                label: "Enter Details",
                done: step3Done,
                active: step2Done && !step3Done,
              },
              {
                label: "Ready to Save",
                done: false,
                active: step1Done && step2Done && step3Done,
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
                ) : step.active ? (
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-[#c2851a] text-white ring-2 ring-[#c2851a] ring-offset-2">
                    <span className="text-sm font-black">!</span>
                  </span>
                ) : (
                  <span className="grid h-8 w-8 place-items-center rounded-full border-2 border-gray-300 bg-white text-xs font-bold text-slate-400">
                    •
                  </span>
                )}
                <span
                  className={`text-[10px] leading-tight sm:text-[11px] ${
                    step.done
                      ? "font-medium text-slate-800"
                      : step.active
                        ? "font-semibold text-[#b4690e]"
                        : "text-slate-400"
                  }`}
                >
                  {step.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <form className="space-y-5" onSubmit={handleSubmit}>
        {/* STEP 1: SELECT STUDENT */}
        <section className="relative z-20 rounded-2xl border border-gray-200 bg-white p-6 shadow-2xs">
          <h3 className="text-sm font-semibold text-slate-900">
            1. Select Student
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Search by 8-digit Student ID, name, or college.
          </p>

          <div className="relative mt-4">
            <Search
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              size={16}
            />
            <input
              className="field py-2.5 pl-10 pr-10"
              onChange={(event) => handleSearch(event.target.value)}
              onFocus={() => {
                if (searchQuery.length >= 2 && !selectedStudent) {
                  setSearchResults(searchStudents(searchQuery));
                }
              }}
              placeholder="Enter 8-digit Student ID (e.g. 20221048), Full Name, or College (COENG, CIT, COED, CAS, CBMA)..."
              type="search"
              value={searchQuery}
            />
            {selectedStudent && (
              <button
                aria-label="Clear selected student"
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-gray-100 hover:text-slate-700"
                onClick={clearStudent}
                type="button"
              >
                <X size={15} />
              </button>
            )}
            {searchResults.length > 0 && (
              <div className="absolute left-0 right-0 top-full z-30 mt-1.5 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xl">
                {searchResults.map((student) => {
                  const status = getStudentClearance(student.id, records);
                  return (
                    <button
                      className="flex w-full items-center justify-between gap-3 border-b border-gray-100 px-4 py-3 text-left transition last:border-0 hover:bg-gray-50"
                      key={student.id}
                      onClick={() => selectStudent(student)}
                      type="button"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-slate-900">
                            {student.name}
                          </span>
                          <span className="font-mono text-xs text-slate-500">
                            {student.studentId}
                          </span>
                          <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#0e7a3a]">
                            {student.college}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-[11px] text-slate-500">
                          {student.course} · {student.section}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                          status === "pending"
                            ? "badge-pending"
                            : "badge-cleared"
                        }`}
                      >
                        {status === "pending" ? "Hold Active" : "Cleared"}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Tinted Green-Label Summary Box (Exact match to "Program: / Major: / Curriculum:" in Screenshot 2) */}
          {selectedStudent && (
            <div className="sis-info-box mt-4 space-y-2 p-4 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center">
                <span className="w-36 shrink-0 font-semibold text-[#0e7a3a]">
                  Student Name:
                </span>
                <span className="font-medium text-slate-700">
                  {selectedStudent.name}
                </span>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center">
                <span className="w-36 shrink-0 font-semibold text-[#0e7a3a]">
                  8-Digit Student ID:
                </span>
                <span className="font-mono font-semibold text-slate-700">
                  {selectedStudent.studentId}
                </span>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center">
                <span className="w-36 shrink-0 font-semibold text-[#0e7a3a]">
                  Program:
                </span>
                <span className="text-slate-600">
                  {selectedStudent.course} ({selectedStudent.college})
                </span>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center">
                <span className="w-36 shrink-0 font-semibold text-[#0e7a3a]">
                  Section & Year:
                </span>
                <span className="text-slate-600">
                  {selectedStudent.section} · {selectedStudent.year}
                </span>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center">
                <span className="w-36 shrink-0 font-semibold text-[#0e7a3a]">
                  Clearance Status:
                </span>
                <span>
                  <span
                    className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                      selectedStudentClearance === "pending"
                        ? "badge-pending"
                        : "badge-cleared"
                    }`}
                  >
                    {selectedStudentClearance === "pending"
                      ? "Active Sanctions / Unverified"
                      : "Cleared"}
                  </span>
                </span>
              </div>
            </div>
          )}
        </section>

        {/* STEP 2: SELECT OFFENSES */}
        <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                2. Select Offense
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Choose the violation(s) committed based on the CHMSU Student Handbook.
              </p>
            </div>
            {selectedOffenses.length > 0 && (
              <span className="rounded-full border border-emerald-300 bg-emerald-50 px-3 py-0.5 text-xs font-medium text-[#0e7a3a]">
                Total Selected: {selectedOffenses.length}
              </span>
            )}
          </div>

          <div className="mt-3 relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              size={14}
            />
            <input
              className="field pl-9 text-xs"
              onChange={(e) => setOffenseSearch(e.target.value)}
              placeholder="Filter the 49 official CHMSU Handbook offenses by number (#1–49) or keyword..."
              type="search"
              value={offenseSearch}
            />
          </div>

          <div className="mt-4 space-y-3.5">
            {(["Minor", "Major"] as const).map((category) => {
              const q = offenseSearch.trim().toLowerCase();
              const categoryOffenses = activeOffenses.filter(
                (offense) =>
                  offense.category === category &&
                  (!q ||
                    offense.name.toLowerCase().includes(q) ||
                    String(offense.handbookNo || "").includes(q) ||
                    (offense.nature || "").toLowerCase().includes(q)),
              );
              const styles = categoryStyles[category];
              return (
                <div
                  className={`overflow-hidden rounded-xl border ${styles.surface}`}
                  key={category}
                >
                  <div
                    className={`flex items-center justify-between border-b px-4 py-2.5 ${styles.header}`}
                  >
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${styles.badge}`}
                    >
                      {category === "Minor"
                        ? "A. Minor Offenses (#1–18)"
                        : "B. Major / Serious Offenses (#19–49)"}
                    </span>
                    <span className="text-xs text-slate-500">
                      Showing: {categoryOffenses.length}
                    </span>
                  </div>
                  <div className="grid max-h-72 grid-cols-1 gap-2 overflow-y-auto p-3 sm:grid-cols-2">
                    {categoryOffenses.map((offense) => {
                      const checked = selectedOffenses.includes(offense.name);
                      return (
                        <button
                          className={`flex items-start gap-2.5 rounded-lg border p-3 text-left transition ${
                            checked
                              ? "border-[#0e7a3a] bg-white shadow-2xs"
                              : "border-gray-200/70 bg-white hover:border-gray-300"
                          }`}
                          key={offense.id}
                          onClick={() => toggleOffense(offense.name)}
                          type="button"
                        >
                          {checked ? (
                            <CheckSquare
                              className="mt-0.5 shrink-0 text-[#0e7a3a]"
                              size={16}
                            />
                          ) : (
                            <Square
                              className="mt-0.5 shrink-0 text-gray-300"
                              size={16}
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <span
                              className={`block text-xs leading-snug ${
                                checked
                                  ? "font-semibold text-[#0e7a3a]"
                                  : "font-medium text-slate-800"
                              }`}
                            >
                              {offense.handbookNo ? `#${offense.handbookNo} · ` : ""}
                              {offense.name}
                            </span>
                            {offense.nature && (
                              <span className="mt-1 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                                {offense.nature}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {selectedStudent && selectedOffenses.length > 0 && (
            <div className="sis-info-box mt-4 p-4">
              <p className="text-xs font-semibold text-[#0e7a3a]">
                Official CHMSU Handbook Penalty &amp; Locus of Responsibility Assessment:
              </p>
              <div className="mt-2.5 space-y-2">
                {selectedOffenses.map((offenseName) => {
                  const offenseObj = offenses.find(
                    (item) => item.name === offenseName,
                  );
                  const category = offenseObj?.category ?? "Minor";
                  const nature = offenseObj?.nature ?? "Administrative";
                  const priorOccurrences = (records ?? []).filter(
                    (rec) =>
                      rec.studentId === selectedStudent.id &&
                      rec.status !== "deleted" &&
                      !isDismissedOnAppeal(rec) &&
                      rec.offense === offenseName,
                  ).length;
                  const nextInstance = priorOccurrences + 1;
                  const ordinalLabel =
                    nextInstance === 1
                      ? "1st Offense"
                      : nextInstance === 2
                        ? "2nd Offense"
                        : `${nextInstance}rd+ Offense`;
                  const prescribed = getPrescribedHandbookPenalty(
                    category,
                    nextInstance,
                  );
                  const authority = getResponsibleAuthority(nature, category);

                  return (
                    <div
                      className="space-y-1 rounded-lg border border-gray-200 bg-white px-3.5 py-2.5 text-xs"
                      key={offenseName}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-slate-800">
                            {offenseObj?.handbookNo
                              ? `#${offenseObj.handbookNo} `
                              : ""}
                            {offenseName}
                          </span>
                          <span className="badge-minor rounded-full px-2 py-0.5 text-[10px] font-medium">
                            {ordinalLabel}
                          </span>
                        </div>
                        <span className="font-semibold text-[#0e7a3a]">
                          {prescribed.sanction}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        <strong>Handling Authority ({nature} / {category}):</strong>{" "}
                        {authority} · {prescribed.note}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* STEP 3: VIOLATION DETAILS */}
        <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-2xs">
          <h3 className="text-sm font-semibold text-slate-900">
            3. Violation Details
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Fill in where and when the violation happened.
          </p>

          <div className="mt-4 grid grid-cols-1 items-end gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label>
              <span className="mb-1.5 block text-xs font-medium text-slate-700">
                Reported By <span className="text-red-500">*</span>
              </span>
              <span className="relative block">
                <select
                  className="field appearance-none pr-9"
                  onChange={(event) => setReporterRole(event.target.value)}
                  value={reporterRole}
                >
                  <option value="Campus Security Officer (Main Gate)">
                    Campus Security Officer (Main Gate)
                  </option>
                  <option value="Faculty Member (Talisay Campus)">
                    Faculty Member (Talisay Campus)
                  </option>
                  <option value="Machine Shop / Lab Custodian">
                    Machine Shop / Lab Custodian
                  </option>
                  <option value="OSAS Student Discipline Officer">
                    OSAS Student Discipline Officer
                  </option>
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                  size={15}
                />
              </span>
            </label>
            <label>
              <span className="mb-1.5 block text-xs font-medium text-slate-700">
                Date
              </span>
              <input
                className="field"
                max={getPhTodayIso()}
                onChange={(event) => setDate(event.target.value)}
                required
                type="date"
                value={date}
              />
            </label>
            <label>
              <span className="mb-1.5 block text-xs font-medium text-slate-700">
                Time{" "}
                <span className="font-normal text-slate-500">(6 AM–7 PM)</span>
              </span>
              <input
                className="field"
                max="19:00"
                min="06:00"
                onChange={(event) => setTime(event.target.value)}
                required
                type="time"
                value={time}
              />
            </label>
            <label className="sm:col-span-2 lg:col-span-3">
              <span className="mb-1.5 block text-xs font-medium text-slate-700">
                Location{" "}
                <span className="text-red-500">*</span>
              </span>
              <span className="relative block">
                <select
                  className="field appearance-none pr-9"
                  onChange={(event) => setLocation(event.target.value)}
                  required
                  value={location}
                >
                  <option value="">
                    Select campus building or area...
                  </option>
                  {locationOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                  size={15}
                />
              </span>
            </label>
            <label
              className={
                proofBasis === "Campus CCTV Timestamp Reference"
                  ? ""
                  : "sm:col-span-1 lg:col-span-2"
              }
            >
              <span className="mb-1.5 block text-xs font-medium text-slate-700">
                Proof / Verification Basis
              </span>
              <span className="relative block">
                <select
                  className="field appearance-none pr-9"
                  onChange={(event) => {
                    const next = event.target.value;
                    setProofBasis(next);
                    if (next !== "Campus CCTV Timestamp Reference") {
                      setProofReference("");
                    }
                  }}
                  value={proofBasis}
                >
                  {proofBasisOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                  size={15}
                />
              </span>
            </label>
            {proofBasis === "Campus CCTV Timestamp Reference" && (
              <label>
                <span className="mb-1.5 block text-xs font-medium text-slate-700">
                  CCTV Camera &amp; Timestamp{" "}
                  <span className="font-normal text-slate-400">(optional)</span>
                </span>
                <input
                  className="field"
                  onChange={(event) => setProofReference(event.target.value)}
                  placeholder="e.g. CCTV Cam 2 @ 10:15"
                  type="text"
                  value={proofReference}
                />
              </label>
            )}
            <label>
              <span className="mb-1.5 block text-xs font-medium text-slate-700">
                Witness Name &amp; Role{" "}
                <span className="font-normal text-slate-400">(optional)</span>
              </span>
              <input
                className="field"
                onChange={(event) => setWitnesses(event.target.value)}
                placeholder="e.g. SG Dela Cruz, Prof. Santos..."
                type="text"
                value={witnesses}
              />
            </label>
            <label className="sm:col-span-2 lg:col-span-3">
              <span className="mb-1.5 block text-xs font-medium text-slate-700">
                Notes / Description{" "}
                <span className="font-normal text-slate-400">(optional)</span>
              </span>
              <textarea
                className="field min-h-24 resize-none"
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Briefly describe what happened..."
                value={notes}
              />
            </label>
          </div>

          {/* Simple Notice Box */}
          <div className="mt-5 rounded-xl border border-[#e5d0ae] bg-[#f7f0e4] p-4 text-xs text-[#b4690e]">
            <p className="flex items-center gap-2 font-bold">
              <AlertCircle className="shrink-0" size={16} />
              Automatic Student Notification
            </p>
            <p className="mt-1 leading-relaxed text-[#b4690e]/90">
              Saving this record will notify the student via their registered
              email address and mark their clearance as{" "}
              <strong>Pending</strong> until resolved.
            </p>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-end gap-3 border-t border-gray-100 pt-4">
            <button
              className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-gray-50"
              onClick={handleReset}
              type="button"
            >
              Clear
            </button>
            <button
              className="rounded-lg bg-[#0e7a3a] px-5 py-2 text-xs font-semibold text-white transition hover:bg-[#095929] disabled:opacity-60"
              disabled={submitting}
              type="submit"
            >
              {submitting ? "Saving..." : "Save Violation"}
            </button>
          </div>
        </section>
      </form>
    </div>
  );
}
