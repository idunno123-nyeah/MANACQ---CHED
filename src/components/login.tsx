import { useState } from "react";
import {
  AlertCircle,
  BookOpenCheck,
  Building2,
  Eye,
  EyeOff,
  Fingerprint,
  Lock,
  LogIn,
  Mail,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { api, type AuthUser, type BootstrapPayload } from "../api";
import { type Role } from "./mock-data";

interface LoginProps {
  onLogin: (
    role: Role,
    name: string,
    email: string,
    authUser?: AuthUser,
    bootstrap?: BootstrapPayload,
  ) => void;
}

export function LoginScreen({ onLogin }: LoginProps) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const isStudentIdInput = /^\d+$/.test(identifier.trim());

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsLoading(true);
    setError("");

    try {
      const response = await api.login(identifier.trim(), password);
      onLogin(
        response.user.role,
        response.user.name,
        response.user.email,
        response.user,
        response.bootstrap,
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Invalid Student ID, email, or password. Please check your CHMSU credentials and try again.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen bg-[#f3f6f8]">
      {/* Left Institutional Hero Panel */}
      <section className="relative hidden w-[46%] flex-col justify-between gap-8 overflow-y-auto bg-gradient-to-br from-[#041d0f] via-[#0b4221] to-[#062914] p-10 text-white lg:flex xl:p-12">
        {/* Decorative ambient lighting & grid */}
        <div
          className="pointer-events-none absolute inset-0 opacity-15"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.35) 1px, transparent 0)",
            backgroundSize: "28px 28px",
          }}
        />
        <div className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-emerald-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 -right-20 h-96 w-96 rounded-full bg-[var(--chmsu-gold)]/20 blur-3xl" />

        {/* University Header */}
        <div className="relative z-10 flex items-center gap-4">
          <img
            alt="Carlos Hilado Memorial State University Seal"
            className="h-14 w-14 shrink-0 rounded-full bg-white/10 p-1 shadow-2xl ring-2 ring-[var(--chmsu-gold)]/80"
            src="/chmsu-logo.png"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-brand text-xl font-bold tracking-wider text-[var(--chmsu-gold)]">
                CHMSU • SVMS
              </p>
              <span className="rounded-full border border-[var(--chmsu-gold)]/40 bg-[var(--chmsu-gold)]/15 px-2.5 py-0.5 text-[10px] font-bold text-[var(--chmsu-gold-light)]">
                Talisay Main Campus
              </span>
            </div>
            <p className="mt-0.5 text-xs font-medium text-emerald-100/85">
              Carlos Hilado Memorial State University
            </p>
          </div>
        </div>

        {/* Center Value Proposition */}
        <div className="relative z-10">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/8 px-3.5 py-1.5 text-xs font-semibold text-[var(--chmsu-gold-light)] backdrop-blur-xs">
            <Sparkles className="text-[var(--chmsu-gold)]" size={13} />
            Office of Student Affairs and Services (OSAS • Local 132)
          </div>
          <h1 className="font-brand text-4xl font-extrabold leading-[1.15] tracking-tight text-white xl:text-5xl">
            Student Violation
            <br />
            <span className="bg-gradient-to-r from-[var(--chmsu-gold-light)] via-[var(--chmsu-gold)] to-amber-400 bg-clip-text text-transparent">
              Management System
            </span>
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-emerald-100/80">
            Centralized violation records, sanction tracking, and student
            clearance management for the Talisay Main Campus.
          </p>

          {/* Institutional Pillars */}
          <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-white/6 p-3.5 backdrop-blur-xs">
              <Fingerprint className="mb-2 text-[var(--chmsu-gold)]" size={20} />
              <p className="text-xs font-bold text-white">8-Digit Student ID</p>
              <p className="mt-0.5 text-[11px] text-emerald-100/70">
                Quick student search across all 5 colleges
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/6 p-3.5 backdrop-blur-xs">
              <BookOpenCheck className="mb-2 text-emerald-300" size={20} />
              <p className="text-xs font-bold text-white">Student Handbook</p>
              <p className="mt-0.5 text-[11px] text-emerald-100/70">
                Aligned with CHMSU rules and sanctions
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/6 p-3.5 backdrop-blur-xs">
              <ShieldCheck className="mb-2 text-amber-300" size={20} />
              <p className="text-xs font-bold text-white">Clearance Tracking</p>
              <p className="mt-0.5 text-[11px] text-emerald-100/70">
                Automatic clearance status updates
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-4 text-xs text-emerald-200/70">
          <span>© 2026 Carlos Hilado Memorial State University</span>
          <span className="flex items-center gap-1">
            <Building2 size={12} /> Talisay City, Negros Occidental
          </span>
        </div>
      </section>

      {/* Right Sign-In Container */}
      <section className="flex flex-1 flex-col items-center justify-center p-6 sm:p-10">
        {/* Mobile Header */}
        <div className="mb-6 text-center lg:hidden">
          <img
            alt="CHMSU Official Seal"
            className="mx-auto mb-2.5 h-16 w-16 rounded-full shadow-lg ring-2 ring-[var(--chmsu-gold)]"
            src="/chmsu-logo.png"
          />
          <p className="font-brand text-xl font-bold text-[var(--chmsu-green)]">
            CHMSU • SVMS
          </p>
          <p className="text-xs text-slate-500">
            Talisay Main Campus • OSAS Student Discipline Unit
          </p>
        </div>

        <div className="animate-screen w-full max-w-[440px]">
          <div className="rounded-3xl border border-slate-200/90 bg-white p-7 shadow-[0_12px_40px_-12px_rgba(15,23,42,0.1)] sm:p-9">
            <div className="mb-6">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-[var(--chmsu-green)]">
                <ShieldCheck size={13} /> Institutional Portal Sign-In
              </span>
              <h2 className="mt-2.5 text-2xl font-extrabold tracking-tight text-slate-900">
                Welcome back
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Sign in with your{" "}
                <strong className="font-semibold text-slate-700">
                  Student ID
                </strong>{" "}
                or{" "}
                <strong className="font-semibold text-slate-700">
                  email address
                </strong>
                .
              </p>
            </div>

            {error && (
              <div
                aria-live="polite"
                className="mb-5 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50/90 px-4 py-3 text-xs font-medium text-red-700"
              >
                <AlertCircle className="mt-0.5 shrink-0 text-red-600" size={16} />
                <span>{error}</span>
              </div>
            )}

            <form className="space-y-4" onSubmit={handleSubmit}>
              <label className="block">
                <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600">
                  Student ID or Email
                </span>
                <div className="relative">
                  {isStudentIdInput ? (
                    <Fingerprint
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#0e7a3a]"
                      size={16}
                    />
                  ) : (
                    <Mail
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                      size={16}
                    />
                  )}
                  <input
                    autoComplete="username"
                    className="field pl-10"
                    onChange={(event) => {
                      setIdentifier(event.target.value);
                      setError("");
                    }}
                    placeholder="Enter your Student ID or email"
                    required
                    type="text"
                    value={identifier}
                  />
                </div>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600">
                  Password
                </span>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    size={16}
                  />
                  <input
                    autoComplete="current-password"
                    className="field pl-10 pr-11"
                    onChange={(event) => {
                      setPassword(event.target.value);
                      setError("");
                    }}
                    placeholder="Enter your password"
                    required
                    type={showPassword ? "text" : "password"}
                    value={password}
                  />
                  <button
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                    onClick={() => setShowPassword((current) => !current)}
                    type="button"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </label>

              <button
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[var(--chmsu-green)] to-[var(--chmsu-green-light)] py-3 text-sm font-bold text-white shadow-md shadow-emerald-900/15 transition-smooth hover:brightness-105 disabled:cursor-wait disabled:opacity-70"
                disabled={isLoading}
                type="submit"
              >
                {isLoading ? (
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                ) : (
                  <LogIn size={16} />
                )}
                {isLoading ? "Authenticating…" : "Sign In to SVMS"}
              </button>
            </form>
          </div>
        </div>
      </section>
    </main>
  );
}
