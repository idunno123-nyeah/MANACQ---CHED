import { useState } from "react";
import {
  Check,
  Pencil,
  Plus,
  Settings,
  ToggleLeft,
  ToggleRight,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { SystemRole, SystemUser } from "./mock-data";

const allPermissions = [
  "Dashboard",
  "Violation Entry",
  "Violation Records",
  "Students Directory",
  "Incident Reports",
  "Reports",
  "Appeals",
  "Offenses",
  "Sanctions",
  "Disciplinary Policies",
  "Users Management",
  "System Roles",
  "My Violations",
];

function RoleModal({
  role,
  onClose,
  onSave,
}: {
  role: Partial<SystemRole> | null;
  onClose: () => void;
  onSave: (data: Partial<SystemRole>) => void;
}) {
  const [name, setName] = useState(role?.name ?? "");
  const [description, setDescription] = useState(role?.description ?? "");
  const [permissions, setPermissions] = useState<string[]>(
    role?.permissions ?? [],
  );

  const togglePermission = (permission: string) => {
    setPermissions((current) =>
      current.includes(permission)
        ? current.filter((item) => item !== permission)
        : [...current, permission],
    );
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    onSave({
      name: name.trim(),
      description: description.trim(),
      permissions,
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
        className="animate-modal relative z-10 w-full max-w-lg rounded-2xl bg-white shadow-2xl"
        role="dialog"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h3 className="font-bold text-slate-800">
            {role?.id ? "Edit Role" : "Create New Role"}
          </h3>
          <button
            aria-label="Close"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>
        <form className="space-y-5 px-6 py-5" onSubmit={handleSubmit}>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-600">
              Role Name <span className="text-red-500">*</span>
            </span>
            <input
              className="field"
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. OSAS Discipline Officer"
              required
              value={name}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-600">
              Description
            </span>
            <textarea
              className="field min-h-20 resize-none"
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Describe the role's responsibilities..."
              value={description}
            />
          </label>
          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-600">
                Module Permissions
              </p>
              <button
                className="text-xs font-semibold text-[var(--chmsu-green)] hover:underline"
                onClick={() =>
                  setPermissions(
                    permissions.length === allPermissions.length
                      ? []
                      : [...allPermissions],
                  )
                }
                type="button"
              >
                {permissions.length === allPermissions.length
                  ? "Deselect All"
                  : "Select All"}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {allPermissions.map((permission) => {
                const checked = permissions.includes(permission);
                return (
                  <button
                    className={`flex items-center gap-2 rounded-xl border p-2.5 text-left text-xs transition-smooth ${
                      checked
                        ? "border-emerald-300 bg-emerald-50 text-[var(--chmsu-green-dark)]"
                        : "border-slate-200 text-slate-500 hover:border-slate-300"
                    }`}
                    key={permission}
                    onClick={() => togglePermission(permission)}
                    type="button"
                  >
                    <span
                      className={`grid h-4 w-4 shrink-0 place-items-center rounded border ${
                        checked
                          ? "border-[var(--chmsu-green)] bg-[var(--chmsu-green)]"
                          : "border-slate-300"
                      }`}
                    >
                      {checked && <Check className="text-white" size={10} />}
                    </span>
                    <span className="font-medium">{permission}</span>
                  </button>
                );
              })}
            </div>
          </div>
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
              {role?.id ? "Save Changes" : "Create Role"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

interface SystemRolesProps {
  roles?: SystemRole[];
  users?: SystemUser[];
  onSaveRole?: (role: SystemRole) => Promise<void> | void;
  onDeleteRole?: (id: string) => Promise<void> | void;
}

export function SystemRoles({
  roles: propRoles,
  users,
  onSaveRole,
  onDeleteRole,
}: SystemRolesProps) {
  const [localRoles, setLocalRoles] = useState<SystemRole[]>([]);
  const rawRoles = propRoles ?? localRoles;
  const roles = rawRoles.map((role) =>
    users
      ? {
          ...role,
          userCount: users.filter(
            (u) => u.role.toLowerCase() === role.name.toLowerCase(),
          ).length,
        }
      : role,
  );
  const [editingRole, setEditingRole] = useState<Partial<SystemRole> | null>(
    null,
  );
  const [showModal, setShowModal] = useState(false);

  const handleSave = async (data: Partial<SystemRole>) => {
    const cleanName = (data.name ?? "").trim();
    const duplicate = roles.some(
      (item) =>
        item.name.toLowerCase() === cleanName.toLowerCase() &&
        item.id !== editingRole?.id,
    );
    if (duplicate) {
      toast.error("A system role with that name already exists.");
      return;
    }

    try {
      if (editingRole?.id) {
        const existing = roles.find((item) => item.id === editingRole.id)!;
        const updated: SystemRole = { ...existing, ...data, name: cleanName };
        if (onSaveRole) {
          await onSaveRole(updated);
        } else {
          setLocalRoles((current) =>
            current.map((role) =>
              role.id === editingRole.id ? updated : role,
            ),
          );
        }
        toast.success("Role updated.");
      } else {
        const newRole: SystemRole = {
          id: `R${Date.now()}`,
          name: cleanName,
          description: data.description ?? "",
          permissions: data.permissions ?? [],
          userCount: 0,
          isActive: true,
        };
        if (onSaveRole) {
          await onSaveRole(newRole);
        } else {
          setLocalRoles((current) => [...current, newRole]);
        }
        toast.success("Role created.");
      }
      setShowModal(false);
      setEditingRole(null);
    } catch {
      // Error toast already handled by App
    }
  };

  const handleToggle = async (id: string) => {
    const selectedRole = roles.find((role) => role.id === id);
    if (!selectedRole) return;
    const updated: SystemRole = {
      ...selectedRole,
      isActive: !selectedRole.isActive,
    };
    try {
      if (onSaveRole) {
        await onSaveRole(updated);
      } else {
        setLocalRoles((current) =>
          current.map((role) => (role.id === id ? updated : role)),
        );
      }
      toast.success(
        `Role "${selectedRole.name}" ${
          selectedRole.isActive ? "deactivated" : "activated"
        }.`,
      );
    } catch {
      // Error toast already handled by App
    }
  };

  const handleDelete = async (id: string) => {
    const selectedRole = roles.find((role) => role.id === id);
    if (selectedRole && selectedRole.userCount > 0) {
      toast.error("Cannot delete a role that has assigned users.");
      return;
    }
    try {
      if (onDeleteRole) {
        await onDeleteRole(id);
      } else {
        setLocalRoles((current) => current.filter((role) => role.id !== id));
      }
      toast.success(`Role "${selectedRole?.name}" deleted.`);
    } catch {
      // Error toast already handled by App
    }
  };

  const openNew = () => {
    setEditingRole({});
    setShowModal(true);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="mb-1 flex items-center gap-2">
            <Settings className="text-slate-400" size={18} />
            <h2 className="font-black text-slate-800">System Roles</h2>
          </div>
          <p className="text-sm text-slate-400">
            Define roles and their module-level permissions within CHMSU SVMS.
          </p>
        </div>
        <button
          className="flex shrink-0 items-center gap-2 rounded-xl bg-[var(--chmsu-green)] px-4 py-2.5 text-sm font-bold text-white shadow-md transition-smooth hover:bg-[var(--chmsu-green-light)]"
          onClick={openNew}
        >
          <Plus size={16} /> Create Role
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {roles.map((role) => (
          <article
            className={`overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-smooth ${
              role.isActive ? "" : "opacity-60"
            }`}
            key={role.id}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
              <div className="flex items-center gap-3">
                <div
                  className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${
                    role.isActive
                      ? "bg-[var(--chmsu-green)] text-[var(--chmsu-gold)]"
                      : "bg-slate-200 text-slate-400"
                  }`}
                >
                  <Settings size={18} />
                </div>
                <div>
                  <h3 className="font-bold text-slate-800">{role.name}</h3>
                  <p className="text-xs text-slate-400">{role.description}</p>
                </div>
              </div>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                  role.isActive
                    ? "badge-cleared"
                    : "bg-slate-100 text-slate-400"
                }`}
              >
                {role.isActive ? "Active" : "Inactive"}
              </span>
            </div>

            <div className="px-5 py-4">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Module Permissions
                </span>
                <span className="text-xs text-slate-400">
                  {role.permissions.length}/{allPermissions.length}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {allPermissions.map((permission) => {
                  const assigned = role.permissions.includes(permission);
                  return (
                    <span
                      className={`flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-medium ${
                        assigned
                          ? "bg-emerald-50 text-[var(--chmsu-green-dark)]"
                          : "bg-slate-100 text-slate-300"
                      }`}
                      key={permission}
                    >
                      {assigned && <Check size={10} />}
                      {permission}
                    </span>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col justify-between gap-3 border-t border-slate-100 bg-slate-50/50 px-5 py-3 sm:flex-row sm:items-center">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Users size={13} />
                <span>
                  <strong className="text-slate-700">{role.userCount}</strong>{" "}
                  user{role.userCount !== 1 ? "s" : ""} assigned
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  className="flex items-center gap-1 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-600 hover:bg-blue-100"
                  onClick={() => {
                    setEditingRole(role);
                    setShowModal(true);
                  }}
                >
                  <Pencil size={12} /> Edit
                </button>
                <button
                  className={`flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    role.isActive
                      ? "bg-amber-50 text-amber-600 hover:bg-amber-100"
                      : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                  }`}
                  onClick={() => handleToggle(role.id)}
                >
                  {role.isActive ? (
                    <>
                      <ToggleRight size={12} /> Deactivate
                    </>
                  ) : (
                    <>
                      <ToggleLeft size={12} /> Activate
                    </>
                  )}
                </button>
                <button
                  aria-label={`Delete ${role.name}`}
                  className="rounded-lg p-1.5 text-red-400 hover:bg-red-50 hover:text-red-600"
                  onClick={() => handleDelete(role.id)}
                  title="Delete"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          </article>
        ))}

        <button
          className="flex min-h-48 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 p-6 text-slate-400 transition-smooth hover:border-emerald-300 hover:bg-emerald-50/40 hover:text-[var(--chmsu-green)]"
          onClick={openNew}
        >
          <Plus size={28} />
          <span className="text-sm font-semibold">Create New Role</span>
        </button>
      </div>

      {showModal && (
        <RoleModal
          onClose={() => {
            setShowModal(false);
            setEditingRole(null);
          }}
          onSave={handleSave}
          role={editingRole}
        />
      )}
    </div>
  );
}
