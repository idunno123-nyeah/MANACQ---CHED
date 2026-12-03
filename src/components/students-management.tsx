import { useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Edit2,
  Eye,
  GraduationCap,
  Plus,
  Search,
  Trash2,
  Upload,
  UserCheck,
  UserX,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  getStudentClearance,
  getViolationStatus,
  type Appeal,
  type Screen,
  type Student,
  type TalisayCollege,
  type Violation,
} from "./mock-data";

interface StudentsManagementProps {
  students: Student[];
  records: Violation[];
  appeals?: Appeal[];
  onSaveStudent: (
    student: Student,
    createPortalAccount?: boolean,
  ) => Promise<void>;
  onImportStudents: (
    students: Student[],
  ) => Promise<{ imported: number; updated: number; skipped: number }>;
  onDeleteStudent: (id: string) => Promise<void>;
  navigate: (screen: Screen, studentId?: string) => void;
}

const COLLEGES: TalisayCollege[] = ["CAS", "CBMA", "CIT", "COED", "COENG"];
const YEAR_LEVELS = ["1st Year", "2nd Year", "3rd Year", "4th Year", "5th Year"];
const PAGE_SIZE = 10;

function normalizeYearLevelLabel(raw: string): string {
  const lower = (raw || "").trim().toLowerCase();
  if (lower.startsWith("1") || lower.includes("first")) return "1st Year";
  if (lower.startsWith("2") || lower.includes("second")) return "2nd Year";
  if (lower.startsWith("3") || lower.includes("third")) return "3rd Year";
  if (lower.startsWith("4") || lower.includes("fourth")) return "4th Year";
  if (lower.startsWith("5") || lower.includes("fifth")) return "5th Year";
  return raw?.trim() || "1st Year";
}

function normalizeCollege(raw: string): TalisayCollege {
  const upper = raw.trim().toUpperCase();
  if ((COLLEGES as string[]).includes(upper)) {
    return upper as TalisayCollege;
  }
  return "CIT";
}

interface StudentFormState {
  studentId: string;
  name: string;
  college: TalisayCollege;
  course: string;
  section: string;
  year: string;
  email: string;
  phone: string;
  address: string;
  guardianName: string;
  guardianPhone: string;
  createPortalAccount: boolean;
}

const emptyForm: StudentFormState = {
  studentId: "",
  name: "",
  college: "CIT",
  course: "BS Information Systems",
  section: "BSIS 1A",
  year: "1st Year",
  email: "",
  phone: "",
  address: "Talisay City, Negros Occidental",
  guardianName: "",
  guardianPhone: "",
  createPortalAccount: true,
};

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function StudentsManagement({
  students,
  records,
  appeals = [],
  onSaveStudent,
  onImportStudents,
  onDeleteStudent,
  navigate,
}: StudentsManagementProps) {
  const [search, setSearch] = useState("");
  const [collegeFilter, setCollegeFilter] = useState("all");
  const [clearanceFilter, setClearanceFilter] = useState<
    "all" | "cleared" | "pending"
  >("all");
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [form, setForm] = useState<StudentFormState>(emptyForm);
  const [saving, setSaving] = useState(false);

  const [importOpen, setImportOpen] = useState(false);
  const [csvText, setCsvText] = useState("");
  const [importing, setImporting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Student | null>(null);
  const [deleting, setDeleting] = useState(false);

  const enriched = useMemo(() => {
    return students.map((student) => {
      const clearance = getStudentClearance(student.id, records);
      const activeCases = records.filter(
        (r) =>
          r.studentId === student.id &&
          getViolationStatus(r) !== "deleted" &&
          getViolationStatus(r) !== "cleared",
      ).length;
      const totalCases = records.filter(
        (r) =>
          r.studentId === student.id && getViolationStatus(r) !== "deleted",
      ).length;
      const openAppealsCount = appeals.filter(
        (a) => a.studentId === student.id && a.status !== "Decided",
      ).length;
      return { student, clearance, activeCases, totalCases, openAppealsCount };
    });
  }, [students, records, appeals]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enriched.filter(({ student, clearance }) => {
      const matchQuery =
        !q ||
        student.name.toLowerCase().includes(q) ||
        student.studentId.toLowerCase().includes(q) ||
        student.course.toLowerCase().includes(q) ||
        student.section.toLowerCase().includes(q) ||
        student.email.toLowerCase().includes(q);
      const matchCollege =
        collegeFilter === "all" || student.college === collegeFilter;
      const matchClearance =
        clearanceFilter === "all" || clearance === clearanceFilter;
      return matchQuery && matchCollege && matchClearance;
    });
  }, [enriched, search, collegeFilter, clearanceFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );

  const clearedCount = enriched.filter((e) => e.clearance === "cleared").length;
  const holdCount = enriched.filter((e) => e.clearance === "pending").length;

  const openAdd = () => {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (student: Student) => {
    setEditing(student);
    setForm({
      studentId: student.studentId,
      name: student.name,
      college: normalizeCollege(student.college || "CIT"),
      course: student.course,
      section: student.section,
      year: normalizeYearLevelLabel(student.year),
      email: student.email,
      phone: student.phone,
      address: student.address,
      guardianName: student.guardianName || "",
      guardianPhone: student.guardianPhone || "",
      createPortalAccount: false,
    });
    setModalOpen(true);
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    const cleanId = form.studentId.trim();
    if (!/^\d{8}$/.test(cleanId)) {
      toast.error(
        "Student ID must be an official 8-digit CHMSU number (e.g., 20210831).",
      );
      return;
    }
    if (!form.name.trim() || !form.course.trim()) {
      toast.error("Student full name and course are required.");
      return;
    }
    setSaving(true);
    try {
      const payload: Student = {
        id: editing?.id || `STU-${cleanId}`,
        studentId: cleanId,
        name: form.name.trim(),
        college: form.college,
        course: form.course.trim(),
        section: form.section.trim() || "1A",
        year: form.year,
        email: form.email.trim() || `${cleanId}@gmail.com`,
        phone: form.phone.trim() || "09000000000",
        address: form.address.trim() || "Talisay City, Negros Occidental",
        guardianName: form.guardianName.trim() || undefined,
        guardianPhone: form.guardianPhone.trim() || undefined,
        clearanceStatus: editing?.clearanceStatus || "Cleared",
      };
      await onSaveStudent(payload, !editing && form.createPortalAccount);
      toast.success(
        editing
          ? `Updated ${payload.name} (${payload.studentId})`
          : `Added ${payload.name} (${payload.studentId}) to Students Directory`,
      );
      setModalOpen(false);
      setEditing(null);
    } catch {
      // Error toast already shown by App
    } finally {
      setSaving(false);
    }
  };

  const parsedCsvPreview = useMemo(() => {
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return [];
    const firstCols = parseCsvLine(lines[0]).map((c) => c.toLowerCase());
    const hasHeader =
      firstCols[0]?.includes("student") || firstCols[0]?.includes("id");
    const dataLines = hasHeader ? lines.slice(1) : lines;
    return dataLines.map((line) => {
      const cols = parseCsvLine(line);
      const studentId = (cols[0] || "").trim();
      const name = (cols[1] || "").trim();
      const college = normalizeCollege(cols[2] || "CIT");
      const course = (cols[3] || "BS Information Systems").trim();
      const section = (cols[4] || "1A").trim();
      const year = (cols[5] || "1st Year").trim();
      const email = (cols[6] || `${studentId}@gmail.com`).trim();
      const phone = (cols[7] || "09000000000").trim();
      const address = (cols[8] || "Talisay City, Negros Occidental").trim();
      const guardianName = (cols[9] || "").trim() || undefined;
      const guardianPhone = (cols[10] || "").trim() || undefined;
      const valid = /^\d{8}$/.test(studentId) && Boolean(name);
      return {
        valid,
        student: {
          id: `STU-${studentId}`,
          studentId,
          name,
          college,
          course,
          section,
          year,
          email,
          phone,
          address,
          guardianName,
          guardianPhone,
          clearanceStatus: "Cleared" as const,
        },
      };
    });
  }, [csvText]);

  const handleImportSubmit = async () => {
    const validRows = parsedCsvPreview
      .filter((r) => r.valid)
      .map((r) => r.student);
    if (validRows.length === 0) {
      toast.error(
        "No valid rows found. Ensure each row begins with an 8-digit Student ID and Full Name.",
      );
      return;
    }
    setImporting(true);
    try {
      const summary = await onImportStudents(validRows);
      toast.success(
        `CSV import complete: ${summary.imported} added, ${summary.updated} updated${
          summary.skipped > 0 ? `, ${summary.skipped} skipped` : ""
        }.`,
      );
      setImportOpen(false);
      setCsvText("");
    } catch {
      // Error toast already handled
    } finally {
      setImporting(false);
    }
  };

  const downloadTemplate = () => {
    const template = [
      "Student ID,Full Name,College,Course,Section,Year,Email,Phone,Address,Guardian Name,Guardian Phone",
      '20251201,"Santos, Carlo M.",CIT,"BS Information Systems","BSIS 1A","1st Year",carlo.santos@gmail.com,09171234567,"Talisay City, Negros Occidental","Elena M. Santos",09179876543',
      '20251202,"Dela Cruz, Bianca R.",CBMA,"BS Accountancy","BSA 1B","1st Year",bianca.delacruz@gmail.com,09181234567,"Bacolod City, Negros Occidental","Ramon Dela Cruz",09187654321',
    ].join("\n");
    const blob = new Blob([template], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "CHMSU_Student_Import_Template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDeleteStudent(deleteTarget.id);
      toast.success(
        `Removed ${deleteTarget.name} (${deleteTarget.studentId}) from directory.`,
      );
      setDeleteTarget(null);
    } catch {
      // Error handled by App
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Students Directory
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Manage enrolled CHMSU Talisay Campus students, 8-digit IDs, guardian
            contacts, and bulk CSV roster imports.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-gray-50"
            onClick={() => setImportOpen(true)}
            type="button"
          >
            <Upload size={14} /> Import CSV
          </button>
          <button
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0e7a3a] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#095929]"
            onClick={openAdd}
            type="button"
          >
            <Plus size={14} /> Add Student
          </button>
        </div>
      </section>

      {/* Summary Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Total Enrolled Students
            </span>
            <GraduationCap className="text-[#0e7a3a]" size={18} />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {students.length}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            CHMSU Talisay (Main) Campus
          </p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Disciplinary Cleared
            </span>
            <UserCheck className="text-emerald-600" size={18} />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-700">
            {clearedCount}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Eligible for Registrar clearance release
          </p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Active Clearance Hold
            </span>
            <UserX className="text-amber-600" size={18} />
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-700">{holdCount}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Pending sanction or unresolved violation
          </p>
        </div>
      </section>

      {/* Filter Bar */}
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
              placeholder="Search by 8-digit Student ID, name, course, section, or email..."
              value={search}
            />
          </div>
          <select
            className="field sm:w-40"
            onChange={(e) => {
              setCollegeFilter(e.target.value);
              setPage(1);
            }}
            value={collegeFilter}
          >
            <option value="all">All Colleges</option>
            {COLLEGES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            className="field sm:w-44"
            onChange={(e) => {
              setClearanceFilter(
                e.target.value as "all" | "cleared" | "pending",
              );
              setPage(1);
            }}
            value={clearanceFilter}
          >
            <option value="all">All Clearance Status</option>
            <option value="cleared">Cleared</option>
            <option value="pending">Active Hold</option>
          </select>
        </div>

        {/* Table */}
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[780px] text-xs">
            <thead>
              <tr className="border-b border-gray-200 text-left font-semibold text-slate-700">
                <th className="px-3 py-3">Student ID</th>
                <th className="px-3 py-3">Full Name &amp; Contact</th>
                <th className="px-3 py-3">College &amp; Program</th>
                <th className="px-3 py-3">Section / Year</th>
                <th className="px-3 py-3 text-center">Cases</th>
                <th className="px-3 py-3 text-center">Clearance</th>
                <th className="px-3 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {paginated.length === 0 ? (
                <tr>
                  <td
                    className="px-3 py-10 text-center text-slate-400"
                    colSpan={7}
                  >
                    No student records match your filter criteria.
                  </td>
                </tr>
              ) : (
                paginated.map(
                  ({
                    student,
                    clearance,
                    activeCases,
                    totalCases,
                    openAppealsCount,
                  }) => (
                    <tr
                      className="transition hover:bg-gray-50/80"
                      key={student.id}
                    >
                      <td className="px-3 py-3 font-mono font-semibold text-slate-800">
                        {student.studentId}
                      </td>
                      <td className="px-3 py-3">
                        <p className="font-semibold text-slate-900">
                          {student.name}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {student.email} · {student.phone}
                        </p>
                        {student.guardianName && (
                          <p className="text-[10px] text-slate-400">
                            Guardian: {student.guardianName}
                            {student.guardianPhone
                              ? ` (${student.guardianPhone})`
                              : ""}
                          </p>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <span className="inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                          {student.college}
                        </span>
                        <p className="mt-0.5 text-slate-700">
                          {student.course}
                        </p>
                      </td>
                      <td className="px-3 py-3 text-slate-600">
                        <p className="font-medium text-slate-800">
                          {student.section}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {student.year}
                        </p>
                      </td>
                      <td className="px-3 py-3 text-center">
                        <span className="font-semibold text-slate-800">
                          {totalCases}
                        </span>
                        {activeCases > 0 && (
                          <span className="ml-1 text-[10px] font-semibold text-amber-700">
                            ({activeCases} open)
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <div className="flex flex-col items-center gap-1">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                              clearance === "cleared"
                                ? "badge-cleared"
                                : "badge-pending"
                            }`}
                          >
                            {clearance === "cleared" ? "Cleared" : "Active Hold"}
                          </span>
                          {openAppealsCount > 0 && (
                            <span className="inline-block rounded-full border border-purple-200 bg-purple-50 px-2 py-0.5 text-[10px] font-semibold text-purple-800">
                              {openAppealsCount} On Appeal
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-emerald-50 hover:text-[#0e7a3a]"
                            onClick={() =>
                              navigate("violator-profile", student.id)
                            }
                            title="View Disciplinary Record"
                            type="button"
                          >
                            <Eye size={14} />
                          </button>
                          <button
                            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-blue-50 hover:text-blue-600"
                            onClick={() => openEdit(student)}
                            title="Edit Student"
                            type="button"
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-red-50 hover:text-red-600"
                            onClick={() => setDeleteTarget(student)}
                            title="Remove Student"
                            type="button"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ),
                )
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {filtered.length > PAGE_SIZE && (
          <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3 text-xs text-slate-600">
            <span>
              Showing {(safePage - 1) * PAGE_SIZE + 1}–
              {Math.min(safePage * PAGE_SIZE, filtered.length)} of{" "}
              {filtered.length} students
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

      {/* Add / Edit Student Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <button
            aria-label="Close modal"
            className="animate-backdrop absolute inset-0 bg-slate-950/40"
            onClick={() => setModalOpen(false)}
          />
          <section className="animate-modal relative z-10 max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-gray-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {editing ? "Edit Student Record" : "Add Enrolled Student"}
                </h3>
                <p className="text-xs text-slate-500">
                  CHMSU Talisay Campus Master Student Directory
                </p>
              </div>
              <button
                className="rounded-lg p-1 text-slate-400 hover:bg-gray-100"
                onClick={() => setModalOpen(false)}
                type="button"
              >
                <X size={18} />
              </button>
            </div>

            <form className="space-y-4 p-6" onSubmit={handleSave}>
              <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-slate-700">
                    8-Digit Student ID <span className="text-red-500">*</span>
                  </span>
                  <input
                    className="field font-mono"
                    maxLength={8}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        studentId: e.target.value.replace(/\D/g, ""),
                      })
                    }
                    placeholder="e.g. 20251201"
                    required
                    value={form.studentId}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-slate-700">
                    Full Name <span className="text-red-500">*</span>
                  </span>
                  <input
                    className="field"
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Carlo M. Santos"
                    required
                    value={form.name}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-slate-700">
                    College
                  </span>
                  <select
                    className="field"
                    onChange={(e) =>
                      setForm({
                        ...form,
                        college: normalizeCollege(e.target.value),
                      })
                    }
                    value={form.college}
                  >
                    {COLLEGES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-slate-700">
                    Course / Program <span className="text-red-500">*</span>
                  </span>
                  <input
                    className="field"
                    onChange={(e) =>
                      setForm({ ...form, course: e.target.value })
                    }
                    placeholder="e.g. BS Information Systems"
                    required
                    value={form.course}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-slate-700">
                    Section
                  </span>
                  <input
                    className="field"
                    onChange={(e) =>
                      setForm({ ...form, section: e.target.value })
                    }
                    placeholder="e.g. BSIS 3A"
                    value={form.section}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-slate-700">
                    Year Level
                  </span>
                  <select
                    className="field"
                    onChange={(e) => setForm({ ...form, year: e.target.value })}
                    value={form.year}
                  >
                    {YEAR_LEVELS.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-slate-700">
                    Email Address
                  </span>
                  <input
                    className="field"
                    onChange={(e) =>
                      setForm({ ...form, email: e.target.value })
                    }
                    placeholder="e.g. juan.delacruz@gmail.com"
                    type="email"
                    value={form.email}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-slate-700">
                    Mobile Number
                  </span>
                  <input
                    className="field"
                    onChange={(e) =>
                      setForm({ ...form, phone: e.target.value })
                    }
                    placeholder="09171234567"
                    value={form.phone}
                  />
                </label>
              </div>

              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-700">
                  Home Address
                </span>
                <input
                  className="field"
                  onChange={(e) =>
                    setForm({ ...form, address: e.target.value })
                  }
                  placeholder="Talisay City, Negros Occidental"
                  value={form.address}
                />
              </label>

              <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-3.5">
                <p className="mb-2 text-[11px] font-semibold text-slate-700">
                  Parent / Guardian Contact (Optional — for major offense notice)
                </p>
                <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2">
                  <input
                    className="field bg-white"
                    onChange={(e) =>
                      setForm({ ...form, guardianName: e.target.value })
                    }
                    placeholder="Parent / Guardian Full Name"
                    value={form.guardianName}
                  />
                  <input
                    className="field bg-white"
                    onChange={(e) =>
                      setForm({ ...form, guardianPhone: e.target.value })
                    }
                    placeholder="Guardian Phone Number"
                    value={form.guardianPhone}
                  />
                </div>
              </div>

              {!editing && (
                <label className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-xs text-slate-700">
                  <input
                    checked={form.createPortalAccount}
                    className="mt-0.5 rounded accent-[#0e7a3a]"
                    onChange={(e) =>
                      setForm({
                        ...form,
                        createPortalAccount: e.target.checked,
                      })
                    }
                    type="checkbox"
                  />
                  <span>
                    <strong className="text-[#0e7a3a]">
                      Create Student Portal login automatically
                    </strong>
                    <span className="block text-[11px] text-slate-500">
                      Generates an active Student user account linked to this
                      email (default temporary password:{" "}
                      <code className="font-mono">student123</code>).
                    </span>
                  </span>
                </label>
              )}

              <div className="flex justify-end gap-2 border-t border-gray-100 pt-3">
                <button
                  className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
                  onClick={() => setModalOpen(false)}
                  type="button"
                >
                  Cancel
                </button>
                <button
                  className="rounded-lg bg-[#0e7a3a] px-5 py-2 text-xs font-semibold text-white hover:bg-[#095929] disabled:opacity-60"
                  disabled={saving}
                  type="submit"
                >
                  {saving
                    ? "Saving..."
                    : editing
                      ? "Save Changes"
                      : "Add Student"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* CSV Import Modal */}
      {importOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <button
            aria-label="Close import modal"
            className="animate-backdrop absolute inset-0 bg-slate-950/40"
            onClick={() => setImportOpen(false)}
          />
          <section className="animate-modal relative z-10 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-gray-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Bulk Import Students (CSV)
                </h3>
                <p className="text-xs text-slate-500">
                  Upload or paste registrar enrollment rows using official
                  8-digit CHMSU Student IDs.
                </p>
              </div>
              <button
                className="rounded-lg p-1 text-slate-400 hover:bg-gray-100"
                onClick={() => setImportOpen(false)}
                type="button"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-4 p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gray-200 bg-gray-50 p-3 text-xs">
                <span className="text-slate-600">
                  Columns:{" "}
                  <code className="font-mono text-[11px] text-slate-800">
                    StudentID, Name, College, Course, Section, Year, Email,
                    Phone, Address, GuardianName, GuardianPhone
                  </code>
                </span>
                <button
                  className="inline-flex items-center gap-1 font-semibold text-[#0e7a3a] hover:underline"
                  onClick={downloadTemplate}
                  type="button"
                >
                  <Download size={13} /> Download Template CSV
                </button>
              </div>

              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-700">
                  Choose a `.csv` file (optional)
                </span>
                <input
                  accept=".csv,text/csv"
                  className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#0e7a3a] hover:file:bg-emerald-100"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () =>
                      setCsvText(String(reader.result || ""));
                    reader.readAsText(file);
                  }}
                  type="file"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-700">
                  Or paste CSV rows directly
                </span>
                <textarea
                  className="field min-h-36 font-mono text-[11px]"
                  onChange={(e) => setCsvText(e.target.value)}
                  placeholder='20251201,"Santos, Carlo M.",CIT,"BS Information Systems","BSIS 1A","1st Year",carlo.santos@gmail.com,09171234567,"Talisay City"'
                  value={csvText}
                />
              </label>

              {parsedCsvPreview.length > 0 && (
                <div className="rounded-xl border border-gray-200 p-3 text-xs">
                  <p className="font-semibold text-slate-800">
                    Preview: {parsedCsvPreview.filter((r) => r.valid).length}{" "}
                    valid row(s),{" "}
                    {parsedCsvPreview.filter((r) => !r.valid).length} invalid
                    row(s)
                  </p>
                  <div className="mt-2 max-h-36 overflow-y-auto divide-y divide-gray-100">
                    {parsedCsvPreview.slice(0, 8).map((row, idx) => (
                      <div
                        className="flex items-center justify-between py-1.5 text-[11px]"
                        key={idx}
                      >
                        <span className="font-mono text-slate-700">
                          {row.student.studentId || "—"} ·{" "}
                          {row.student.name || "(Missing name)"} (
                          {row.student.college})
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            row.valid
                              ? "bg-emerald-50 text-[#0e7a3a]"
                              : "bg-red-50 text-red-600"
                          }`}
                        >
                          {row.valid ? "Valid" : "Invalid 8-digit ID"}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 border-t border-gray-100 pt-3">
                <button
                  className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
                  onClick={() => setImportOpen(false)}
                  type="button"
                >
                  Cancel
                </button>
                <button
                  className="rounded-lg bg-[#0e7a3a] px-5 py-2 text-xs font-semibold text-white hover:bg-[#095929] disabled:opacity-60"
                  disabled={
                    importing ||
                    parsedCsvPreview.filter((r) => r.valid).length === 0
                  }
                  onClick={handleImportSubmit}
                  type="button"
                >
                  {importing
                    ? "Importing..."
                    : `Import ${parsedCsvPreview.filter((r) => r.valid).length} Student(s)`}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <button
            aria-label="Close confirmation"
            className="animate-backdrop absolute inset-0 bg-slate-950/40"
            onClick={() => setDeleteTarget(null)}
          />
          <section className="animate-modal relative z-10 w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl">
            <h3 className="text-sm font-bold text-slate-900">
              Remove Student from Directory?
            </h3>
            <p className="mt-2 text-xs text-slate-600">
              Are you sure you want to delete{" "}
              <strong>{deleteTarget.name}</strong> (
              <span className="font-mono">{deleteTarget.studentId}</span>)?
              Students with active violation records cannot be deleted until
              their cases are archived.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
                onClick={() => setDeleteTarget(null)}
                type="button"
              >
                Cancel
              </button>
              <button
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                disabled={deleting}
                onClick={confirmDelete}
                type="button"
              >
                {deleting ? "Removing..." : "Remove Student"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
