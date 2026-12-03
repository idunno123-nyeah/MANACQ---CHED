import { useState } from "react";
import {
  Pencil,
  Plus,
  ShieldAlert,
  ToggleLeft,
  ToggleRight,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { Sanction } from "./mock-data";

function SanctionModal({
  sanction,
  onClose,
  onSave,
}: {
  sanction: Partial<Sanction> | null;
  onClose: () => void;
  onSave: (data: Partial<Sanction>) => void;
}) {
  const [name, setName] = useState(sanction?.name ?? "");
  const [description, setDescription] = useState(sanction?.description ?? "");
  const [duration, setDuration] = useState(sanction?.duration ?? "");

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    onSave({
      name: name.trim(),
      description: description.trim(),
      duration: duration.trim() || undefined,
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
            {sanction?.id ? "Edit Sanction" : "Add New Sanction"}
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
              Sanction Name <span className="text-red-500">*</span>
            </span>
            <input
              className="field"
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Written Warning"
              required
              value={name}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-600">
              Description
            </span>
            <textarea
              className="field min-h-24 resize-none"
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Describe this sanction..."
              value={description}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-600">
              Duration{" "}
              <span className="font-normal text-slate-400">(optional)</span>
            </span>
            <input
              className="field"
              onChange={(event) => setDuration(event.target.value)}
              placeholder="e.g. 3 days, 10 hours"
              value={duration}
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
              {sanction?.id ? "Save Changes" : "Add Sanction"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

interface SanctionsProps {
  sanctions?: Sanction[];
  onSaveSanction?: (sanction: Sanction) => Promise<void> | void;
  onDeleteSanction?: (id: string) => Promise<void> | void;
}

export function Sanctions({
  sanctions: propSanctions,
  onSaveSanction,
  onDeleteSanction,
}: SanctionsProps) {
  const [localSanctions, setLocalSanctions] = useState<Sanction[]>([]);
  const sanctions = propSanctions ?? localSanctions;
  const [editingSanction, setEditingSanction] =
    useState<Partial<Sanction> | null>(null);
  const [showModal, setShowModal] = useState(false);

  const handleSave = async (data: Partial<Sanction>) => {
    try {
      if (editingSanction?.id) {
        const existing = sanctions.find(
          (item) => item.id === editingSanction.id,
        )!;
        const updated: Sanction = { ...existing, ...data };
        if (onSaveSanction) {
          await onSaveSanction(updated);
        } else {
          setLocalSanctions((current) =>
            current.map((sanction) =>
              sanction.id === editingSanction.id ? updated : sanction,
            ),
          );
        }
        toast.success("Sanction updated.");
      } else {
        const newSanction: Sanction = {
          id: `S${Date.now()}`,
          name: data.name ?? "",
          description: data.description ?? "",
          duration: data.duration,
          isActive: true,
        };
        if (onSaveSanction) {
          await onSaveSanction(newSanction);
        } else {
          setLocalSanctions((current) => [...current, newSanction]);
        }
        toast.success("Sanction added.");
      }
      setShowModal(false);
      setEditingSanction(null);
    } catch {
      // Error toast already handled by App
    }
  };

  const handleToggle = async (id: string) => {
    const selected = sanctions.find((sanction) => sanction.id === id);
    if (!selected) return;
    const updated: Sanction = { ...selected, isActive: !selected.isActive };
    try {
      if (onSaveSanction) {
        await onSaveSanction(updated);
      } else {
        setLocalSanctions((current) =>
          current.map((sanction) => (sanction.id === id ? updated : sanction)),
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
    const selected = sanctions.find((sanction) => sanction.id === id);
    try {
      if (onDeleteSanction) {
        await onDeleteSanction(id);
      } else {
        setLocalSanctions((current) =>
          current.filter((sanction) => sanction.id !== id),
        );
      }
      toast.success(`"${selected?.name}" deleted.`);
    } catch {
      // Error toast already handled by App
    }
  };

  const active = sanctions.filter((sanction) => sanction.isActive);
  const inactive = sanctions.filter((sanction) => !sanction.isActive);

  const openNew = () => {
    setEditingSanction({});
    setShowModal(true);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="mb-1 flex items-center gap-2">
            <ShieldAlert className="text-slate-400" size={18} />
            <h2 className="font-black text-slate-800">Sanction Management</h2>
          </div>
          <p className="text-sm text-slate-400">
            Define and manage OSAS sanctions that can be applied to CHMSU
            student violations.
          </p>
        </div>
        <button
          className="flex shrink-0 items-center gap-2 rounded-xl bg-[var(--chmsu-green)] px-4 py-2.5 text-sm font-bold text-white shadow-md transition-smooth hover:bg-[var(--chmsu-green-light)]"
          onClick={openNew}
        >
          <Plus size={16} /> Add Sanction
        </button>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[
          [
            "Total",
            sanctions.length,
            "border-blue-200 bg-blue-50 text-blue-700",
          ],
          [
            "Active",
            active.length,
            "border-emerald-200 bg-emerald-50 text-emerald-700",
          ],
          [
            "Inactive",
            inactive.length,
            "border-slate-200 bg-slate-50 text-slate-500",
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

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {sanctions.map((sanction) => (
          <article
            className={`flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-smooth ${
              sanction.isActive ? "" : "opacity-55"
            }`}
            key={sanction.id}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <div
                  className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${
                    sanction.isActive
                      ? "bg-emerald-50 text-[var(--chmsu-green)]"
                      : "bg-slate-100 text-slate-400"
                  }`}
                >
                  <ShieldAlert size={15} />
                </div>
                <div>
                  <h3 className="text-sm font-bold leading-tight text-slate-800">
                    {sanction.name}
                  </h3>
                  {sanction.duration && (
                    <p className="text-xs font-semibold text-[var(--chmsu-green)]">
                      {sanction.duration}
                    </p>
                  )}
                </div>
              </div>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${
                  sanction.isActive
                    ? "badge-cleared"
                    : "bg-slate-100 text-slate-400"
                }`}
              >
                {sanction.isActive ? "Active" : "Inactive"}
              </span>
            </div>
            <p className="flex-1 text-xs leading-relaxed text-slate-500">
              {sanction.description}
            </p>
            <div className="flex items-center gap-2 border-t border-slate-100 pt-3">
              <button
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-50 py-1.5 text-xs font-semibold text-blue-600 hover:bg-blue-100"
                onClick={() => {
                  setEditingSanction(sanction);
                  setShowModal(true);
                }}
              >
                <Pencil size={12} /> Edit
              </button>
              <button
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold ${
                  sanction.isActive
                    ? "bg-amber-50 text-amber-600 hover:bg-amber-100"
                    : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                }`}
                onClick={() => handleToggle(sanction.id)}
              >
                {sanction.isActive ? (
                  <>
                    <ToggleRight size={12} /> Deactivate
                  </>
                ) : (
                  <>
                    <ToggleLeft size={12} /> Activate
                  </>
                )}
              </button>
              {!["1", "2", "3", "4", "5", "6"].includes(sanction.id) && (
                <button
                  aria-label={`Delete ${sanction.name}`}
                  className="rounded-lg p-1.5 text-red-400 hover:bg-red-50 hover:text-red-600"
                  onClick={() => handleDelete(sanction.id)}
                  title="Delete"
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          </article>
        ))}

        <button
          className="flex min-h-40 flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 p-4 text-slate-400 transition-smooth hover:border-emerald-300 hover:bg-emerald-50/40 hover:text-[var(--chmsu-green)]"
          onClick={openNew}
        >
          <Plus size={24} />
          <span className="text-sm font-semibold">Add New Sanction</span>
        </button>
      </div>

      {showModal && (
        <SanctionModal
          onClose={() => {
            setShowModal(false);
            setEditingSanction(null);
          }}
          onSave={handleSave}
          sanction={editingSanction}
        />
      )}
    </div>
  );
}
