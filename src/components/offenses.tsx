import { useState } from "react";
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  Search,
  ToggleLeft,
  ToggleRight,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  getResponsibleAuthority,
  type Offense,
  type OffenseCategory,
  type OffenseNature,
} from "./mock-data";

const categoryStyles: Record<
  OffenseCategory,
  { badge: string; border: string }
> = {
  Minor: { badge: "badge-minor", border: "border-yellow-200" },
  Major: { badge: "badge-major", border: "border-orange-200" },
};

const PAGE_SIZE = 12;

function OffenseModal({
  offense,
  onClose,
  onSave,
}: {
  offense: Partial<Offense> | null;
  onClose: () => void;
  onSave: (data: Partial<Offense>) => void;
}) {
  const [name, setName] = useState(offense?.name ?? "");
  const [category, setCategory] = useState<OffenseCategory>(
    offense?.category ?? "Minor",
  );
  const [nature, setNature] = useState<OffenseNature>(
    offense?.nature ?? "Administrative",
  );
  const [description, setDescription] = useState(offense?.description ?? "");

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    onSave({
      name: name.trim(),
      category,
      nature,
      description: description.trim(),
    });
  };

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
          <h3 className="font-bold text-slate-800">
            {offense?.id ? "Edit Offense" : "Add New Offense"}
          </h3>
          <button
            aria-label="Close"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>
        <form className="space-y-4 px-6 py-5" onSubmit={handleSubmit}>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-600">
              Offense Name <span className="text-red-500">*</span>
            </span>
            <input
              className="field"
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Dress Code Violation"
              required
              value={name}
            />
          </label>
          <div>
            <p className="mb-1.5 text-xs font-semibold text-slate-600">
              Offense Level (Handbook) <span className="text-red-500">*</span>
            </p>
            <div className="flex gap-2">
              {(["Minor", "Major"] as OffenseCategory[]).map((option) => {
                const selected = category === option;
                return (
                  <button
                    className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl border py-2 text-sm font-semibold transition-smooth ${
                      selected
                        ? `${categoryStyles[option].badge} ${categoryStyles[option].border}`
                        : "border-slate-200 text-slate-500 hover:border-slate-300"
                    }`}
                    key={option}
                    onClick={() => setCategory(option)}
                    type="button"
                  >
                    {selected && <Check size={13} />}
                    {option}
                  </button>
                );
              })}
            </div>
          </div>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-600">
              Nature of Offense (Locus of Responsibility)
            </span>
            <select
              className="field"
              onChange={(e) => setNature(e.target.value as OffenseNature)}
              value={nature}
            >
              <option value="Personal">Personal (DO/OSAS → SGDT)</option>
              <option value="Academic">
                Academic (Teacher/Chair → Dean/VPAA)
              </option>
              <option value="Administrative">
                Administrative (DO → SGDT/Exec. Director/VP)
              </option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-600">
              Description
            </span>
            <textarea
              className="field min-h-24 resize-none"
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Describe this offense..."
              value={description}
            />
          </label>
          <div className="flex gap-3 pt-1">
            <button
              className="flex-1 rounded-xl bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-200"
              onClick={onClose}
              type="button"
            >
              Cancel
            </button>
            <button
              className="flex-1 rounded-xl bg-[var(--chmsu-green)] px-4 py-2.5 text-sm font-bold text-white transition-smooth hover:bg-[var(--chmsu-green-light)]"
              type="submit"
            >
              {offense?.id ? "Save Changes" : "Add Offense"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

interface OffensesProps {
  offenses?: Offense[];
  onSaveOffense?: (offense: Offense) => Promise<void> | void;
  onDeleteOffense?: (id: string) => Promise<void> | void;
}

export function Offenses({
  offenses: propOffenses,
  onSaveOffense,
  onDeleteOffense,
}: OffensesProps) {
  const [localOffenses, setLocalOffenses] = useState<Offense[]>([]);
  const offenses = propOffenses ?? localOffenses;
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"all" | OffenseCategory>(
    "all",
  );
  const [editingOffense, setEditingOffense] = useState<Partial<Offense> | null>(
    null,
  );
  const [showModal, setShowModal] = useState(false);
  const [page, setPage] = useState(1);

  const filtered = offenses.filter((offense) => {
    const matchesSearch =
      `${offense.handbookNo ?? ""} ${offense.name} ${offense.nature ?? ""} ${offense.description}`
        .toLowerCase()
        .includes(search.toLowerCase());
    const matchesCategory =
      categoryFilter === "all" || offense.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );

  const handleSave = async (data: Partial<Offense>) => {
    try {
      if (editingOffense?.id) {
        const existing = offenses.find((item) => item.id === editingOffense.id)!;
        const updated: Offense = { ...existing, ...data };
        if (onSaveOffense) {
          await onSaveOffense(updated);
        } else {
          setLocalOffenses((current) =>
            current.map((offense) =>
              offense.id === editingOffense.id ? updated : offense,
            ),
          );
        }
        toast.success("Offense updated successfully.");
      } else {
        const newOffense: Offense = {
          id: `O${Date.now()}`,
          name: data.name ?? "",
          category: data.category ?? "Minor",
          nature: data.nature ?? "Administrative",
          description: data.description ?? "",
          isDefault: false,
          isActive: true,
        };
        if (onSaveOffense) {
          await onSaveOffense(newOffense);
        } else {
          setLocalOffenses((current) => [...current, newOffense]);
        }
        toast.success("New offense added.");
      }
      setShowModal(false);
      setEditingOffense(null);
    } catch {
      // Error toast already handled by App
    }
  };

  const handleToggle = async (id: string) => {
    const selected = offenses.find((offense) => offense.id === id);
    if (!selected) return;
    const updated: Offense = { ...selected, isActive: !selected.isActive };
    try {
      if (onSaveOffense) {
        await onSaveOffense(updated);
      } else {
        setLocalOffenses((current) =>
          current.map((offense) => (offense.id === id ? updated : offense)),
        );
      }
      toast.success(
        `"${selected.name}" ${selected.isActive ? "deactivated" : "activated"}.`,
      );
    } catch {
      // Error toast already handled by App
    }
  };

  const handleDelete = async (id: string) => {
    const selected = offenses.find((offense) => offense.id === id);
    if (selected?.isDefault) {
      toast.error("Default offenses cannot be deleted.");
      return;
    }
    try {
      if (onDeleteOffense) {
        await onDeleteOffense(id);
      } else {
        setLocalOffenses((current) =>
          current.filter((offense) => offense.id !== id),
        );
      }
      toast.success("Offense deleted.");
    } catch {
      // Error toast already handled by App
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="mb-1 flex items-center gap-2">
            <BookOpen className="text-slate-400" size={18} />
            <h2 className="font-black text-slate-800">Offense Management</h2>
          </div>
          <p className="text-sm text-slate-400">
            Manage the list of CHMSU offenses used in violation records.
          </p>
        </div>
        <button
          className="flex shrink-0 items-center gap-2 rounded-xl bg-[var(--chmsu-green)] px-4 py-2.5 text-sm font-bold text-white shadow-md transition-smooth hover:bg-[var(--chmsu-green-light)]"
          onClick={() => {
            setEditingOffense({});
            setShowModal(true);
          }}
        >
          <Plus size={16} /> Add Offense
        </button>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[
          [
            "Total",
            offenses.length,
            "border-blue-200 bg-blue-50 text-blue-700",
          ],
          [
            "Active",
            offenses.filter((offense) => offense.isActive).length,
            "border-emerald-200 bg-emerald-50 text-emerald-700",
          ],
          [
            "Custom",
            offenses.filter((offense) => !offense.isDefault).length,
            "border-purple-200 bg-purple-50 text-purple-700",
          ],
        ].map(([label, value, color]) => (
          <div
            className={`rounded-xl border p-3 text-center ${color}`}
            key={String(label)}
          >
            <p className="text-2xl font-black">{value}</p>
            <p className="text-xs font-semibold">{label}</p>
          </div>
        ))}
      </div>

      <section className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="relative min-w-48 flex-1">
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
            placeholder="Search 49 official CHMSU offenses by #, keyword, or nature..."
            type="search"
            value={search}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {(["all", "Minor", "Major"] as const).map((category) => (
            <button
              className={`btn-press rounded-xl px-3 py-1.5 text-xs font-semibold transition-smooth ${
                categoryFilter === category
                  ? "bg-[var(--chmsu-green)] text-white shadow-sm"
                  : "bg-slate-100 text-slate-500 hover:bg-slate-200"
              }`}
              key={category}
              onClick={() => {
                setCategoryFilter(category);
                setPage(1);
              }}
            >
              {category === "all" ? "All" : category}
            </button>
          ))}
        </div>
      </section>

      <section
        className="animate-screen overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
        key={categoryFilter}
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3.5 text-left">Handbook Offense</th>
                <th className="px-3 py-3.5 text-left">Level</th>
                <th className="hidden px-3 py-3.5 text-left md:table-cell">
                  Nature &amp; Responsible Authority
                </th>
                <th className="px-3 py-3.5 text-left">Type</th>
                <th className="px-3 py-3.5 text-left">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginated.length === 0 ? (
                <tr>
                  <td
                    className="py-12 text-center text-slate-400"
                    colSpan={6}
                  >
                    <BookOpen className="mx-auto mb-2 opacity-30" size={28} />
                    <p className="text-sm">No offenses found.</p>
                  </td>
                </tr>
              ) : (
                paginated.map((offense) => (
                  <tr
                    className={`hover:bg-slate-50/70 ${
                      offense.isActive ? "" : "opacity-50"
                    }`}
                    key={offense.id}
                  >
                    <td className="max-w-sm px-5 py-3.5 font-semibold text-slate-800">
                      {offense.handbookNo && (
                        <span className="mr-1.5 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-600">
                          #{offense.handbookNo}
                        </span>
                      )}
                      {offense.name}
                    </td>
                    <td className="px-3 py-3.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-bold ${categoryStyles[offense.category].badge}`}
                      >
                        {offense.category}
                      </span>
                    </td>
                    <td className="hidden max-w-64 px-3 py-3.5 text-xs text-slate-500 md:table-cell">
                      <span className="font-semibold text-slate-700">
                        {offense.nature ?? "Administrative"}
                      </span>
                      <span className="block text-[11px] text-slate-500">
                        {getResponsibleAuthority(
                          offense.nature ?? "Administrative",
                          offense.category,
                        )}
                      </span>
                    </td>
                    <td className="px-3 py-3.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                          offense.isDefault
                            ? "bg-blue-50 text-blue-600"
                            : "bg-purple-50 text-purple-600"
                        }`}
                      >
                        {offense.isDefault ? "Default" : "Custom"}
                      </span>
                    </td>
                    <td className="px-3 py-3.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                          offense.isActive
                            ? "badge-cleared"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {offense.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          aria-label={`Edit ${offense.name}`}
                          className="rounded-lg p-1.5 text-blue-500 hover:bg-blue-50 hover:text-blue-700"
                          onClick={() => {
                            setEditingOffense(offense);
                            setShowModal(true);
                          }}
                          title="Edit"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          aria-label={
                            offense.isActive
                              ? `Deactivate ${offense.name}`
                              : `Activate ${offense.name}`
                          }
                          className={`rounded-lg p-1.5 ${
                            offense.isActive
                              ? "text-amber-500 hover:bg-amber-50 hover:text-amber-700"
                              : "text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700"
                          }`}
                          onClick={() => handleToggle(offense.id)}
                          title={offense.isActive ? "Deactivate" : "Activate"}
                        >
                          {offense.isActive ? (
                            <ToggleRight size={14} />
                          ) : (
                            <ToggleLeft size={14} />
                          )}
                        </button>
                        {!offense.isDefault && (
                          <button
                            aria-label={`Delete ${offense.name}`}
                            className="rounded-lg p-1.5 text-red-400 hover:bg-red-50 hover:text-red-600"
                            onClick={() => handleDelete(offense.id)}
                            title="Delete"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {filtered.length > PAGE_SIZE && (
          <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-xs text-slate-600">
            <span>
              Showing {(safePage - 1) * PAGE_SIZE + 1}–
              {Math.min(safePage * PAGE_SIZE, filtered.length)} of{" "}
              {filtered.length} offenses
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

      {showModal && (
        <OffenseModal
          offense={editingOffense}
          onClose={() => {
            setShowModal(false);
            setEditingOffense(null);
          }}
          onSave={handleSave}
        />
      )}
    </div>
  );
}
