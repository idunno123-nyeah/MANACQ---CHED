import { useMemo, useState } from "react";
import {
  BookOpen,
  Download,
  FileText,
  Scale,
  Search,
  ShieldCheck,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import {
  getResponsibleAuthority,
  type Offense,
  type OffenseNature,
} from "./mock-data";

const authorityMatrix: {
  type: OffenseNature;
  minor: string;
  major: string;
  definition: string;
}[] = [
  {
    type: "Personal",
    minor: "Discipline Officer (DO), OSAS Director",
    major: "Student Grievance and Discipline Tribunal (SGDT)",
    definition:
      "Detrimental or destructive acts such as bullying, teasing, harassing, fighting, or other similar actions committed against another student, teacher, or any other HEI personnel.",
  },
  {
    type: "Academic",
    minor: "Classroom Teacher, Program Chairperson",
    major: "College Dean, Vice President for Academic Affairs",
    definition:
      "Specific academic infractions such as cheating, plagiarism, falsifying records, forgery, or conspiracy.",
  },
  {
    type: "Administrative",
    minor: "Discipline Officer (DO)",
    major:
      "SGDT, Executive Director, Vice President for Administration or Vice President for Academic Affairs",
    definition:
      "College/administrative offenses involving culpable unlawful acts or omissions violating the code of conduct intentionally or through negligence ensuing harmful consequences.",
  },
];

const locusRoles = [
  {
    title: "The Teachers",
    body: "In charge of planning, organizing, and monitoring matters relating to student classroom discipline. Responsible for enforcing and implementing school policies on discipline and recommending disciplinary action in coordination with the Program Chairperson.",
  },
  {
    title: "The Program Chairpersons",
    body: "Conducts the preliminary investigation, recommends re-trial of the case, and subsequently refers the matter to the College Dean.",
  },
  {
    title: "The College Dean / Executive Directors",
    body: "Vested with the principal responsibility for the code of conduct of the administration. They may investigate and act on allegations of violations and make the formal determination of the level, type, and gravity or seriousness of an offense in coordination with the Director for Student Affairs and Services.",
  },
  {
    title: "The Director for Student Affairs and Services (OSAS)",
    body: "Represents the Administration in the management and implementation of disciplinary sanctions. Acts as Secretary-General of the governing body on student behavioral problems, while preserving the student's right to appeal sanctions to the Board of Trustees.",
  },
  {
    title: "The Discipline Officer (DO)",
    body: "Implementing personnel of the Office of Student Affairs and Services (OSAS) and primary representative of the Director. Authorized to impose immediate reprimand or penalty for slight offenses, facilitates preliminary hearings of student disciplinary cases, provides accurate documentation, and reports directly to the Campus Executive Director.",
  },
  {
    title: "Student Grievance and Discipline Tribunal (SGDT)",
    body: "Composed of the President of the local SSG and Vice President of the FSG (or their representatives), President of the local Faculty Association (or representative), one representative from the Administration appointed by the University President, the OSAS Director, and the Discipline Officer from another campus. The presiding officer and secretary are elected among SGDT members.",
  },
];

const sgdtHearingRules = [
  "4.1 The respondent(s) and complainant(s) shall be given reasonable access to the case file retained in OSAS.",
  "4.2 Each member of the SGDT shall be given copies of the necessary documents for the hearing.",
  "4.3 The hearing shall be closed to the public, other than the advisor (if any) designated by the respondent(s) and complainant(s).",
  "4.4 The secretary shall record all proceedings and decisions made.",
  "4.5 Both parties may speak for themselves and present their evidence(s) and witnesses.",
  "4.6 Witnesses shall be asked to affirm that their testimony is truthful and may be subject to charges for providing false information.",
  "4.7 The hearing shall be attended only by SGDT members and both parties (complainant/s, respondent/s) and their representatives.",
  "4.8 The SGDT shall submit a written summary of its findings and applicable sanctions to OSAS, the Dean, Executive Director, and Administration.",
  "4.9 Notification of violations, penalties, and remedies shall be sent as directed by OSAS and the Hearing Panel to implement remedies and provide counseling assistance.",
  "4.10 Confidentiality of the case shall be strictly maintained following the Code of Student Conduct.",
];

export function DisciplinaryPolicies({
  offenses = [],
}: {
  offenses?: Offense[];
}) {
  const [activeTab, setActiveTab] = useState<
    "offenses" | "procedures" | "authority"
  >("offenses");
  const [search, setSearch] = useState("");
  const [levelFilter, setLevelFilter] = useState<"all" | "Minor" | "Major">(
    "all",
  );

  const filteredOffenses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return offenses.filter((o) => {
      const matchLevel = levelFilter === "all" || o.category === levelFilter;
      const matchSearch =
        !q ||
        o.name.toLowerCase().includes(q) ||
        String(o.handbookNo || "").includes(q) ||
        (o.nature || "").toLowerCase().includes(q);
      return matchLevel && matchSearch;
    });
  }, [offenses, search, levelFilter]);

  const minorOffenses = filteredOffenses.filter((o) => o.category === "Minor");
  const majorOffenses = filteredOffenses.filter((o) => o.category === "Major");

  const downloadHandbook = () => {
    const lines = [
      "CARLOS HILADO MEMORIAL STATE UNIVERSITY — TALISAY (MAIN) CAMPUS",
      "SCHOOL DISCIPLINARY MEASURES, OFFENSES AND PENALTIES",
      "Office of Student Affairs and Services (OSAS)",
      "",
      "GENERAL SANCTIONS & PENALTY LEGEND:",
      "1. Verbal warning or written reprimand with community service (1st Offense — Minor)",
      "2. Suspension: 2 days (Minor 2nd Offense) / 5 days (Major Offense), not to exceed 20% of prescribed school days",
      "3. Dismissal or expulsion (3rd Offense — Major), subject to CHED approval",
      "Note: A fine may be imposed depending on the kind of offense committed. Minor offenses may lead to a major offense.",
      "",
      "A. MINOR OFFENSES (Items 1–18):",
      ...offenses
        .filter((o) => o.category === "Minor")
        .map((o) => `${o.handbookNo ?? "—"}. [${o.nature ?? "Administrative"}] ${o.name}`),
      "",
      "B. MAJOR / SERIOUS OFFENSES (Items 19–49):",
      ...offenses
        .filter((o) => o.category === "Major")
        .map((o) => `${o.handbookNo ?? "—"}. [${o.nature ?? "Administrative"}] ${o.name}`),
      "",
      "I. SETTLEMENT OF COMPLAINTS & GRIEVANCES:",
      "- Informal Complaint: Filed to OSAS via Discipline Officer (DO); notification within 3 working days; meeting & amicable resolution or elevation to SGDT within 10 school days.",
      "- Official Grievance: Filed after 5 days if unresolved; Preliminary Inquiry within 5 days; Written Notice of specific charges within 2 days; SGDT Hearing; Appeal within 48 hours of SGDT decision on grounds of (a) due process, (b) abuse of discretion, (c) additional evidence, or (d) additional witness/es.",
    ];
    const blob = new Blob([lines.join("\n")], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "CHMSU-Disciplinary-Measures-Offenses-and-Penalties.txt";
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Official CHMSU Handbook summary downloaded.");
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <section className="rounded-2xl bg-gradient-to-r from-[var(--chmsu-green-dark)] to-[var(--chmsu-green)] p-6 text-white">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <img
              alt="CHMSU Seal"
              className="h-14 w-14 shrink-0 rounded-full bg-white/10 p-0.5 shadow-lg ring-2 ring-[var(--chmsu-gold)]/50"
              src="/chmsu-logo.png"
            />
            <div>
              <h2 className="text-xl font-black">
                School Disciplinary Measures, Offenses and Penalties
              </h2>
              <p className="mt-0.5 text-sm text-[var(--chmsu-gold-light)]">
                Official CHMSU Student Handbook — Office of Student Affairs and
                Services (OSAS)
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="rounded-lg border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold">
                  18 Minor Offenses (#1–18)
                </span>
                <span className="rounded-lg border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold">
                  31 Major Offenses (#19–49)
                </span>
                <span className="rounded-lg border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold">
                  SGDT &amp; 48-Hour Appeal Rules
                </span>
              </div>
            </div>
          </div>
          <button
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
            onClick={downloadHandbook}
            type="button"
          >
            <Download size={14} /> Download Handbook
          </button>
        </div>
      </section>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          {
            id: "offenses" as const,
            label: "Offenses & Penalty Legend (1–49)",
            icon: BookOpen,
          },
          {
            id: "procedures" as const,
            label: "Complaints, Grievances & SGDT",
            icon: Scale,
          },
          {
            id: "authority" as const,
            label: "Locus of Responsibility",
            icon: Users,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              className={`btn-press flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition-smooth ${
                active
                  ? "bg-[var(--chmsu-green)] text-white shadow-sm"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              type="button"
            >
              <Icon size={15} /> {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === "offenses" && (
        <div className="animate-screen space-y-5" key="offenses">
          {/* General Sanctions & Penalty Legend (Page 2) */}
          <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-2xs">
            <h3 className="text-sm font-bold text-slate-900">
              General Sanctions &amp; Frequency of Occurrence Penalty Legend
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Students assume and accept full responsibility for their behavior
              on or off-campus. Sanctions are imposed to provide guidance,
              maintain order, and prevent repetition. A fine may also be imposed
              depending on the kind of offense committed.
            </p>

            <div className="mt-4 overflow-x-auto rounded-xl border border-gray-200">
              <table className="w-full min-w-[560px] text-xs">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50 text-left font-bold text-slate-700">
                    <th className="px-4 py-2.5">Frequency of Occurrence</th>
                    <th className="px-4 py-2.5">Offense Level</th>
                    <th className="px-4 py-2.5">Prescribed Penalty</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  <tr>
                    <td className="px-4 py-3 font-semibold text-slate-800">
                      1st Offense
                    </td>
                    <td className="px-4 py-3">
                      <span className="badge-minor rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
                        Minor Offense
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      Verbal warning / written reprimand with community service
                      (becomes part of the student&apos;s official record)
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-semibold text-slate-800">
                      2nd Offense
                    </td>
                    <td className="px-4 py-3">
                      <span className="badge-minor rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
                        Minor
                      </span>{" "}
                      /{" "}
                      <span className="badge-major rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
                        Major
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      Suspension: <strong>2 days (Minor)</strong> ·{" "}
                      <strong>5 days (Major)</strong> — not to exceed 20% of
                      the prescribed school days, recorded in the student&apos;s
                      file
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-semibold text-slate-800">
                      3rd Offense
                    </td>
                    <td className="px-4 py-3">
                      <span className="badge-major rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
                        Major Offense
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      <strong>Dismissal / Expulsion</strong> — extreme
                      administrative sanction debarring the student from public
                      and private schools (requires <strong>CHED approval</strong>)
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="mt-2.5 text-[11px] italic text-amber-800">
              Note: A Minor offense may lead to a Major offense upon repeated
              commission.
            </p>
          </section>

          {/* Search & Level Filter */}
          <section className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-2xs sm:flex-row">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                size={15}
              />
              <input
                className="field pl-9"
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search any of the 49 official offenses by number, keyword, or nature..."
                value={search}
              />
            </div>
            <div className="flex gap-1.5">
              {(["all", "Minor", "Major"] as const).map((lvl) => (
                <button
                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                    levelFilter === lvl
                      ? "bg-[#0e7a3a] text-white"
                      : "bg-gray-100 text-slate-600 hover:bg-gray-200"
                  }`}
                  key={lvl}
                  onClick={() => setLevelFilter(lvl)}
                  type="button"
                >
                  {lvl === "all" ? "All (49)" : `${lvl} Only`}
                </button>
              ))}
            </div>
          </section>

          {/* A. Minor Offenses (1-18) */}
          {minorOffenses.length > 0 && (
            <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xs">
              <div className="border-b border-gray-200 bg-amber-50/60 px-5 py-3.5">
                <h3 className="text-sm font-bold text-slate-900">
                  A. Minor Offenses (Items 1–18)
                </h3>
                <p className="mt-0.5 text-xs text-slate-600">
                  Acts contrary to the Handbook or acts that may not result in
                  physical injury or damage to property but are inherently
                  disruptive.
                </p>
              </div>
              <div className="divide-y divide-gray-100">
                {minorOffenses.map((o) => (
                  <div
                    className="flex flex-col justify-between gap-2 px-5 py-3 text-xs sm:flex-row sm:items-center"
                    key={o.id}
                  >
                    <div className="flex items-start gap-2.5">
                      <span className="mt-0.5 shrink-0 rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[11px] font-bold text-amber-900">
                        #{o.handbookNo}
                      </span>
                      <span className="font-medium text-slate-800">
                        {o.name}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 pl-8 sm:pl-0">
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        {o.nature}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {getResponsibleAuthority(
                          o.nature || "Administrative",
                          "Minor",
                        )}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* B. Major Offenses (19-49) */}
          {majorOffenses.length > 0 && (
            <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xs">
              <div className="border-b border-gray-200 bg-red-50/60 px-5 py-3.5">
                <h3 className="text-sm font-bold text-slate-900">
                  B. Major / Serious Offenses (Items 19–49)
                </h3>
                <p className="mt-0.5 text-xs text-slate-600">
                  Acts by word or deed involving willful disregard of school
                  rules resulting in physical or material injury, or acts that
                  degrade or debase the dignity of members of the university
                  community (committed inside or outside the campus).
                </p>
              </div>
              <div className="divide-y divide-gray-100">
                {majorOffenses.map((o) => (
                  <div
                    className="flex flex-col justify-between gap-2 px-5 py-3 text-xs sm:flex-row sm:items-center"
                    key={o.id}
                  >
                    <div className="flex items-start gap-2.5">
                      <span className="mt-0.5 shrink-0 rounded bg-red-100 px-1.5 py-0.5 font-mono text-[11px] font-bold text-red-800">
                        #{o.handbookNo}
                      </span>
                      <span className="font-medium text-slate-800">
                        {o.name}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 pl-8 sm:pl-0">
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        {o.nature}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {getResponsibleAuthority(
                          o.nature || "Personal",
                          "Major",
                        )}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {activeTab === "procedures" && (
        <div className="animate-screen space-y-5" key="procedures">
          <section className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 text-xs text-slate-700">
            <p className="flex items-center gap-2 font-bold text-[#0e7a3a]">
              <ShieldCheck size={16} /> Due Process &amp; Restorative Principle
            </p>
            <p className="mt-1.5 leading-relaxed">
              To the greatest extent, all concerned shall seek remedies through{" "}
              <strong>counseling, arbitration, and amicable settlement</strong>{" "}
              of conflicts. The ultimate aim is the restoration of impaired
              human dignity and, where necessary, restoration of material
              damages. Sanctions are meted out sparingly, considering the
              capacity to learn from mistakes.
            </p>
          </section>

          {/* A. Informal Complaint */}
          <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-2xs">
            <h3 className="text-sm font-bold text-slate-900">
              I-A. Informal Complaint Settlement Procedure
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              An informal claim by an aggrieved student, group of students, or
              school personnel regarding alleged improper, unfair, arbitrary, or
              discriminatory treatment.
            </p>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[
                {
                  step: "1. Filing",
                  desc: "Filed to OSAS through the Discipline Officer (DO), reflecting: (a) complainant name, course, year; (b) nature of complaint; (c) narration of incident & facts; (d) remedy sought; and (e) complainant signature.",
                },
                {
                  step: "2. Notification (Within 3 Working Days)",
                  desc: "Concerned parties (complainant/s and respondent/s) and appropriate authorities are notified by OSAS through the DO for a meeting within three (3) working days.",
                },
                {
                  step: "3. Meeting & Mediation",
                  desc: "OSAS arranges a meeting with the concerned parties and appropriate individual(s) to discuss the concern and desired remedy to resolve the issue promptly.",
                },
                {
                  step: "4. Resolution / Elevation (Max 10 School Days)",
                  desc: "If resolved, a promissory/agreement is signed between parties, the OSAS Director, and the DO. If unresolved, it is elevated to the Student Grievance and Discipline Tribunal (SGDT) no later than ten (10) school days.",
                },
              ].map((item) => (
                <div
                  className="rounded-xl border border-gray-200 bg-gray-50/70 p-4 text-xs"
                  key={item.step}
                >
                  <p className="font-bold text-[#0e7a3a]">{item.step}</p>
                  <p className="mt-1.5 leading-relaxed text-slate-600">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* B. Official Grievance & SGDT */}
          <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-2xs">
            <h3 className="text-sm font-bold text-slate-900">
              I-B. Official Grievance, SGDT Hearing &amp; 48-Hour Appeal
            </h3>
            <div className="mt-4 space-y-3 text-xs">
              <div className="rounded-xl border border-gray-200 p-4">
                <p className="font-bold text-slate-900">
                  1. Official Grievance Filing (After 5 Days)
                </p>
                <p className="mt-1 leading-relaxed text-slate-600">
                  When an informal complaint remains unresolved after a minimum
                  of five (5) days, an official written grievance is filed with
                  OSAS (furnished to the Dean, Executive Director, and VP for
                  Administration or Academic Affairs) stating the nature, facts,
                  relief requested, and witness statements.
                </p>
              </div>
              <div className="rounded-xl border border-gray-200 p-4">
                <p className="font-bold text-slate-900">
                  2. Initial Assessment / Preliminary Inquiry (Within 5 Days)
                </p>
                <p className="mt-1 leading-relaxed text-slate-600">
                  OSAS through the DO conducts fact-finding and interviews the
                  complainant and involved parties within five (5) days, and may
                  appoint an investigating officer if further inquiry is needed.
                </p>
              </div>
              <div className="rounded-xl border border-gray-200 p-4">
                <p className="font-bold text-slate-900">
                  3. Written Notice of Charges (Within 2 Days)
                </p>
                <p className="mt-1 leading-relaxed text-slate-600">
                  The OSAS Director issues written notice of the hearing date,
                  time, and place to involved parties and SGDT members.
                  Respondents must be properly informed of specific charges
                  within two (2) days upon receipt of the complaint.
                </p>
              </div>
              <div className="rounded-xl border border-gray-200 p-4">
                <p className="font-bold text-slate-900">
                  4. SGDT Disciplinary Hearing Guidelines (4.1–4.10)
                </p>
                <ul className="mt-2 space-y-1.5 text-slate-600">
                  {sgdtHearingRules.map((rule) => (
                    <li key={rule}>{rule}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
                <p className="font-bold text-amber-900">
                  5. Appeal Procedure (Strict 48-Hour Filing Window)
                </p>
                <p className="mt-1 leading-relaxed text-amber-900/90">
                  Any appeal from the decision of the SGDT must be filed within{" "}
                  <strong>forty-eight (48) hours</strong> from the date the
                  decision is made and elevated to the Administration Office
                  (and Legal Office / University President if not settled
                  amicably). Official grounds for appeal are strictly:
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {[
                    "(a) Due process",
                    "(b) Abuse of discretion",
                    "(c) Additional evidence",
                    "(d) Additional witness/es",
                  ].map((g) => (
                    <span
                      className="rounded-full border border-amber-300 bg-white px-3 py-0.5 text-[11px] font-semibold text-amber-900"
                      key={g}
                    >
                      {g}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {activeTab === "authority" && (
        <div className="animate-screen space-y-5" key="authority">
          {/* Matrix Table (Page 9) */}
          <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-2xs">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <FileText className="text-[#0e7a3a]" size={16} />
              II-A. Imposition &amp; Administration of Disciplinary Action
              Matrix
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Responsible authority based on Type of Offense and Level of
              Offense after due trial and hearing.
            </p>
            <div className="mt-4 overflow-x-auto rounded-xl border border-gray-200">
              <table className="w-full min-w-[600px] text-xs">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50 text-left font-bold text-slate-700">
                    <th className="px-4 py-3">Type of Offense</th>
                    <th className="px-4 py-3">Minor Offense Authority</th>
                    <th className="px-4 py-3">Major Offense Authority</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {authorityMatrix.map((row) => (
                    <tr key={row.type}>
                      <td className="px-4 py-3">
                        <p className="font-bold text-slate-900">{row.type}</p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {row.definition}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-700">
                        {row.minor}
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#0e7a3a]">
                        {row.major}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Locus of Responsibility Roles (Page 10) */}
          <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-2xs">
            <h3 className="text-sm font-bold text-slate-900">
              II-C. The Locus of Responsibility for Disciplinary Action
            </h3>
            <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2">
              {locusRoles.map((role) => (
                <article
                  className="rounded-xl border border-gray-200 bg-gray-50/60 p-4 text-xs"
                  key={role.title}
                >
                  <h4 className="font-bold text-[#0e7a3a]">{role.title}</h4>
                  <p className="mt-1.5 leading-relaxed text-slate-600">
                    {role.body}
                  </p>
                </article>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
