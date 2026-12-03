import { ArrowLeft, ShieldOff } from "lucide-react";
import { type Screen } from "./mock-data";

interface AccessDeniedProps {
  navigate: (screen: Screen) => void;
  homeScreen?: Screen;
}

export function AccessDenied({
  navigate,
  homeScreen = "dashboard",
}: AccessDeniedProps) {
  return (
    <section className="flex flex-col items-center justify-center py-24 text-center">
      <div className="mb-6 grid h-24 w-24 place-items-center rounded-full bg-red-100">
        <ShieldOff className="text-red-400" size={40} />
      </div>
      <h2 className="mb-2 text-2xl font-black text-slate-800">Access Denied</h2>
      <p className="mb-2 max-w-sm text-sm leading-6 text-slate-500">
        You do not have permission to access this CHMSU SVMS module. Please
        contact your system administrator if you believe this is an error.
      </p>
      <p className="mb-8 text-xs text-slate-400">Error 403 — Forbidden</p>
      <button
        className="flex items-center gap-2 rounded-xl bg-[var(--chmsu-green)] px-6 py-2.5 text-sm font-bold text-white shadow-sm transition-smooth hover:bg-[var(--chmsu-green-light)]"
        onClick={() => navigate(homeScreen)}
      >
        <ArrowLeft size={16} />{" "}
        {homeScreen === "my-violations" ? "Back to My Violations" : "Back to Dashboard"}
      </button>
    </section>
  );
}
