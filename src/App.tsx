import { Suspense, lazy, useEffect, useMemo, useState } from "react";
import { toast, Toaster } from "sonner";
import { api, type AuthUser, type BootstrapPayload } from "./api";
import { AccessDenied } from "./components/access-denied";
import { AppealsManagement } from "./components/appeals";
import { Dashboard } from "./components/dashboard";
import { Layout } from "./components/layout";
import { LoginScreen } from "./components/login";
import {
  type ActivityLog,
  type Appeal,
  type IncidentReport,
  type Offense,
  type Role,
  type Sanction,
  type Screen,
  type Student,
  type SystemRole,
  type SystemUser,
  type Violation,
} from "./components/mock-data";
import { MyProfile } from "./components/my-profile";
import { Offenses } from "./components/offenses";
import { Sanctions } from "./components/sanctions";
import { StudentPortal } from "./components/student-portal";
import { SystemRoles } from "./components/system-roles";
import { UsersManagement } from "./components/users-management";
import { ViolationEntry } from "./components/violation-entry";
import { ViolationRecords } from "./components/violation-records";
import { ViolatorProfile } from "./components/violator-profile";

const Reports = lazy(() =>
  import("./components/reports").then((m) => ({ default: m.Reports })),
);
const DisciplinaryPolicies = lazy(() =>
  import("./components/disciplinary-policies").then((m) => ({
    default: m.DisciplinaryPolicies,
  })),
);
const StudentsManagement = lazy(() =>
  import("./components/students-management").then((m) => ({
    default: m.StudentsManagement,
  })),
);
const IncidentReports = lazy(() =>
  import("./components/incident-reports").then((m) => ({
    default: m.IncidentReports,
  })),
);

const roleAccess: Record<Role, Screen[]> = {
  admin: [
    "dashboard",
    "violation-entry",
    "violation-records",
    "violator-profile",
    "students",
    "incidents",
    "offenses",
    "sanctions",
    "reports",
    "appeals",
    "my-violations",
    "student-violation-detail",
    "policies",
    "users",
    "roles",
    "profile",
    "access-denied",
  ],
  discipline_officer: [
    "dashboard",
    "violation-entry",
    "violation-records",
    "violator-profile",
    "students",
    "incidents",
    "offenses",
    "sanctions",
    "reports",
    "appeals",
    "policies",
    "profile",
  ],
  student: [
    "my-violations",
    "student-violation-detail",
    "policies",
    "profile",
  ],
};

const permissionScreenMap: Record<string, Screen[]> = {
  Dashboard: ["dashboard"],
  "Violation Entry": ["violation-entry"],
  "Violation Records": ["violation-records", "violator-profile"],
  "Students Directory": ["students"],
  "Incident Reports": ["incidents"],
  Reports: ["reports"],
  Appeals: ["appeals"],
  Offenses: ["offenses"],
  Sanctions: ["sanctions"],
  "Disciplinary Policies": ["policies"],
  "Users Management": ["users"],
  "System Roles": ["roles"],
  "My Violations": ["my-violations", "student-violation-detail"],
};

const defaultUserInfo: Record<Role, { name: string; email: string }> = {
  admin: { name: "Dr. Maria Lourdes Santos", email: "admin@chmsu.edu.ph" },
  discipline_officer: {
    name: "Mr. Jose Garcia",
    email: "officer@chmsu.edu.ph",
  },
  student: { name: "Andrea M. Reyes", email: "andrea.reyes@chmsu.edu.ph" },
};

function mapRoleLabelToRoleKey(roleLabel: string): Role {
  const normalized = roleLabel.toLowerCase();
  if (normalized.includes("admin")) return "admin";
  if (normalized.includes("student")) return "student";
  return "discipline_officer";
}

interface AppProps {
  defaultRole?: Role;
  startOnLoginScreen?: boolean;
}

export default function App({
  defaultRole = "admin",
  startOnLoginScreen = true,
}: AppProps) {
  const [sessionChecking, setSessionChecking] = useState(startOnLoginScreen);
  const [isLoggedIn, setIsLoggedIn] = useState(!startOnLoginScreen);
  const [userId, setUserId] = useState<string>("");
  const [userRole, setUserRole] = useState<Role>(defaultRole);
  const [userRoleName, setUserRoleName] = useState<string>("");
  const [userName, setUserName] = useState(defaultUserInfo[defaultRole].name);
  const [userEmail, setUserEmail] = useState(
    defaultUserInfo[defaultRole].email,
  );
  const [userPhone, setUserPhone] = useState("09171234567");
  const [userDepartment, setUserDepartment] = useState(
    "Office of Student Affairs and Services (OSAS)",
  );
  const [loggedInStudentId, setLoggedInStudentId] = useState("1");
  const [activeScreen, setActiveScreen] = useState<Screen>(
    defaultRole === "student" ? "my-violations" : "dashboard",
  );
  const [selectedStudentId, setSelectedStudentId] = useState("1");
  const [entryStudentId, setEntryStudentId] = useState<string | undefined>(
    undefined,
  );
  const [students, setStudents] = useState<Student[]>([]);
  const [records, setRecords] = useState<Violation[]>([]);
  const [appeals, setAppeals] = useState<Appeal[]>([]);
  const [incidents, setIncidents] = useState<IncidentReport[]>([]);
  const [offenses, setOffenses] = useState<Offense[]>([]);
  const [sanctions, setSanctions] = useState<Sanction[]>([]);
  const [users, setUsers] = useState<SystemUser[]>([]);
  const [roles, setRoles] = useState<SystemRole[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);

  const applyBootstrap = (payload: BootstrapPayload) => {
    setStudents(payload.students ?? []);
    setRecords(payload.violations ?? []);
    setAppeals(payload.appeals ?? []);
    setIncidents(payload.incidents ?? []);
    setOffenses(payload.offenses ?? []);
    setSanctions(payload.sanctions ?? []);
    setUsers(payload.users ?? []);
    setRoles(payload.roles ?? []);
    setLogs(payload.logs ?? []);
  };

  // Restore authenticated HTTP-only session from MySQL on mount
  useEffect(() => {
    let active = true;

    if (startOnLoginScreen) {
      api
        .getMe()
        .then((res) => {
          if (!active) return;
          setUserId(res.user.id);
          setUserRole(res.user.role);
          setUserRoleName(res.user.roleName || "");
          setUserName(res.user.name);
          setUserEmail(res.user.email);
          setLoggedInStudentId(res.user.studentId || "");
          setUserPhone(res.user.phone || "09171234567");
          setUserDepartment(
            res.user.department ||
              "Office of Student Affairs and Services (OSAS)",
          );
          applyBootstrap(res.bootstrap);
          setIsLoggedIn(true);
          setActiveScreen(
            res.user.role === "student" ? "my-violations" : "dashboard",
          );
        })
        .catch(() => {
          // Not authenticated — stay on login screen without pre-fetching sensitive data
        })
        .finally(() => {
          if (active) setSessionChecking(false);
        });
    } else {
      setSessionChecking(false);
    }

    return () => {
      active = false;
    };
  }, [startOnLoginScreen]);

  // Live sync: refresh latest DB data on screen switch, tab refocus, and periodic interval
  useEffect(() => {
    if (!isLoggedIn) return;
    let active = true;
    const refreshFromServer = () => {
      if (document.visibilityState === "hidden") return;
      api
        .getBootstrap()
        .then((payload) => {
          if (active) applyBootstrap(payload);
        })
        .catch(() => {});
    };

    refreshFromServer();
    const onFocus = () => refreshFromServer();
    const onVisibility = () => {
      if (document.visibilityState === "visible") refreshFromServer();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    const timer = window.setInterval(refreshFromServer, 15000);

    return () => {
      active = false;
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearInterval(timer);
    };
  }, [isLoggedIn, activeScreen]);

  const allowedScreens = useMemo<Screen[]>(() => {
    const activeRoleObj =
      (userRoleName &&
        roles.find(
          (r) => r.name.toLowerCase() === userRoleName.toLowerCase(),
        )) ||
      roles.find((r) => {
        const label = r.name.toLowerCase();
        if (userRole === "admin") return label.includes("admin");
        if (userRole === "student") return label.includes("student");
        return label.includes("discipline") || label.includes("officer");
      });

    if (!activeRoleObj) {
      return roleAccess[userRole];
    }
    if (!activeRoleObj.isActive) {
      return ["profile", "access-denied"];
    }
    const screens = new Set<Screen>(["profile", "access-denied"]);
    for (const perm of activeRoleObj.permissions) {
      for (const s of permissionScreenMap[perm] ?? []) {
        screens.add(s);
      }
    }
    return [...screens];
  }, [roles, userRole, userRoleName]);

  const navigate = (screen: Screen, studentId?: string) => {
    if (!allowedScreens.includes(screen)) {
      setActiveScreen("access-denied");
      return;
    }
    if (studentId) setSelectedStudentId(studentId);
    if (screen === "violation-entry") {
      setEntryStudentId(studentId);
    } else {
      setEntryStudentId(undefined);
    }
    setActiveScreen(screen);
  };

  const handleLogin = (
    role: Role,
    name: string,
    email: string,
    authUser?: AuthUser,
    bootstrap?: BootstrapPayload,
  ) => {
    setUserRole(role);
    setUserRoleName(authUser?.roleName || "");
    setUserName(name);
    setUserEmail(email);
    if (authUser) {
      setUserId(authUser.id);
      setLoggedInStudentId(authUser.studentId || "");
      setUserPhone(authUser.phone || "09171234567");
      setUserDepartment(
        authUser.department || "Office of Student Affairs and Services (OSAS)",
      );
    }
    if (bootstrap) {
      applyBootstrap(bootstrap);
    }
    setIsLoggedIn(true);
    setActiveScreen(role === "student" ? "my-violations" : "dashboard");
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // Clear local state regardless
    }
    setIsLoggedIn(false);
    setUserId("");
    setUserRoleName("");
    setLoggedInStudentId("1");
    setSelectedStudentId("1");
    setEntryStudentId(undefined);
    setUserPhone("09171234567");
    setUserDepartment("Office of Student Affairs and Services (OSAS)");
    setActiveScreen("dashboard");
  };

  const handleApiError = (err: unknown, fallbackMsg: string) => {
    toast.error(err instanceof Error ? err.message : fallbackMsg);
    api.getBootstrap().then(applyBootstrap).catch(() => {});
  };

  const createViolation = async (newRecords: Violation | Violation[]) => {
    const items = Array.isArray(newRecords) ? newRecords : [newRecords];
    try {
      const payload =
        items.length > 1
          ? await api.saveViolations(items, userName)
          : await api.saveViolation(items[0], userName);
      applyBootstrap(payload);
    } catch (err) {
      handleApiError(err, "Failed to save violation.");
      throw err;
    }
  };

  const updateViolation = async (updated: Violation) => {
    try {
      const payload = await api.saveViolation(updated, userName);
      applyBootstrap(payload);
    } catch (err) {
      handleApiError(err, "Failed to update violation.");
      throw err;
    }
  };

  const createAppeal = async (appeal: Appeal) => {
    try {
      const payload = await api.saveAppeal(appeal, userName);
      applyBootstrap(payload);
    } catch (err) {
      handleApiError(err, "Failed to submit appeal.");
      throw err;
    }
  };

  const updateAppeal = async (updated: Appeal, modifiedSanction?: string) => {
    try {
      const payload = await api.saveAppeal(updated, userName, modifiedSanction);
      applyBootstrap(payload);
    } catch (err) {
      handleApiError(err, "Failed to update appeal.");
      throw err;
    }
  };

  const saveStudent = async (
    student: Student,
    createPortalAccount = false,
  ) => {
    try {
      const payload = await api.saveStudent(student, createPortalAccount);
      applyBootstrap(payload);
    } catch (err) {
      handleApiError(err, "Failed to save student record.");
      throw err;
    }
  };

  const importStudents = async (list: Student[]) => {
    try {
      const res = await api.importStudents(list);
      applyBootstrap(res.bootstrap);
      return res.summary;
    } catch (err) {
      handleApiError(err, "Failed to import students.");
      throw err;
    }
  };

  const deleteStudent = async (id: string) => {
    try {
      const payload = await api.deleteStudent(id);
      applyBootstrap(payload);
    } catch (err) {
      handleApiError(err, "Failed to delete student.");
      throw err;
    }
  };

  const saveIncident = async (incident: IncidentReport) => {
    try {
      const payload = await api.saveIncident(incident);
      applyBootstrap(payload);
    } catch (err) {
      handleApiError(err, "Failed to save incident report.");
      throw err;
    }
  };

  const convertIncident = async (data: {
    incidentId: string;
    studentId: string;
    offenseIds: string[];
    resolutionNotes?: string;
  }) => {
    try {
      const res = await api.convertIncident(data);
      applyBootstrap(res.bootstrap);
      return res.createdViolationIds;
    } catch (err) {
      handleApiError(err, "Failed to convert incident report.");
      throw err;
    }
  };

  const saveOffense = async (offense: Offense) => {
    try {
      const payload = await api.saveOffense(offense, userName);
      applyBootstrap(payload);
    } catch (err) {
      handleApiError(err, "Failed to save offense.");
      throw err;
    }
  };

  const deleteOffense = async (id: string) => {
    try {
      const payload = await api.deleteOffense(id, userName);
      applyBootstrap(payload);
    } catch (err) {
      handleApiError(err, "Failed to delete offense.");
      throw err;
    }
  };

  const saveSanction = async (sanction: Sanction) => {
    try {
      const payload = await api.saveSanction(sanction, userName);
      applyBootstrap(payload);
    } catch (err) {
      handleApiError(err, "Failed to save sanction.");
      throw err;
    }
  };

  const deleteSanction = async (id: string) => {
    try {
      const payload = await api.deleteSanction(id, userName);
      applyBootstrap(payload);
    } catch (err) {
      handleApiError(err, "Failed to delete sanction.");
      throw err;
    }
  };

  const saveUser = async (user: SystemUser) => {
    try {
      const payload = await api.saveUser(user, userName);
      applyBootstrap(payload);
      // Keep active session header/state in sync if the user edited their own account
      if (
        (userId && user.id === userId) ||
        user.email.toLowerCase() === userEmail.toLowerCase()
      ) {
        setUserName(user.name);
        setUserEmail(user.email);
        setUserRoleName(user.role);
        setUserRole(mapRoleLabelToRoleKey(user.role));
        if (user.phone) setUserPhone(user.phone);
        if (user.department) setUserDepartment(user.department);
      }
    } catch (err) {
      handleApiError(err, "Failed to save user.");
      throw err;
    }
  };

  const deleteUser = async (id: string) => {
    try {
      const payload = await api.deleteUser(id, userName);
      applyBootstrap(payload);
    } catch (err) {
      handleApiError(err, "Failed to delete user.");
      throw err;
    }
  };

  const saveRole = async (role: SystemRole) => {
    const previous = roles.find((r) => r.id === role.id);
    try {
      const payload = await api.saveRole(role, userName);
      applyBootstrap(payload);
      if (
        previous &&
        previous.name.toLowerCase() !== role.name.trim().toLowerCase() &&
        userRoleName.toLowerCase() === previous.name.toLowerCase()
      ) {
        setUserRoleName(role.name.trim());
      }
    } catch (err) {
      handleApiError(err, "Failed to save role.");
      throw err;
    }
  };

  const deleteRole = async (id: string) => {
    try {
      const payload = await api.deleteRole(id, userName);
      applyBootstrap(payload);
    } catch (err) {
      handleApiError(err, "Failed to delete role.");
      throw err;
    }
  };

  const handleLogActivity = async (
    action: string,
    type: ActivityLog["type"] = "violation",
  ) => {
    try {
      const payload = await api.addLog(userName, action, type);
      applyBootstrap(payload);
    } catch (err) {
      handleApiError(err, "Failed to record activity log.");
      throw err;
    }
  };

  const handleUpdateProfile = async (updates: {
    name: string;
    email: string;
    phone: string;
    department: string;
  }) => {
    const res = await api.updateProfile(userEmail, updates);
    setUserName(res.user?.name ?? updates.name);
    setUserEmail(res.user?.email ?? updates.email);
    setUserPhone(res.user?.phone ?? updates.phone);
    setUserDepartment(res.user?.department ?? updates.department);
    if (res.bootstrap) {
      applyBootstrap(res.bootstrap);
    } else if (res.students) {
      applyBootstrap(res as BootstrapPayload);
    }
  };

  const handleChangePassword = async (
    oldPassword: string,
    newPassword: string,
  ) => {
    const response = await api.changePassword(
      userEmail,
      oldPassword,
      newPassword,
    );
    applyBootstrap(response.bootstrap);
  };

  const lazyFallback = (
    <div className="flex min-h-[280px] items-center justify-center">
      <div className="flex items-center gap-2.5 rounded-xl border border-gray-200 bg-white px-5 py-3 text-xs font-medium text-slate-600 shadow-2xs">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#0e7a3a] border-t-transparent" />
        Loading module...
      </div>
    </div>
  );

  const renderScreen = () => {
    switch (activeScreen) {
      case "violation-entry":
        return (
          <ViolationEntry
            initialStudentId={entryStudentId}
            navigate={navigate}
            offenses={offenses}
            onCreate={createViolation}
            recorderName={userName}
            records={records}
            students={students}
          />
        );
      case "violation-records":
        return (
          <ViolationRecords
            appeals={appeals}
            navigate={navigate}
            onUpdate={updateViolation}
            records={records}
          />
        );
      case "violator-profile":
        return (
          <ViolatorProfile
            appeals={appeals}
            navigate={navigate}
            onLogActivity={handleLogActivity}
            onUpdate={updateViolation}
            records={records}
            sanctions={sanctions}
            studentId={selectedStudentId}
            students={students}
            verifierName={userName}
          />
        );
      case "students":
        return (
          <Suspense fallback={lazyFallback}>
            <StudentsManagement
              appeals={appeals}
              navigate={navigate}
              onDeleteStudent={deleteStudent}
              onImportStudents={importStudents}
              onSaveStudent={saveStudent}
              records={records}
              students={students}
            />
          </Suspense>
        );
      case "incidents":
        return (
          <Suspense fallback={lazyFallback}>
            <IncidentReports
              appeals={appeals}
              incidents={incidents}
              navigate={navigate}
              offenses={offenses}
              onConvertIncident={convertIncident}
              onSaveIncident={saveIncident}
              records={records}
              reviewerName={userName}
              students={students}
            />
          </Suspense>
        );
      case "offenses":
        return (
          <Offenses
            offenses={offenses}
            onDeleteOffense={deleteOffense}
            onSaveOffense={saveOffense}
          />
        );
      case "sanctions":
        return (
          <Sanctions
            onDeleteSanction={deleteSanction}
            onSaveSanction={saveSanction}
            sanctions={sanctions}
          />
        );
      case "reports":
        return (
          <Suspense fallback={lazyFallback}>
            <Reports
              appeals={appeals}
              navigate={navigate}
              records={records}
              students={students}
            />
          </Suspense>
        );
      case "appeals":
        return (
          <AppealsManagement
            appeals={appeals}
            navigate={navigate}
            onUpdate={updateAppeal}
            onUpdateViolation={updateViolation}
            records={records}
            sanctions={sanctions}
            students={students}
            verifierName={userName}
          />
        );
      case "my-violations":
      case "student-violation-detail":
        return (
          <StudentPortal
            appeals={appeals}
            incidents={incidents}
            navigate={navigate}
            offenses={offenses}
            onCreateAppeal={createAppeal}
            onCreateIncident={saveIncident}
            records={records}
            studentId={loggedInStudentId}
            students={students}
          />
        );
      case "users":
        return (
          <UsersManagement
            currentUserEmail={userEmail}
            logs={logs}
            onDeleteUser={deleteUser}
            onSaveUser={saveUser}
            roles={roles}
            users={users}
          />
        );
      case "roles":
        return (
          <SystemRoles
            onDeleteRole={deleteRole}
            onSaveRole={saveRole}
            roles={roles}
            users={users}
          />
        );
      case "profile":
        return (
          <MyProfile
            logs={logs}
            onChangePassword={handleChangePassword}
            onUpdateProfile={handleUpdateProfile}
            userDepartment={userDepartment}
            userEmail={userEmail}
            userName={userName}
            userPhone={userPhone}
            userRole={userRole}
          />
        );
      case "policies":
        return (
          <Suspense fallback={lazyFallback}>
            <DisciplinaryPolicies offenses={offenses} />
          </Suspense>
        );
      case "access-denied":
        return (
          <AccessDenied
            homeScreen={userRole === "student" ? "my-violations" : "dashboard"}
            navigate={navigate}
          />
        );
      default:
        return (
          <Dashboard
            appeals={appeals}
            navigate={navigate}
            records={records}
            students={students}
          />
        );
    }
  };

  if (sessionChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4f5f7]">
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-gray-200 bg-white px-8 py-6 shadow-sm">
          <span className="h-6 w-6 animate-spin rounded-full border-2 border-[#0e7a3a] border-t-transparent" />
          <p className="text-xs font-medium text-slate-600">
            Restoring CHMSU SVMS session...
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      <Toaster position="top-right" richColors />
      {!isLoggedIn ? (
        <LoginScreen onLogin={handleLogin} />
      ) : (
        <Layout
          activeScreen={activeScreen}
          allowedScreens={allowedScreens}
          appeals={appeals}
          incidents={incidents}
          loggedInStudentId={loggedInStudentId}
          onLogout={handleLogout}
          records={records}
          setActiveScreen={(screen, studentId) => navigate(screen, studentId)}
          students={students}
          userEmail={userEmail}
          userName={userName}
          userRole={userRole}
        >
          {renderScreen()}
        </Layout>
      )}
    </>
  );
}
