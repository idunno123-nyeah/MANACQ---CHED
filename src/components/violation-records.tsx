import { useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Filter,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  getViolationDisplayState,
  getViolationStatus,
  type Appeal,
  type Screen,
  type Violation,
} from "./mock-data";

interface ViolationRecordsProps {
  navigate: (screen: Screen, studentId?: string) => void;
  records: Violation[];
  appeals?: Appeal[];
  onUpdate: (record: Violation) => Promise<void> | void;
}

type StatusFilter = "all" | "pending" | "cleared" | "deleted";
type CategoryFilter = "all" | "Minor" | "Major";
type RecordsTab = "active" | "deleted";

const statusStyles: Record<string, string> = {
  pending: "badge-pending",
  cleared: "badge-cleared",
  deleted: "bg-slate-100 text-slate-500 border border-slate-200",
};

const categoryStyles: Record<string, string> = {
  Minor: "badge-minor",
  Major: "badge-major",
};

const locationStyles: Record<string, string> = {
  "On Campus": "bg-emerald-50 text-emerald-700",
  "Off-campus Activity": "bg-purple-50 text-purple-700",
  "Online Class": "bg-teal-50 text-teal-700",
};

const PAGE_SIZE = 8;

export function ViolationRecords({
  navigate,
  records,
  appeals = [],
  onUpdate,
}: ViolationRecordsProps) {
  const appealByViolation = useMemo(() => {
    const map = new Map<string, Appeal>();
    for (const apl of appeals) {
      map.set(apl.violationId, apl);
    }
    return map;
  }, [appeals]);
  const openAppealByViolation = useMemo(() => {
    const map = new Map<string, Appeal>();
    for (const apl of appeals) {
      if (apl.status !== "Decided") {
        map.set(apl.violationId, apl);
      }
    }
    return map;
  }, [appeals]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const [locationFilter, setLocationFilter] = useState("all");
  const [tab, setTab] = useState<RecordsTab>("active");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    let list =
      tab === "deleted"
        ? records.filter((record) => getViolationStatus(record) === "deleted")
        : records.filter((record) => getViolationStatus(record) !== "deleted");

    if (tab === "active") {
      if (statusFilter !== "all") {
        list = list.filter(
          (record) => getViolationStatus(record) === statusFilter,
        );
      }
      if (categoryFilter !== "all") {
        list = list.filter(
          (record) => record.offenseCategory === categoryFilter,
        );
      }
      if (locationFilter !== "all") {
        list = list.filter((record) => record.location === locationFilter);
      }
    }
    if (search.trim()) {
      const query = search.toLowerCase();
      list = list.filter((record) =>
        `${record.studentName} ${record.studentNo} ${record.offense} ${record.id}`
          .toLowerCase()
          .includes(query),
      );
    }

    return [...list].sort(
      (first, second) =>
        new Date(second.date).getTime() - new Date(first.date).getTime(),
    );
  }, [records, search, statusFilter, categoryFilter, locationFilter, tab]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );

  const handleDelete = async (id: string) => {
    const record = records.find((item) => item.id === id);
    if (!record) return;
    try {
      await onUpdate({ ...record, status: "deleted" });
      toast.success("Violation record moved to Deleted.");
    } catch {
      // Error toast already handled by App
    }
  };

  const handleRecover = async (id: string) => {
    const record = records.find((item) => item.id === id);
    if (!record) return;
    const restoredStatus =
      record.sanction && record.sanctionCompletion ? "cleared" : "pending";
    try {
      await onUpdate({ ...record, status: restoredStatus });
      toast.success("Violation record recovered successfully.");
    } catch {
      // Error toast already handled by App
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Violation Records
          </h2>
        </div>
        <div className="flex w-fit gap-1 rounded-xl border border-gray-200 bg-white p-1">
          {[
            {
              key: "active" as const,
              label: "Active",
              count: records.filter(
                (record) => getViolationStatus(record) !== "deleted",
              ).length,
            },
            {
              key: "deleted" as const,
              label: "Deleted",
              count: records.filter(
                (record) => getViolationStatus(record) === "deleted",
              ).length,
            },
          ].map((item) => (
            <button
              className={`btn-press flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-smooth ${
                tab === item.key
                  ? "bg-[#0e7a3a] text-white shadow-2xs"
                  : "text-slate-600 hover:bg-gray-100"
              }`}
              key={item.key}
              onClick={() => {
                setTab(item.key);
                setPage(1);
              }}
            >
              {item.label}
              <span
                className={`rounded-full px-2 py-0.2 font-mono text-[11px] font-semibold ${
                  tab === item.key
                    ? "bg-white/20 text-white"
                    : "bg-gray-100 text-slate-600"
                }`}
              >
                {item.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Filter Bar */}
      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-2xs">
        <h3 className="text-sm font-semibold text-slate-900">
          Search &amp; Filter
        </h3>
        <p className="mt-0.5 text-xs text-slate-500">
          Find violation records by student name, 8-digit ID, location, or offense category.
        </p>
        <div className="sis-info-box mt-4 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-52 flex-1">
            <Search
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              size={15}
            />
            <input
              className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-4 text-sm outline-none focus:border-[var(--chmsu-green)] focus:ring-2 focus:ring-emerald-100"
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search by 8-digit Student ID (e.g. 20221048), student name, or offense..."
              type="search"
              value={search}
            />
          </div>
          {tab === "active" && (
            <div className="flex flex-wrap items-center gap-2">
              <Filter className="text-slate-400" size={14} />
              <select
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[var(--chmsu-green)]"
                onChange={(event) => {
                  setStatusFilter(event.target.value as StatusFilter);
                  setPage(1);
                }}
                value={statusFilter}
              >
                <option value="all">All Status</option>
                <option value="pending">Pending</option>
                <option value="cleared">Cleared</option>
              </select>
              <select
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[var(--chmsu-green)]"
                onChange={(event) => {
                  setLocationFilter(event.target.value);
                  setPage(1);
                }}
                value={locationFilter}
              >
                <option value="all">All Locations</option>
                {[
                  ...new Set(
                    records
                      .filter((r) => getViolationStatus(r) !== "deleted")
                      .map((record) => record.location),
                  ),
                ]
                  .sort()
                  .map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
              </select>
              <select
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[var(--chmsu-green)]"
                onChange={(event) => {
                  setCategoryFilter(event.target.value as CategoryFilter);
                  setPage(1);
                }}
                value={categoryFilter}
              >
                <option value="all">All Categories</option>
                <option value="Minor">Minor</option>
                <option value="Major">Major</option>
              </select>
            </div>
          )}
          <p className="ml-auto text-xs text-slate-500">
            Total Records: {filtered.length}
          </p>
        </div>
        </div>
      </section>

      <section
        className="animate-screen rounded-2xl border border-gray-200 bg-white p-6 shadow-2xs"
        key={tab}
      >
        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <h4 className="text-sm font-semibold text-slate-900">
              Violation Log
            </h4>
            <span className="text-xs text-slate-600">
              Total Cases: {filtered.length}
            </span>
          </div>

          {/* Mobile Web Card Stack (< 768px) */}
          <div className="space-y-2.5 md:hidden">
            {paginated.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">
                No records found. Try adjusting your search or filters.
              </p>
            ) : (
              paginated.map((record) => {
                const derivedStatus = getViolationStatus(record);
                const openAppeal = openAppealByViolation.get(record.id);
                const latestAppeal =
                  openAppeal ?? appealByViolation.get(record.id);
                const displayState = getViolationDisplayState(
                  record,
                  latestAppeal,
                );
                return (
                  <div
                    className={`rounded-xl border border-gray-200 bg-[#f8faf9] p-3.5 text-xs ${
                      derivedStatus === "deleted" ? "opacity-60" : ""
                    }`}
                    key={record.id}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-slate-900">
                          {record.studentName}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] font-bold text-slate-600">
                          ID: {record.studentNo}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${displayState.pillClass}`}
                          title={
                            openAppeal
                              ? `${openAppeal.id} — ${openAppeal.status}`
                              : undefined
                          }
                        >
                          {displayState.label}
                        </span>
                        {latestAppeal?.status === "Decided" &&
                          derivedStatus === "pending" &&
                          latestAppeal.decision && (
                            <span className="text-[10px] font-medium text-slate-500">
                              Appeal: {latestAppeal.decision}
                            </span>
                          )}
                      </div>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${categoryStyles[record.offenseCategory]}`}
                      >
                        {record.offenseCategory}
                      </span>
                      <span className="font-medium text-slate-800">
                        {record.offense}
                      </span>
                    </div>

                    <p className="mt-1 text-[11px] text-slate-500">
                      {record.location} · {record.date} ({record.time})
                    </p>

                    <div className="mt-3 flex items-center justify-between border-t border-gray-200/80 pt-2.5">
                      <span className="truncate text-[11px] text-slate-500">
                        {record.sanction ?? "No sanction yet"}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {derivedStatus !== "deleted" && (
                          <button
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#0e7a3a] px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#095929] active:scale-[0.98]"
                            onClick={() =>
                              navigate("violator-profile", record.studentId)
                            }
                            type="button"
                          >
                            <Eye size={13} /> View Case
                          </button>
                        )}
                        {derivedStatus !== "deleted" ? (
                          <button
                            aria-label="Delete record"
                            className="rounded-lg p-1 text-red-500 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-35"
                            disabled={Boolean(openAppeal)}
                            onClick={() => handleDelete(record.id)}
                            title={
                              openAppeal
                                ? `Locked while appeal ${openAppeal.id} (${openAppeal.status}) is open`
                                : "Delete"
                            }
                            type="button"
                          >
                            <Trash2 size={14} />
                          </button>
                        ) : (
                          <button
                            aria-label="Recover record"
                            className="rounded-lg p-1 text-emerald-600 hover:bg-emerald-50"
                            onClick={() => handleRecover(record.id)}
                            type="button"
                          >
                            <RotateCcw size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop & Tablet Table (>= 768px) */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[820px] text-xs">
              <thead>
                <tr className="border-b border-gray-100 text-left font-semibold text-slate-800">
                  <th className="px-4 py-3">Student & 8-Digit ID</th>
                  <th className="px-3 py-3">Descriptive Infraction</th>
                  <th className="hidden px-3 py-3 md:table-cell">
                    Date & Time
                  </th>
                  <th className="hidden px-3 py-3 lg:table-cell">
                    Talisay Facility
                  </th>
                  <th className="px-3 py-3 text-center">Status</th>
                  <th className="hidden px-3 py-3 lg:table-cell">
                    Logged By
                  </th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
            <tbody className="divide-y divide-slate-100">
              {paginated.length === 0 ? (
                <tr>
                  <td
                    className="py-16 text-center text-slate-400"
                    colSpan={7}
                  >
                    <Search className="mx-auto mb-3 opacity-30" size={32} />
                    <p className="text-sm font-semibold">No records found</p>
                    <p className="mt-1 text-xs">
                      Try adjusting your search or filters.
                    </p>
                  </td>
                </tr>
              ) : (
                paginated.map((record) => {
                  const derivedStatus = getViolationStatus(record);
                  const openAppeal = openAppealByViolation.get(record.id);
                  const latestAppeal =
                    openAppeal ?? appealByViolation.get(record.id);
                  const displayState = getViolationDisplayState(
                    record,
                    latestAppeal,
                  );
                  return (
                    <tr
                      className={`transition-smooth hover:bg-slate-50/70 ${
                        derivedStatus === "deleted" ? "opacity-60" : ""
                      }`}
                      key={record.id}
                    >
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-slate-800">
                          {record.studentName}
                        </p>
                        <p className="mt-0.5 inline-block rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-600">
                          ID: {record.studentNo}
                        </p>
                      </td>
                      <td className="max-w-52 px-3 py-3.5">
                        <div className="flex flex-col items-start gap-1.5">
                          <span
                            className={`rounded px-1.5 py-0.5 text-xs font-semibold ${categoryStyles[record.offenseCategory]}`}
                          >
                            {record.offenseCategory}
                          </span>
                          <span className="text-xs leading-tight text-slate-700">
                            {record.offense}
                          </span>
                        </div>
                      </td>
                      <td className="hidden whitespace-nowrap px-3 py-3.5 text-xs text-slate-500 md:table-cell">
                        {new Date(record.date).toLocaleDateString("en-PH", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                        <p className="mt-0.5 text-[10px] text-slate-400">
                          {record.time}
                        </p>
                      </td>
                      <td className="hidden px-3 py-3.5 lg:table-cell">
                        <span
                          className={`rounded-lg px-2 py-0.5 text-xs font-medium ${
                            locationStyles[record.location] ??
                            "bg-slate-50 text-slate-600"
                          }`}
                        >
                          {record.location}
                        </span>
                      </td>
                      <td className="px-3 py-3.5 text-center">
                        <div className="flex flex-col items-center gap-1">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${displayState.pillClass}`}
                            title={
                              openAppeal
                                ? `${openAppeal.id} — ${openAppeal.status}`
                                : undefined
                            }
                          >
                            {displayState.label}
                          </span>
                          {latestAppeal?.status === "Decided" &&
                            derivedStatus === "pending" &&
                            latestAppeal.decision && (
                              <span className="text-[10px] font-medium text-slate-500">
                                Appeal: {latestAppeal.decision}
                              </span>
                            )}
                        </div>
                        {record.sanction && (
                          <p className="mx-auto mt-1 max-w-32 truncate text-xs text-slate-400">
                            {record.sanction}
                          </p>
                        )}
                      </td>
                      <td className="hidden px-3 py-3.5 text-xs text-slate-500 lg:table-cell">
                        {record.recordedBy}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-2">
                          {derivedStatus !== "deleted" && (
                            <button
                              aria-label={`View ${record.studentName}'s profile`}
                              className="rounded-lg p-1.5 text-[var(--chmsu-green)] hover:bg-emerald-50"
                              onClick={() =>
                                navigate("violator-profile", record.studentId)
                              }
                              title="View Profile"
                            >
                              <Eye size={15} />
                            </button>
                          )}
                          {derivedStatus !== "deleted" ? (
                            <button
                              aria-label="Delete record"
                              className="rounded-lg p-1.5 text-red-500 hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-35"
                              disabled={Boolean(openAppeal)}
                              onClick={() => handleDelete(record.id)}
                              title={
                                openAppeal
                                  ? `Locked while appeal ${openAppeal.id} (${openAppeal.status}) is open`
                                  : "Delete"
                              }
                            >
                              <Trash2 size={15} />
                            </button>
                          ) : (
                            <button
                              aria-label="Recover record"
                              className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50 hover:text-emerald-800"
                              onClick={() => handleRecover(record.id)}
                              title="Recover"
                            >
                              <RotateCcw size={15} />
                            </button>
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

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3">
            <p className="text-xs text-slate-400">
              Showing {(safePage - 1) * PAGE_SIZE + 1}–
              {Math.min(safePage * PAGE_SIZE, filtered.length)} of{" "}
              {filtered.length}
            </p>
            <div className="flex items-center gap-1">
              <PageButton
                disabled={safePage === 1}
                label="Previous page"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                <ChevronLeft size={15} />
              </PageButton>
              {Array.from({ length: totalPages }, (_, index) => index + 1).map(
                (pageNumber) => (
                  <button
                    className={`grid h-8 w-8 place-items-center rounded-lg text-sm font-semibold ${
                      safePage === pageNumber
                        ? "bg-[var(--chmsu-green)] text-white"
                        : "border border-slate-200 text-slate-500 hover:bg-slate-50"
                    }`}
                    key={pageNumber}
                    onClick={() => setPage(pageNumber)}
                  >
                    {pageNumber}
                  </button>
                ),
              )}
              <PageButton
                disabled={safePage === totalPages}
                label="Next page"
                onClick={() =>
                  setPage((current) => Math.min(totalPages, current + 1))
                }
              >
                <ChevronRight size={15} />
              </PageButton>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function PageButton({
  disabled,
  label,
  onClick,
  children,
}: {
  disabled: boolean;
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      aria-label={label}
      className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
