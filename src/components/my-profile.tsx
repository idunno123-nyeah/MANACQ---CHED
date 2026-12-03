import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Eye,
  EyeOff,
  Lock,
  Save,
  User,
} from "lucide-react";
import { toast } from "sonner";
import {
  type ActivityLog,
  type Role,
  roleLabels,
} from "./mock-data";

interface MyProfileProps {
  userName: string;
  userEmail: string;
  userRole: Role;
  userPhone?: string;
  userDepartment?: string;
  logs?: ActivityLog[];
  onUpdateProfile?: (updates: {
    name: string;
    email: string;
    phone: string;
    department: string;
  }) => Promise<void> | void;
  onChangePassword?: (
    oldPassword: string,
    newPassword: string,
  ) => Promise<void> | void;
}

type ProfileTab = "info" | "password" | "logs";

const logTypeColors: Record<string, string> = {
  violation: "bg-emerald-100 text-emerald-700",
  sanction: "bg-amber-100 text-amber-700",
  offense: "bg-blue-100 text-blue-700",
  report: "bg-purple-100 text-purple-700",
  login: "bg-green-100 text-green-700",
  delete: "bg-slate-100 text-slate-500",
  email: "bg-teal-100 text-teal-700",
  user: "bg-indigo-100 text-indigo-700",
};

export function MyProfile({
  userName,
  userEmail,
  userRole,
  userPhone = "09123456789",
  userDepartment = "Office of Student Affairs and Services (OSAS)",
  logs = [],
  onUpdateProfile,
  onChangePassword,
}: MyProfileProps) {
  const [activeTab, setActiveTab] = useState<ProfileTab>("info");
  const [name, setName] = useState(userName);
  const [email, setEmail] = useState(userEmail);
  const [phone, setPhone] = useState(userPhone);
  const [department, setDepartment] = useState(userDepartment);

  useEffect(() => {
    setName(userName);
    setEmail(userEmail);
    setPhone(userPhone);
    setDepartment(userDepartment);
  }, [userName, userEmail, userPhone, userDepartment]);

  const [logPage, setLogPage] = useState(1);
  const myLogs = useMemo(() => {
    const normalizedName = userName.toLowerCase();
    const filtered = logs.filter(
      (log) =>
        log.user.toLowerCase() === normalizedName ||
        log.action.toLowerCase().includes(normalizedName),
    );
    return filtered;
  }, [logs, userName]);

  const LOGS_PAGE_SIZE = 10;
  const logTotalPages = Math.max(
    1,
    Math.ceil(myLogs.length / LOGS_PAGE_SIZE),
  );
  const safeLogPage = Math.min(logPage, logTotalPages);
  const paginatedMyLogs = myLogs.slice(
    (safeLogPage - 1) * LOGS_PAGE_SIZE,
    safeLogPage * LOGS_PAGE_SIZE,
  );
  const [oldPass, setOldPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [passError, setPassError] = useState("");

  const initials = name
    .split(" ")
    .filter((_, index, all) => index === 0 || index === all.length - 1)
    .map((word) => word[0])
    .join("")
    .toUpperCase();

  const handleSaveInfo = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      if (onUpdateProfile) {
        await onUpdateProfile({
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          department: department.trim(),
        });
      }
      toast.success("Profile information updated successfully.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update profile.",
      );
    }
  };

  const handleChangePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    setPassError("");
    if (!oldPass) {
      setPassError("Current password is required.");
      return;
    }
    if (newPass.length < 8) {
      setPassError("New password must be at least 8 characters.");
      return;
    }
    if (newPass !== confirmPass) {
      setPassError("New passwords do not match.");
      return;
    }
    try {
      if (onChangePassword) {
        await onChangePassword(oldPass, newPass);
      }
      setOldPass("");
      setNewPass("");
      setConfirmPass("");
      toast.success("Password changed successfully.");
    } catch (err) {
      setPassError(
        err instanceof Error ? err.message : "Failed to update password.",
      );
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center gap-6 bg-gradient-to-r from-[var(--chmsu-green-dark)] to-[var(--chmsu-green)] px-6 py-8">
          <div className="grid h-20 w-20 shrink-0 place-items-center rounded-2xl bg-[var(--chmsu-gold)] text-2xl font-black text-slate-900 shadow-lg">
            {initials}
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-2xl font-black text-white">{name}</h2>
            <p className="mt-0.5 truncate text-[var(--chmsu-gold-light)]">
              {email}
            </p>
            <span className="mt-2 inline-flex rounded-xl border border-[var(--chmsu-gold)]/30 bg-[var(--chmsu-gold)]/20 px-3 py-1 text-sm font-semibold text-[var(--chmsu-gold-light)]">
              {roleLabels[userRole]}
            </span>
          </div>
        </div>
      </section>

      <div className="flex gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
        {[
          { key: "info" as const, label: "Profile Information", icon: User },
          { key: "password" as const, label: "Change Password", icon: Lock },
          { key: "logs" as const, label: "My Activity", icon: ClipboardList },
        ].map((tab) => {
          const TabIcon = tab.icon;
          return (
            <button
              className={`btn-press flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-smooth ${
                activeTab === tab.key
                  ? "bg-[var(--chmsu-green)] text-white shadow-sm"
                  : "text-slate-500 hover:bg-slate-50 hover:text-slate-700"
              }`}
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
            >
              <TabIcon size={15} />
              <span className="hidden sm:block">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === "info" && (
        <section className="animate-screen rounded-2xl border border-slate-200 bg-white p-6 shadow-sm" key="info">
          <h3 className="mb-5 font-bold text-slate-800">
            Personal Information
          </h3>
          <form className="space-y-4" onSubmit={handleSaveInfo}>
            <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2">
              <ProfileField className="sm:col-span-2" label="Full Name">
                <input
                  className="field"
                  onChange={(event) => setName(event.target.value)}
                  required
                  value={name}
                />
              </ProfileField>
              <ProfileField label="Email Address">
                <input
                  className="field"
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  type="email"
                  value={email}
                />
              </ProfileField>
              <ProfileField label="Phone Number">
                <input
                  className="field"
                  onChange={(event) => setPhone(event.target.value)}
                  value={phone}
                />
              </ProfileField>
              <ProfileField label="Department / Office">
                <input
                  className="field"
                  onChange={(event) => setDepartment(event.target.value)}
                  value={department}
                />
              </ProfileField>
              <ProfileField label="System Role">
                <input
                  className="field cursor-not-allowed border-slate-100 bg-slate-50 text-slate-400"
                  disabled
                  value={roleLabels[userRole]}
                />
              </ProfileField>
            </div>
            <div className="flex justify-end pt-2">
              <button
                className="flex items-center gap-2 rounded-xl bg-[var(--chmsu-green)] px-6 py-2.5 text-sm font-bold text-white shadow-md transition-smooth hover:bg-[var(--chmsu-green-light)]"
                type="submit"
              >
                <Save size={15} /> Save Changes
              </button>
            </div>
          </form>
        </section>
      )}

      {activeTab === "password" && (
        <section className="animate-screen rounded-2xl border border-slate-200 bg-white p-6 shadow-sm" key="password">
          <h3 className="mb-1 font-bold text-slate-800">Change Password</h3>
          <p className="mb-5 text-sm text-slate-400">
            Your new password must be at least 8 characters long.
          </p>
          <form className="max-w-sm space-y-4" onSubmit={handleChangePassword}>
            {passError && (
              <div
                aria-live="polite"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {passError}
              </div>
            )}
            <PasswordField
              label="Current Password"
              onChange={(value) => {
                setOldPass(value);
                setPassError("");
              }}
              onToggle={() => setShowOld((current) => !current)}
              show={showOld}
              value={oldPass}
            />
            <PasswordField
              label="New Password"
              onChange={(value) => {
                setNewPass(value);
                setPassError("");
              }}
              onToggle={() => setShowNew((current) => !current)}
              show={showNew}
              value={newPass}
            />
            <PasswordField
              label="Confirm New Password"
              onChange={(value) => {
                setConfirmPass(value);
                setPassError("");
              }}
              onToggle={() => setShowConfirm((current) => !current)}
              show={showConfirm}
              value={confirmPass}
            />
            <button
              className="flex items-center gap-2 rounded-xl bg-[var(--chmsu-green)] px-6 py-2.5 text-sm font-bold text-white shadow-md transition-smooth hover:bg-[var(--chmsu-green-light)]"
              type="submit"
            >
              <Lock size={15} /> Update Password
            </button>
          </form>
        </section>
      )}

      {activeTab === "logs" && (
        <section className="animate-screen overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" key="logs">
          <div className="border-b border-slate-100 px-5 py-4">
            <h3 className="font-bold text-slate-800">My Activity Log</h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Your recent actions within CHMSU SVMS
            </p>
          </div>
          <div className="divide-y divide-slate-100">
            {paginatedMyLogs.map((log) => (
              <div
                className="flex items-start gap-4 px-5 py-3.5 transition-smooth hover:bg-slate-50/70"
                key={log.id}
              >
                <div
                  className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg ${
                    logTypeColors[log.type] ?? "bg-emerald-100 text-emerald-700"
                  }`}
                >
                  <CheckCircle2 size={14} />
                </div>
                <p className="min-w-0 flex-1 text-sm font-medium text-slate-700">
                  {log.action}
                </p>
                <p className="whitespace-nowrap text-xs text-slate-400">
                  {log.time}
                </p>
              </div>
            ))}
          </div>
          {myLogs.length > LOGS_PAGE_SIZE && (
            <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-xs text-slate-600">
              <span>
                Showing {(safeLogPage - 1) * LOGS_PAGE_SIZE + 1}–
                {Math.min(safeLogPage * LOGS_PAGE_SIZE, myLogs.length)} of{" "}
                {myLogs.length} entries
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
    </div>
  );
}

function ProfileField({
  label,
  children,
  className = "",
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={className}>
      <span className="mb-1.5 block text-xs font-semibold text-slate-600">
        {label}
      </span>
      {children}
    </label>
  );
}

function PasswordField({
  label,
  value,
  show,
  onChange,
  onToggle,
}: {
  label: string;
  value: string;
  show: boolean;
  onChange: (value: string) => void;
  onToggle: () => void;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold text-slate-600">
        {label}
      </span>
      <span className="relative block">
        <input
          className="field pr-10"
          onChange={(event) => onChange(event.target.value)}
          placeholder="••••••••"
          type={show ? "text" : "password"}
          value={value}
        />
        <button
          aria-label={show ? `Hide ${label}` : `Show ${label}`}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
          onClick={onToggle}
          type="button"
        >
          {show ? <EyeOff size={15} /> : <Eye size={15} />}
        </button>
      </span>
    </label>
  );
}
