import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  Search,
  ToggleLeft,
  ToggleRight,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  type ActivityLog,
  type SystemRole,
  type SystemUser,
} from "./mock-data";

const defaultRoleOptions = [
  "System Administrator",
  "OSAS Discipline Officer",
];

const statusStyles = {
  active: "badge-cleared",
  inactive: "bg-slate-100 text-slate-500 border border-slate-200",
};

function UserModal({
  user,
  roleOptions,
  onClose,
  onSave,
}: {
  user: Partial<SystemUser> | null;
  roleOptions: string[];
  onClose: () => void;
  onSave: (data: Partial<SystemUser>) => void;
}) {
  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [role, setRole] = useState(user?.role ?? "OSAS Discipline Officer");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    onSave({
      name: name.trim(),
      email: email.trim(),
      role,
      password: password.trim() || undefined,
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
            {user?.id ? "Edit User" : "Add New User"}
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
          <ModalField label="Full Name" required>
            <input
              className="field"
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Dr. Maria Santos"
              required
              value={name}
            />
          </ModalField>
          <ModalField label="Email Address" required>
            <input
              className="field"
              onChange={(event) => setEmail(event.target.value)}
              placeholder="e.g. name@gmail.com"
              required
              type="email"
              value={email}
            />
          </ModalField>
          <ModalField label="System Role" required>
            <select
              className="field"
              onChange={(event) => setRole(event.target.value)}
              value={role}
            >
              {roleOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </ModalField>
          <ModalField
            label="Password"
            note={user?.id ? "(leave blank to keep unchanged)" : undefined}
            required={!user?.id}
          >
            <div className="relative">
              <input
                className="field pr-10"
                onChange={(event) => setPassword(event.target.value)}
                placeholder={
                  user?.id ? "Enter new password..." : "Set password..."
                }
                required={!user?.id}
                type={showPassword ? "text" : "password"}
                value={password}
              />
              <button
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                onClick={() => setShowPassword((current) => !current)}
                type="button"
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </ModalField>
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
              {user?.id ? "Save Changes" : "Create User"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function ModalField({
  label,
  note,
  required,
  children,
}: {
  label: string;
  note?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold text-slate-600">
        {label} {required && <span className="text-red-500">*</span>}
        {note && <span className="font-normal text-slate-400">{note}</span>}
      </span>
      {children}
    </label>
  );
}

interface UsersManagementProps {
  users?: SystemUser[];
  roles?: SystemRole[];
  logs?: ActivityLog[];
  onSaveUser?: (user: SystemUser) => Promise<void> | void;
  onDeleteUser?: (id: string) => Promise<void> | void;
  currentUserEmail?: string;
}

const PAGE_SIZE = 10;

export function UsersManagement({
  users: propUsers,
  roles,
  logs = [],
  onSaveUser,
  onDeleteUser,
  currentUserEmail,
}: UsersManagementProps) {
  const [localUsers, setLocalUsers] = useState<SystemUser[]>([]);
  const users = propUsers ?? localUsers;
  const adminUsers = users.filter(
    (u) => !u.role.toLowerCase().includes("student"),
  );
  const activeRoleOptions = roles
    ? Array.from(
        new Set([
          ...roles
            .filter(
              (r) => r.isActive && !r.name.toLowerCase().includes("student"),
            )
            .map((r) => r.name),
          ...adminUsers.map((u) => u.role),
        ]),
      )
    : defaultRoleOptions;
  const [search, setSearch] = useState("");
  const [editingUser, setEditingUser] = useState<Partial<SystemUser> | null>(
    null,
  );
  const [showModal, setShowModal] = useState(false);
  const [activeTab, setActiveTab] = useState<"users" | "logs">("users");
  const [userPage, setUserPage] = useState(1);
  const [logPage, setLogPage] = useState(1);

  const filtered = adminUsers.filter((user) =>
    `${user.name} ${user.email} ${user.role}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );

  const userTotalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safeUserPage = Math.min(userPage, userTotalPages);
  const paginatedUsers = filtered.slice(
    (safeUserPage - 1) * PAGE_SIZE,
    safeUserPage * PAGE_SIZE,
  );

  const logTotalPages = Math.max(1, Math.ceil(logs.length / PAGE_SIZE));
  const safeLogPage = Math.min(logPage, logTotalPages);
  const paginatedLogs = logs.slice(
    (safeLogPage - 1) * PAGE_SIZE,
    safeLogPage * PAGE_SIZE,
  );

  const handleSave = async (data: Partial<SystemUser>) => {
    const cleanEmail = (data.email ?? "").trim();
    const duplicate = users.some(
      (item) =>
        item.email.toLowerCase() === cleanEmail.toLowerCase() &&
        item.id !== editingUser?.id,
    );
    if (duplicate) {
      toast.error("A user account with that email address already exists.");
      return;
    }

    try {
      if (editingUser?.id) {
        const existing = users.find((item) => item.id === editingUser.id)!;
        const updated: SystemUser = {
          ...existing,
          ...data,
          email: cleanEmail,
          password: data.password?.trim()
            ? data.password.trim()
            : existing.password,
        };
        if (onSaveUser) {
          await onSaveUser(updated);
        } else {
          setLocalUsers((current) =>
            current.map((user) =>
              user.id === editingUser.id ? updated : user,
            ),
          );
        }
        toast.success("User updated successfully.");
      } else {
        const newUser: SystemUser = {
          id: `U${Date.now()}`,
          name: data.name ?? "",
          email: cleanEmail,
          role: data.role ?? "OSAS Discipline Officer",
          status: "active",
          lastLogin: "Never",
          createdAt: new Date().toISOString().slice(0, 10),
          password: data.password,
        };
        if (onSaveUser) {
          await onSaveUser(newUser);
        } else {
          setLocalUsers((current) => [...current, newUser]);
        }
        toast.success("User created successfully.");
      }
      setShowModal(false);
      setEditingUser(null);
    } catch {
      // Error toast already handled by App
    }
  };

  const handleToggleStatus = async (id: string) => {
    const selectedUser = users.find((user) => user.id === id);
    if (!selectedUser) return;
    if (
      currentUserEmail &&
      selectedUser.email.toLowerCase() === currentUserEmail.toLowerCase()
    ) {
      toast.error("You cannot deactivate your own active account.");
      return;
    }
    const updated: SystemUser = {
      ...selectedUser,
      status: selectedUser.status === "active" ? "inactive" : "active",
    };
    try {
      if (onSaveUser) {
        await onSaveUser(updated);
      } else {
        setLocalUsers((current) =>
          current.map((user) => (user.id === id ? updated : user)),
        );
      }
      toast.success(
        `${selectedUser.name} ${
          selectedUser.status === "active" ? "deactivated" : "activated"
        }.`,
      );
    } catch {
      // Error toast already handled by App
    }
  };

  const handleDelete = async (id: string) => {
    const selectedUser = users.find((user) => user.id === id);
    if (
      selectedUser &&
      currentUserEmail &&
      selectedUser.email.toLowerCase() === currentUserEmail.toLowerCase()
    ) {
      toast.error("You cannot delete your own currently logged-in account.");
      return;
    }
    try {
      if (onDeleteUser) {
        await onDeleteUser(id);
      } else {
        setLocalUsers((current) => current.filter((user) => user.id !== id));
      }
      toast.success(`${selectedUser?.name} deleted.`);
    } catch {
      // Error toast already handled by App
    }
  };

  const initials = (name: string) =>
    name
      .split(" ")
      .filter((_, index, all) => index === 0 || index === all.length - 1)
      .map((word) => word[0])
      .join("")
      .toUpperCase();

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="mb-1 flex items-center gap-2">
            <Users className="text-slate-400" size={18} />
            <h2 className="font-black text-slate-800">
              Admin &amp; Officer Accounts
            </h2>
          </div>
          <p className="text-sm text-slate-400">
            Manage System Administrator and OSAS Discipline Officer accounts.
            Student accounts are managed in Students Directory.
          </p>
        </div>
        <button
          className="flex shrink-0 items-center gap-2 rounded-xl bg-[var(--chmsu-green)] px-4 py-2.5 text-sm font-bold text-white shadow-md transition-smooth hover:bg-[var(--chmsu-green-light)]"
          onClick={() => {
            setEditingUser({});
            setShowModal(true);
          }}
        >
          <Plus size={16} /> Add Admin / Officer
        </button>
      </div>

      <div className="flex w-fit gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
        {[
          { key: "users" as const, label: "Admins & Officers", icon: Users },
          { key: "logs" as const, label: "Activity Logs", icon: ClipboardList },
        ].map((tab) => {
          const TabIcon = tab.icon;
          return (
            <button
              className={`btn-press flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-smooth ${
                activeTab === tab.key
                  ? "bg-[var(--chmsu-green)] text-white shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              }`}
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
            >
              <TabIcon size={15} /> {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === "users" ? (
        <div className="animate-screen space-y-6" key="users">
          <div className="grid grid-cols-3 gap-3">
            {[
              [
                "Total Accounts",
                adminUsers.length,
                "border-blue-200 bg-blue-50 text-blue-700",
              ],
              [
                "Active",
                adminUsers.filter((user) => user.status === "active").length,
                "border-emerald-200 bg-emerald-50 text-emerald-700",
              ],
              [
                "Inactive",
                adminUsers.filter((user) => user.status === "inactive").length,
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

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="relative">
              <Search
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                size={15}
              />
              <input
                className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-4 text-sm outline-none focus:border-[var(--chmsu-green)] focus:ring-2 focus:ring-emerald-100"
                onChange={(event) => {
                  setSearch(event.target.value);
                  setUserPage(1);
                }}
                placeholder="Search users by name, email, or role..."
                type="search"
                value={search}
              />
            </div>
          </div>

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-3.5 text-left">User</th>
                    <th className="px-3 py-3.5 text-left">Role</th>
                    <th className="hidden px-3 py-3.5 text-left md:table-cell">
                      Last Login
                    </th>
                    <th className="hidden px-3 py-3.5 text-left lg:table-cell">
                      Created
                    </th>
                    <th className="px-3 py-3.5 text-left">Status</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedUsers.map((user) => (
                    <tr className="hover:bg-slate-50/70" key={user.id}>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[var(--chmsu-green)] text-xs font-bold text-white">
                            {initials(user.name)}
                          </div>
                          <div>
                            <p className="font-semibold text-slate-800">
                              {user.name}
                            </p>
                            <p className="text-xs text-slate-400">
                              {user.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3.5">
                        <span className="rounded-lg bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                          {user.role}
                        </span>
                      </td>
                      <td className="hidden px-3 py-3.5 text-xs text-slate-500 md:table-cell">
                        {user.lastLogin}
                      </td>
                      <td className="hidden px-3 py-3.5 text-xs text-slate-500 lg:table-cell">
                        {user.createdAt}
                      </td>
                      <td className="px-3 py-3.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-semibold ${statusStyles[user.status]}`}
                        >
                          {user.status[0].toUpperCase() + user.status.slice(1)}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            aria-label={`Edit ${user.name}`}
                            className="rounded-lg p-1.5 text-blue-500 hover:bg-blue-50 hover:text-blue-700"
                            onClick={() => {
                              setEditingUser(user);
                              setShowModal(true);
                            }}
                            title="Edit"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            aria-label={
                              user.status === "active"
                                ? "Deactivate user"
                                : "Activate user"
                            }
                            className={`rounded-lg p-1.5 ${
                              user.status === "active"
                                ? "text-amber-500 hover:bg-amber-50 hover:text-amber-700"
                                : "text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700"
                            }`}
                            onClick={() => handleToggleStatus(user.id)}
                            title={
                              user.status === "active"
                                ? "Deactivate"
                                : "Activate"
                            }
                          >
                            {user.status === "active" ? (
                              <ToggleRight size={14} />
                            ) : (
                              <ToggleLeft size={14} />
                            )}
                          </button>
                          <button
                            aria-label={`Delete ${user.name}`}
                            className="rounded-lg p-1.5 text-red-400 hover:bg-red-50 hover:text-red-600"
                            onClick={() => handleDelete(user.id)}
                            title="Delete"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {filtered.length > PAGE_SIZE && (
              <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-xs text-slate-600">
                <span>
                  Showing {(safeUserPage - 1) * PAGE_SIZE + 1}–
                  {Math.min(safeUserPage * PAGE_SIZE, filtered.length)} of{" "}
                  {filtered.length} users
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-medium hover:bg-slate-50 disabled:opacity-40"
                    disabled={safeUserPage <= 1}
                    onClick={() => setUserPage((p) => Math.max(1, p - 1))}
                    type="button"
                  >
                    <ChevronLeft size={14} /> Prev
                  </button>
                  <span className="px-2 font-semibold">
                    Page {safeUserPage} / {userTotalPages}
                  </span>
                  <button
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-medium hover:bg-slate-50 disabled:opacity-40"
                    disabled={safeUserPage >= userTotalPages}
                    onClick={() =>
                      setUserPage((p) => Math.min(userTotalPages, p + 1))
                    }
                    type="button"
                  >
                    Next <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      ) : (
        <section
          className="animate-screen overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
          key="logs"
        >
          <div className="border-b border-slate-100 px-5 py-4">
            <h3 className="font-bold text-slate-800">User Activity Logs</h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Recent actions performed by CHMSU SVMS users ({logs.length} total)
            </p>
          </div>
          <div className="divide-y divide-slate-100">
            {paginatedLogs.map((log) => (
              <div
                className="flex items-start gap-4 px-5 py-3.5 hover:bg-slate-50/70"
                key={log.id}
              >
                <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-emerald-50">
                  <ClipboardList
                    className="text-[var(--chmsu-green)]"
                    size={14}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-800">
                    {log.action}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    by {log.user}
                  </p>
                </div>
                <p className="whitespace-nowrap text-xs text-slate-400">
                  {log.time}
                </p>
              </div>
            ))}
          </div>
          {logs.length > PAGE_SIZE && (
            <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-xs text-slate-600">
              <span>
                Showing {(safeLogPage - 1) * PAGE_SIZE + 1}–
                {Math.min(safeLogPage * PAGE_SIZE, logs.length)} of{" "}
                {logs.length} log entries
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-medium hover:bg-slate-50 disabled:opacity-40"
                  disabled={safeLogPage <= 1}
                  onClick={() => setLogPage((p) => Math.max(1, p - 1))}
                  type="button"
                >
                  <ChevronLeft size={14} /> Prev
                </button>
                <span className="px-2 font-semibold">
                  Page {safeLogPage} / {logTotalPages}
                </span>
                <button
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-medium hover:bg-slate-50 disabled:opacity-40"
                  disabled={safeLogPage >= logTotalPages}
                  onClick={() =>
                    setLogPage((p) => Math.min(logTotalPages, p + 1))
                  }
                  type="button"
                >
                  Next <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {showModal && (
        <UserModal
          onClose={() => {
            setShowModal(false);
            setEditingUser(null);
          }}
          onSave={handleSave}
          roleOptions={activeRoleOptions}
          user={editingUser}
        />
      )}
    </div>
  );
}
