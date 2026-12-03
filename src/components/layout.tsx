import { useMemo, useState, type ComponentType, type ReactNode } from "react";
import {
  AlertTriangle,
  Bell,
  BarChart3,
  BookOpen,
  Calendar,
  CheckSquare,
  ChevronsUpDown,
  ClipboardList,
  FileText,
  FileWarning,
  GraduationCap,
  Info,
  LayoutDashboard,
  LogOut,
  PanelLeft,
  Scale,
  ShieldAlert,
  Trophy,
  User,
  Users,
} from "lucide-react";
import {
  getViolationStatus,
  type Appeal,
  type IncidentReport,
  type Role,
  roleLabels,
  type Screen,
  type Student,
  type Violation,
} from "./mock-data";

interface NavItem {
  id: Screen;
  label: string;
  icon: ComponentType<{ size?: number; className?: string }>;
  roles: Role[];
  section?: string;
}

const navItems: NavItem[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
    roles: ["admin", "discipline_officer"],
    section: "Main Menu",
  },
  {
    id: "violation-entry",
    label: "Record Violation",
    icon: AlertTriangle,
    roles: ["admin", "discipline_officer"],
  },
  {
    id: "violation-records",
    label: "Violation Records",
    icon: ClipboardList,
    roles: ["admin", "discipline_officer"],
  },
  {
    id: "students",
    label: "Students Directory",
    icon: GraduationCap,
    roles: ["admin", "discipline_officer"],
  },
  {
    id: "incidents",
    label: "Incident Reports",
    icon: FileWarning,
    roles: ["admin", "discipline_officer"],
  },
  {
    id: "reports",
    label: "Reports",
    icon: BarChart3,
    roles: ["admin", "discipline_officer"],
  },
  {
    id: "appeals",
    label: "Appeals",
    icon: Scale,
    roles: ["admin", "discipline_officer"],
  },
  {
    id: "my-violations",
    label: "My Violations",
    icon: GraduationCap,
    roles: ["student"],
    section: "Student Portal",
  },
  {
    id: "offenses",
    label: "Offenses",
    icon: BookOpen,
    roles: ["admin", "discipline_officer"],
    section: "Rules & Sanctions",
  },
  {
    id: "sanctions",
    label: "Sanctions",
    icon: ShieldAlert,
    roles: ["admin", "discipline_officer"],
  },
  {
    id: "policies",
    label: "Student Handbook",
    icon: FileText,
    roles: ["admin", "discipline_officer", "student"],
  },
  {
    id: "users",
    label: "Users",
    icon: Users,
    roles: ["admin"],
    section: "Settings",
  },
];

interface LayoutProps {
  children: ReactNode;
  userRole: Role;
  userName: string;
  userEmail: string;
  activeScreen: Screen;
  setActiveScreen: (screen: Screen, studentId?: string) => void;
  onLogout: () => void;
  allowedScreens?: Screen[];
  loggedInStudentId?: string;
  records?: Violation[];
  appeals?: Appeal[];
  incidents?: IncidentReport[];
  students?: Student[];
}

export function Layout({
  children,
  userRole,
  userName,
  userEmail,
  activeScreen,
  setActiveScreen,
  onLogout,
  allowedScreens,
  loggedInStudentId = "",
  records = [],
  appeals = [],
  incidents = [],
  students = [],
}: LayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const [profileDropdown, setProfileDropdown] = useState(false);
  const [notificationDropdown, setNotificationDropdown] = useState(false);
  const [readIds, setReadIds] = useState<string[]>([]);

  const filteredNavItems = navItems.filter((item) =>
    allowedScreens
      ? allowedScreens.includes(item.id)
      : item.roles.includes(userRole),
  );

  const visibleNotifications = useMemo<
    {
      id: string;
      title: string;
      detail: string;
      screen: Screen;
      studentId?: string;
    }[]
  >(() => {
    if (userRole === "student") {
      const openAppealByVio = new Map<string, Appeal>();
      for (const apl of appeals) {
        if (apl.status !== "Decided") {
          openAppealByVio.set(apl.violationId, apl);
        }
      }
      const myViolations = records
        .filter(
          (r) =>
            r.studentId === loggedInStudentId &&
            getViolationStatus(r) !== "deleted",
        )
        .slice(0, 3)
        .map((r) => {
          const activeAppeal = openAppealByVio.get(r.id);
          return {
            id: `stu-vio-${r.id}-${getViolationStatus(r)}-${activeAppeal?.status ?? "none"}`,
            title:
              getViolationStatus(r) === "cleared"
                ? "Violation cleared"
                : activeAppeal
                  ? `Violation on appeal (${activeAppeal.status})`
                  : "Pending violation record",
            detail: `${r.id} • ${r.offense}`,
            screen: "my-violations" as Screen,
          };
        });
      const myAppeals = appeals
        .filter((a) => a.studentId === loggedInStudentId)
        .slice(0, 2)
        .map((a) => ({
          id: `stu-apl-${a.id}-${a.status}`,
          title:
            a.status === "Decided"
              ? `Appeal decided (${a.decision})`
              : `Appeal ${a.status.toLowerCase()}`,
          detail: `${a.id} • ${a.violationId}`,
          screen: "my-violations" as Screen,
        }));
      return [...myAppeals, ...myViolations].slice(0, 5);
    }

    const openAppealViolationIds = new Set(
      appeals.filter((a) => a.status !== "Decided").map((a) => a.violationId),
    );

    const pendingSanctionItems = records
      .filter(
        (r) =>
          getViolationStatus(r) === "pending" &&
          !r.sanction &&
          !openAppealViolationIds.has(r.id),
      )
      .slice(0, 3)
      .map((r) => ({
        id: `vio-pending-${r.id}`,
        title: "New violation awaiting sanction",
        detail: `${r.studentName} (${r.studentNo}) • ${r.offense}`,
        screen: "violator-profile" as Screen,
        studentId: r.studentId,
      }));

    const openAppealItems = appeals
      .filter((a) => a.status !== "Decided")
      .slice(0, 2)
      .map((a) => ({
        id: `apl-open-${a.id}-${a.status}`,
        title: `Appeal: ${a.status}`,
        detail: `${a.studentName} • ${a.id} (${a.violationId})`,
        screen: "appeals" as Screen,
        studentId: a.studentId,
      }));

    const openIncidentItems = incidents
      .filter((inc) => inc.status === "Pending Verification")
      .slice(0, 2)
      .map((inc) => ({
              id: `inc-open-${inc.id}`,
              title: "New student incident report",
              detail: `${inc.reporterName} • ${inc.location} (${inc.id})`,
              screen: "incidents" as Screen,
            }));

    return [
      ...openIncidentItems,
      ...openAppealItems,
      ...pendingSanctionItems,
    ].slice(0, 6);
  }, [appeals, incidents, loggedInStudentId, records, userRole]);

  const pendingIncidentsCount = incidents.filter(
    (inc) => inc.status === "Pending Verification",
  ).length;
  const openAppealsCount = appeals.filter((a) => a.status !== "Decided").length;

  const unreadCount = visibleNotifications.filter(
    (item) => !readIds.includes(item.id),
  ).length;

  const initials = userName
    .split(" ")
    .filter((_, index, all) => index === 0 || index === all.length - 1)
    .map((word) => word[0])
    .join("")
    .toUpperCase();

  const currentStudent = students.find((s) => s.id === loggedInStudentId);
  const userSubId =
    userRole === "student"
      ? currentStudent?.studentId || "20221048"
      : userRole === "admin"
        ? "OSAS-202601"
        : "OSAS-202602";

  const navigate = (screen: Screen, studentId?: string) => {
    setActiveScreen(screen, studentId);
    setSidebarOpen(false);
    setProfileDropdown(false);
    setNotificationDropdown(false);
  };

  const logout = () => {
    setProfileDropdown(false);
    setNotificationDropdown(false);
    onLogout();
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#f4f5f7]">
      {/* FULL-WIDTH TOP NAVBAR (Matching CHMSU SIS Portal Header) */}
      <header className="z-30 flex h-14 shrink-0 items-center justify-between border-b border-gray-200 bg-white pr-4 lg:pr-6">
        <div className="flex items-center">
          {/* Sidebar Toggle Button with Right Divider */}
          <button
            aria-label="Toggle navigation sidebar"
            className="flex h-14 w-12 items-center justify-center border-r border-gray-200 text-slate-600 transition hover:bg-gray-50 hover:text-slate-900"
            onClick={() => {
              if (window.innerWidth < 1024) {
                setSidebarOpen((prev) => !prev);
              } else {
                setDesktopCollapsed((prev) => !prev);
              }
            }}
          >
            <PanelLeft size={18} />
          </button>

          {/* CHMSU Official Seal + Bold Stacked Wordmark + System Title (Clickable Home Link) */}
          <button
            className="flex items-center gap-3 pl-3.5 text-left transition hover:opacity-85"
            onClick={() =>
              navigate(userRole === "student" ? "my-violations" : "dashboard")
            }
            type="button"
          >
            <img
              alt="CHMSU Seal"
              className="h-9 w-9 shrink-0 rounded-full object-contain"
              src="/chmsu-logo.png"
            />
            <div className="flex flex-wrap items-baseline gap-x-2.5">
              <div className="leading-none">
                <span className="block text-[15px] font-black tracking-tight text-slate-900">
                  CARLOS HILADO
                </span>
                <span className="block text-[8.5px] font-extrabold tracking-wider text-slate-800">
                  MEMORIAL STATE UNIVERSITY
                </span>
              </div>
              <span className="hidden text-[17px] font-normal text-slate-800 sm:inline">
                Student Violation Management System
              </span>
            </div>
          </button>
        </div>

        {/* Right Side: School Year / Semester Pill + Notification Bell */}
        <div className="flex items-center gap-3">
          {/* School Year Pill */}
          <button
            className="hidden items-center gap-2.5 rounded-xl border border-gray-300 bg-white px-3.5 py-1 text-right transition hover:border-[#0e7a3a] hover:bg-emerald-50/40 sm:flex"
            onClick={() =>
              navigate(userRole === "student" ? "my-violations" : "reports")
            }
            title="View Academic Year & Semestral Records"
            type="button"
          >
            <div className="text-right leading-tight">
              <p className="text-[11px] font-bold text-slate-800">
                School Year 2026-2027
              </p>
              <p className="text-[10px] text-slate-500">1st Semester</p>
            </div>
            <Calendar className="text-slate-700" size={17} />
          </button>

          {/* Notification Bell */}
          <div className="relative">
            <button
              aria-expanded={notificationDropdown}
              aria-label="Notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-lg text-slate-700 transition hover:bg-gray-100"
              onClick={() => {
                setNotificationDropdown((current) => !current);
                setProfileDropdown(false);
              }}
            >
              <Bell size={19} />
              {unreadCount > 0 && (
                <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </button>

            {notificationDropdown && (
              <>
                <button
                  aria-label="Close notifications"
                  className="fixed inset-0 z-40"
                  onClick={() => setNotificationDropdown(false)}
                />
                <section className="animate-dropdown absolute right-0 top-full z-50 mt-2 w-80 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xl">
                  <div className="flex items-center justify-between border-b border-gray-100 bg-gray-50/70 px-4 py-3">
                    <div>
                      <h2 className="text-xs font-bold text-slate-800">
                        OSAS Notifications
                      </h2>
                      <p className="text-[11px] text-slate-500">
                        {unreadCount} unread updates
                      </p>
                    </div>
                    <button
                      className="text-xs font-semibold text-[#0e7a3a] hover:underline disabled:text-slate-300"
                      disabled={unreadCount === 0}
                      onClick={() =>
                        setReadIds(visibleNotifications.map((n) => n.id))
                      }
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="divide-y divide-gray-100">
                    {visibleNotifications.length === 0 ? (
                      <p className="px-4 py-6 text-center text-xs text-slate-400">
                        No notifications right now.
                      </p>
                    ) : (
                      visibleNotifications.map((notification) => {
                        const isUnread = !readIds.includes(notification.id);
                        return (
                          <button
                            className="flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-gray-50"
                            key={notification.id}
                            onClick={() => {
                              setReadIds((cur) =>
                                cur.includes(notification.id)
                                  ? cur
                                  : [...cur, notification.id],
                              );
                              navigate(
                                notification.screen,
                                "studentId" in notification
                                  ? notification.studentId
                                  : undefined,
                              );
                            }}
                          >
                            <span
                              className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                                isUnread ? "bg-[#0e7a3a]" : "bg-gray-200"
                              }`}
                            />
                            <span className="min-w-0 flex-1">
                              <span className="block text-xs font-semibold text-slate-800">
                                {notification.title}
                              </span>
                              <span className="mt-0.5 block truncate text-[11px] text-slate-500">
                                {notification.detail}
                              </span>
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </section>
              </>
            )}
          </div>
        </div>
      </header>

      {/* BODY BELOW HEADER: LEFT LIGHT SIDEBAR + MAIN CONTENT */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {sidebarOpen && (
          <button
            aria-label="Close navigation"
            className="animate-backdrop fixed inset-0 z-40 bg-slate-950/40 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* CHMSU SIS Light Sidebar */}
        <aside
          className={`fixed inset-y-0 left-0 top-14 z-50 flex w-60 shrink-0 flex-col border-r border-gray-200 bg-[#fafafa] transition-all duration-200 lg:static lg:top-0 lg:z-20 ${
            sidebarOpen
              ? "translate-x-0"
              : "-translate-x-full lg:translate-x-0"
          } ${desktopCollapsed ? "lg:hidden" : ""}`}
        >
          <div className="flex-1 overflow-y-auto px-3 py-3.5">
            {/* Top Outlined Quick Action Buttons (Matching "C-USG Election 2026" style) */}
            <div>
              <p className="mb-2 px-1 text-[11px] font-medium text-slate-700">
                Quick Actions
              </p>
              <div className="space-y-1.5">
                <button
                  className="flex w-full items-center gap-2.5 rounded-lg border-[1.5px] border-[#1d7096] bg-white px-3 py-1.5 text-left text-xs font-medium text-slate-800 transition hover:bg-sky-50/50"
                  onClick={() => navigate("policies")}
                >
                  <Info className="shrink-0 text-slate-700" size={14} />
                  <span>Student Handbook</span>
                </button>
                {userRole !== "student" ? (
                  <>
                    <button
                      className="flex w-full items-center gap-2.5 rounded-lg border-[1.5px] border-[#0e7a3a] bg-white px-3 py-1.5 text-left text-xs font-medium text-slate-800 transition hover:bg-emerald-50/50"
                      onClick={() => navigate("violation-entry")}
                    >
                      <CheckSquare
                        className="shrink-0 text-slate-700"
                        size={14}
                      />
                      <span>Record Violation</span>
                    </button>
                    <button
                      className="flex w-full items-center gap-2.5 rounded-lg border-[1.5px] border-[#c2851a] bg-white px-3 py-1.5 text-left text-xs font-medium text-slate-800 transition hover:bg-amber-50/50"
                      onClick={() => navigate("reports")}
                    >
                      <Trophy className="shrink-0 text-slate-700" size={14} />
                      <span>View Reports</span>
                    </button>
                  </>
                ) : (
                  <button
                    className="flex w-full items-center gap-2.5 rounded-lg border-[1.5px] border-[#0e7a3a] bg-white px-3 py-1.5 text-left text-xs font-medium text-slate-800 transition hover:bg-emerald-50/50"
                    onClick={() => navigate("my-violations")}
                  >
                    <CheckSquare
                      className="shrink-0 text-slate-700"
                      size={14}
                    />
                    <span>My Clearance Status</span>
                  </button>
                )}
              </div>
            </div>

            {/* Navigation Sections */}
            <nav className="mt-4 space-y-0.5">
              {filteredNavItems.map((item) => {
                const NavIcon = item.icon;
                const isActive = activeScreen === item.id;
                return (
                  <div key={item.id}>
                    {item.section && (
                      <p className="mb-1.5 mt-5 px-1.5 text-[11px] font-normal text-slate-500">
                        {item.section}
                      </p>
                    )}
                    <button
                      className={`btn-press flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] ${
                        isActive
                          ? "bg-[#0e7a3a] font-medium text-white shadow-2xs"
                          : "font-normal text-slate-800 hover:translate-x-0.5 hover:bg-gray-200/60"
                      }`}
                      onClick={() => navigate(item.id)}
                    >
                      <NavIcon
                        className={
                          isActive ? "text-white" : "text-slate-700"
                        }
                        size={16}
                      />
                      <span className="flex-1 truncate text-left">
                        {item.label}
                      </span>
                      {item.id === "incidents" && pendingIncidentsCount > 0 && (
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                            isActive
                              ? "bg-white/20 text-white"
                              : "bg-amber-100 text-amber-800"
                          }`}
                          title="Pending incident verification"
                        >
                          {pendingIncidentsCount}
                        </span>
                      )}
                      {item.id === "appeals" && openAppealsCount > 0 && (
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                            isActive
                              ? "bg-white/20 text-white"
                              : "bg-purple-100 text-purple-800"
                          }`}
                          title="Open appeals awaiting decision"
                        >
                          {openAppealsCount}
                        </span>
                      )}
                    </button>
                  </div>
                );
              })}
            </nav>
          </div>

          {/* Bottom User Footer (Matching "John Cholo Tijing Pin... / 20230426" style) */}
          <div className="relative shrink-0 border-t border-gray-200 bg-[#fafafa] p-2.5">
            <button
              aria-expanded={profileDropdown}
              className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition hover:bg-gray-200/60"
              onClick={() => {
                setProfileDropdown((prev) => !prev);
                setNotificationDropdown(false);
              }}
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-gray-300 bg-gray-100 text-xs font-semibold text-slate-700">
                {initials}
              </span>
              <div className="min-w-0 flex-1 leading-tight">
                <p className="truncate text-xs font-semibold text-slate-900">
                  {userName}
                </p>
                <p className="truncate font-mono text-[11px] text-slate-500">
                  {userSubId}
                </p>
              </div>
              <ChevronsUpDown className="shrink-0 text-slate-500" size={14} />
            </button>

            {profileDropdown && (
              <>
                <button
                  aria-label="Close profile menu"
                  className="fixed inset-0 z-40"
                  onClick={() => setProfileDropdown(false)}
                />
                <section className="animate-dropdown absolute bottom-full left-2.5 right-2.5 z-50 mb-1.5 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xl">
                  <div className="border-b border-gray-100 bg-gray-50 px-3.5 py-2.5">
                    <p className="truncate text-xs font-bold text-slate-800">
                      {userName}
                    </p>
                    <p className="truncate text-[11px] text-slate-500">
                      {userEmail}
                    </p>
                    <span className="mt-1 inline-block rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#0e7a3a]">
                      {roleLabels[userRole]}
                    </span>
                  </div>
                  <div className="p-1">
                    <button
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-gray-100"
                      onClick={() => navigate("profile")}
                    >
                      <User size={14} /> Account Settings
                    </button>
                    <button
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-red-600 hover:bg-red-50"
                      onClick={logout}
                    >
                      <LogOut size={14} /> Sign Out
                    </button>
                  </div>
                </section>
              </>
            )}
          </div>
        </aside>

        {/* MAIN PAGE CONTENT */}
        <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-8 lg:px-10">
          <div className="animate-screen mx-auto max-w-6xl" key={activeScreen}>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
