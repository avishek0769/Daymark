import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import daymarkLogo from "../assets/Daymark-logo.png";

const MonthlyChart = lazy(() => import("../components/MonthlyChart.jsx"));

const today = new Date();
const iso = (date) => {
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 10);
};
const todayKey = iso(today);
const blankRecord = (date) => ({
    date,
    focusedHours: "",
    work: "",
    attendance: "",
    reset: "",
    wakeTime: "",
    sleepTime: "",
    journal: "",
    commitments: [],
});
const loadFocusTimer = () => {
    try {
        const saved = JSON.parse(localStorage.getItem("daymark-focus-timer") || "null");
        if (!saved) return { seconds: 0, running: false, startedAt: null };
        const elapsed = saved.running && saved.startedAt ? Math.max(0, Math.floor((Date.now() - saved.startedAt) / 1000)) : 0;
        return { seconds: (Number(saved.seconds) || 0) + elapsed, running: Boolean(saved.running), startedAt: saved.running ? Date.now() : null };
    } catch {
        return { seconds: 0, running: false, startedAt: null };
    }
};
const dateLabel = (key, options = { weekday: "long", month: "long", day: "numeric" }) =>
    new Intl.DateTimeFormat("en", options).format(new Date(`${key}T12:00:00`));

async function api(path, options = {}) {
    const response = await fetch(`/api${path}`, {
        credentials: "include",
        headers: { "Content-Type": "application/json", ...(options.headers || {}) },
        ...options,
    });
    if (response.status === 204) return null;
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Something went wrong. Please try again.");
    return data;
}

function Icon({ name, size = 18 }) {
    const paths = {
        calendar: (
            <>
                <rect x="3" y="5" width="18" height="16" rx="2" />
                <path d="M16 3v4M8 3v4M3 10h18" />
            </>
        ),
        chart: (
            <>
                <path d="M4 19V5M4 19h17" />
                <path d="m7 15 4-4 3 2 5-6" />
            </>
        ),
        book: (
            <>
                <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 1 4 17.5z" />
                <path d="M4 16a2.5 2.5 0 0 1 2.5-2.5H20M8 7h7" />
            </>
        ),
        plus: (
            <>
                <path d="M12 5v14M5 12h14" />
            </>
        ),
        close: (
            <>
                <path d="m6 6 12 12M18 6 6 18" />
            </>
        ),
        arrow: (
            <>
                <path d="m9 18 6-6-6-6" />
            </>
        ),
        timer: (
            <>
                <circle cx="12" cy="13" r="8" />
                <path d="M12 9v4l2.5 1.5M9 2h6M19 5l1.5 1.5" />
            </>
        ),
        lock: (
            <>
                <rect x="4" y="10" width="16" height="11" rx="2" />
                <path d="M8 10V7a4 4 0 1 1 8 0v3" />
            </>
        ),
        chevron: (
            <>
                <path d="m7 10 5 5 5-5" />
            </>
        ),
        moon: (
            <>
                <path d="M20 14.2A8 8 0 0 1 9.8 4 8 8 0 1 0 20 14.2Z" />
            </>
        ),
        sun: (
            <>
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2m0 16v2m10-10h-2M4 12H2m17.1-7.1-1.4 1.4M6.3 17.7l-1.4 1.4m14.2 0-1.4-1.4M6.3 6.3 4.9 4.9" />
            </>
        ),
        check: (
            <>
                <path d="m5 12 4 4L19 6" />
            </>
        ),
    };
    return (
        <svg
            aria-hidden="true"
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            {paths[name]}
        </svg>
    );
}

const focusRingClass =
    "focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7ee787] focus-visible:outline-offset-[3px]";
const interactiveFocusClass = `${focusRingClass} focus-visible:rounded-[4px]`;
const baseButtonClass = `cursor-pointer disabled:cursor-not-allowed enabled:hover:brightness-[1.08] enabled:active:brightness-90 disabled:opacity-[0.48] text-inherit ${interactiveFocusClass}`;
const baseLinkClass = `cursor-pointer text-inherit no-underline hover:brightness-[1.14] active:brightness-90 ${interactiveFocusClass}`;
const actionBtnCore = `${baseButtonClass} inline-flex items-center justify-center gap-2 rounded-[6px] font-semibold transition-[background,border-color,color,transform] duration-150 motion-reduce:transition-none enabled:active:translate-y-[1px] disabled:opacity-[0.55]`;
const primaryBtnBase = `${actionBtnCore} border border-[#318541] bg-[#238636] text-white enabled:hover:bg-[#2ea043] enabled:hover:border-[#43a657]`;
const primaryBtnClass = `${primaryBtnBase} min-h-[40px] px-[14px] text-sm`;
const secondaryBtnBase = `${actionBtnCore} text-[#e6edf3] bg-[#20262e] border border-[#39414a] enabled:hover:bg-[#292f37] enabled:hover:border-[#505a65]`;
const secondaryBtnClass = `${secondaryBtnBase} min-h-[40px] px-[14px] text-sm`;
const textBtnClass = `${baseButtonClass} inline-flex gap-[5px] items-center border-0 bg-transparent text-[#9aa4af] text-sm transition-colors duration-150 motion-reduce:transition-none enabled:hover:text-[#7ee787] [&_svg]:text-current`;
const iconBtnBase = `${baseButtonClass} inline-grid place-items-center border border-[#353d46] rounded-[6px] bg-transparent text-[#9aa4af] leading-none transition-[color,background,border-color] duration-150 motion-reduce:transition-none enabled:hover:text-[#e6edf3] enabled:hover:bg-[#21262d] enabled:hover:border-[#525d68] disabled:opacity-[0.38] max-[560px]:w-[44px] max-[560px]:h-[44px]`;
const iconBtnClass = `${iconBtnBase} w-[33px] h-[33px] text-xl`;
const panelOverlineClass = "m-0 text-[#8d999f] text-sm font-semibold tracking-[0.09em]";
const sectionNoteClass = "mt-1 mb-0 text-[#9aa4af] text-sm";
const patternCardClass =
    "min-w-0 min-h-[171px] p-4 border border-[#2b323a] rounded-[8px] bg-[#12181f] max-[560px]:min-h-[168px]";
const reportPanelClass =
    "min-w-0 p-[19px] pb-4 bg-[#161b22] border border-[#2b323a] rounded-[8px] max-[760px]:p-[15px] max-[560px]:p-4";
const editedBadgeClass =
    "py-[3px] px-[6px] border border-[#4a4a38] rounded-[4px] text-[#d7c982] text-sm whitespace-nowrap";
const loaderClass =
    "w-[18px] h-[18px] border-2 border-[#38423d] border-t-[#3fb950] rounded-full animate-spin [animation-duration:0.8s] motion-reduce:[animation-duration:0.01ms] motion-reduce:[animation-iteration-count:1]";
const textareaClass =
    "w-full border border-[#39434d] rounded-[6px] bg-[#0c1117] text-[#e6edf3] outline-none transition-[border,box-shadow] duration-150 motion-reduce:transition-none min-h-[68px] py-[10px] px-[11px] resize-y text-sm leading-[1.55] placeholder:text-[#737d87] focus:border-[#4c9857] focus:shadow-[0_0_0_2px_rgba(63,185,80,0.13)] focus-visible:rounded-[4px]";
const timeInputClass =
    "w-full h-9 mt-[7px] px-2 block border border-[#39434d] rounded-[6px] bg-[#0c1117] text-[#e6edf3] text-sm [color-scheme:dark] outline-none transition-[border,box-shadow] duration-150 motion-reduce:transition-none focus:border-[#4c9857] focus:shadow-[0_0_0_2px_rgba(63,185,80,0.13)] focus-visible:rounded-[4px] max-[560px]:px-[5px]";

const HEAT_CELL_LEVELS = {
    "no-entry": "bg-transparent border-[#30363d] max-[560px]:before:border-[#30363d] max-[560px]:before:bg-transparent",
    "recorded-zero":
        "bg-[#161b22] border-[#20262d] max-[560px]:before:border-[#20262d] max-[560px]:before:bg-[#161b22]",
    1: "bg-[#0e4429] border-[#0e4429] max-[560px]:before:border-[#0e4429] max-[560px]:before:bg-[#0e4429]",
    2: "bg-[#006d32] border-[#006d32] max-[560px]:before:border-[#006d32] max-[560px]:before:bg-[#006d32]",
    3: "bg-[#26a641] border-[#26a641] max-[560px]:before:border-[#26a641] max-[560px]:before:bg-[#26a641]",
    4: "bg-[#39d353] border-[#39d353] max-[560px]:before:border-[#39d353] max-[560px]:before:bg-[#39d353]",
};

const LEGEND_CELL_LEVELS = {
    0: "bg-transparent border-[#30363d]",
    1: "bg-[#0e4429] border-[#0e4429]",
    2: "bg-[#006d32] border-[#006d32]",
    3: "bg-[#26a641] border-[#26a641]",
    4: "bg-[#39d353] border-[#39d353]",
};

function Auth({ onAuth }) {
    const [mode, setMode] = useState("register");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const submit = async (event) => {
        event.preventDefault();
        setBusy(true);
        setError("");
        try {
            const { user } = await api(`/auth/${mode}`, { method: "POST", body: JSON.stringify({ email, password }) });
            onAuth(user);
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    };
    const authInputClass =
        "w-full h-[39px] mt-[7px] px-[10px] border border-[#39434d] rounded-[6px] bg-[#0c1117] text-[#e6edf3] text-sm outline-none transition-[border,box-shadow] duration-150 motion-reduce:transition-none placeholder:text-[#737d87] focus:border-[#4c9857] focus:shadow-[0_0_0_2px_rgba(63,185,80,0.13)] focus-visible:rounded-[4px]";
    return (
        <div className="min-h-screen py-7 px-5 flex flex-col items-center justify-center bg-[#0d1117]">
            <header className="w-[min(100%,386px)] px-[29px]">
                <span className="block mb-[10px] text-[#e6edf3] text-xl font-[650] tracking-[-0.055em]">
                    daymark
                </span>
            </header>
            <main className="w-[min(100%,386px)] pt-[30px] px-[29px] pb-6 border border-[#303840] rounded-[9px] bg-[#151b22]">
                <p className="m-0 text-[#a3adaf] text-sm font-semibold tracking-[0.09em]">A PRIVATE RECORD</p>
                <h1 className="mt-[9px] mb-[7px] text-3xl leading-[1.15] font-[560] tracking-[-0.052em]">
                    {mode === "register" ? "Make room for the truth." : "Welcome back."}
                </h1>
                <p className="mt-0 mb-[23px] text-[#9aa4af] text-sm leading-[1.55]">
                    A quiet place to keep track of where your days go.
                </p>
                <form className="grid gap-[14px]" onSubmit={submit}>
                    <label className="cursor-pointer block text-[#d1d8df] text-sm font-[520]">
                        Email address
                        <input
                            className={authInputClass}
                            type="email"
                            autoComplete="email"
                            value={email}
                            onChange={(event) => setEmail(event.target.value)}
                            required
                        />
                    </label>
                    <label className="cursor-pointer block text-[#d1d8df] text-sm font-[520]">
                        Password
                        <input
                            className={authInputClass}
                            type="password"
                            autoComplete={mode === "register" ? "new-password" : "current-password"}
                            minLength={mode === "register" ? 10 : 1}
                            value={password}
                            onChange={(event) => setPassword(event.target.value)}
                            required
                        />
                        <small className="block mt-[5px] text-[#9aa4af] text-sm font-normal">
                            {mode === "register" ? "Use at least 10 characters." : "Your password stays private."}
                        </small>
                    </label>
                    {error && (
                        <p className="mt-[11px] mb-0 text-[#ff938a] text-sm" role="alert">
                            {error}
                        </p>
                    )}
                    <button className={`${primaryBtnClass} w-full mt-[2px]`} type="submit" disabled={busy}>
                        {busy ? "Please wait…" : mode === "register" ? "Create your account" : "Sign in"}
                    </button>
                </form>
                <p className="my-4 text-[#9aa4af] text-sm text-center">
                    {mode === "register" ? "Already have an account?" : "New to Daymark?"}{" "}
                    <button
                        className={`${textBtnClass} text-[#8fdb9a]`}
                        onClick={() => {
                            setMode(mode === "register" ? "login" : "register");
                            setError("");
                        }}
                    >
                        {mode === "register" ? "Sign in" : "Create an account"}
                    </button>
                </p>
                <div className="min-h-[36px] flex items-center justify-center gap-[7px] border-t border-[#2d343c] text-[#9aa4af] text-sm [&_svg]:text-[#a0aaa8]">
                    <Icon name="lock" size={15} />
                    <span>Your entries are tied to your account.</span>
                </div>
            </main>
            <footer className="mt-[23px] text-[#838d98] text-sm tracking-[0.06em]">
                DAYMARK <span className="mx-[5px] text-[#3fb950]">·</span> A record of your own making
            </footer>
        </div>
    );
}

function Heatmap({ year, records, onSelect }) {
    const recordByDate = useMemo(() => new Map(records.map((item) => [item.date, item])), [records]);
    const days = useMemo(() => {
        const first = new Date(`${year}-01-01T12:00:00`);
        const count = (new Date(year + 1, 0, 1) - new Date(year, 0, 1)) / 86400000;
        return Array.from({ length: count }, (_, offset) => {
            const date = new Date(first);
            date.setDate(date.getDate() + offset);
            const key = iso(date);
            return { key, date, record: recordByDate.get(key) };
        });
    }, [year, recordByDate]);
    const weeks = useMemo(() => {
        const slots = Array(days[0]?.date.getDay() || 0)
            .fill(null)
            .concat(days);
        while (slots.length % 7) slots.push(null);
        return Array.from({ length: slots.length / 7 }, (_, i) => slots.slice(i * 7, i * 7 + 7));
    }, [days]);
    const monthLabels = useMemo(() => {
        let prev = -1;
        return weeks.map((week) => {
            const day = week.find(Boolean);
            if (!day) return "";
            const month = day.date.getMonth();
            if (month !== prev) {
                prev = month;
                return new Intl.DateTimeFormat("en", { month: "short" }).format(day.date);
            }
            return "";
        });
    }, [weeks]);
    return (
        <div
            className="w-full overflow-x-auto pt-[2px] [scrollbar-color:#3a434b_transparent] [scrollbar-width:thin]"
            role="group"
            aria-label={`${year} daily focused work heatmap`}
        >
            <div className="flex min-w-[783px] gap-[7px] min-[1200px]:min-w-0 min-[1200px]:gap-2 max-[560px]:min-w-[2380px] max-[560px]:gap-0">
                <div className="w-8 h-[113px] pt-4 shrink-0 grow-0 basis-8 grid grid-rows-[repeat(7,12px)] gap-y-1 text-[#838d98] text-sm leading-3 min-[1200px]:h-[115px] min-[1200px]:grid-rows-[repeat(7,13px)] max-[560px]:h-[320px] max-[560px]:pt-[14px] max-[560px]:grid-rows-[repeat(7,44px)] max-[560px]:gap-y-0">
                    <span></span>
                    <span>Mon</span>
                    <span></span>
                    <span>Wed</span>
                    <span></span>
                    <span>Fri</span>
                    <span></span>
                </div>
                <div className="min-w-0 flex-1">
                    <div className="h-[18px] grid grid-cols-[repeat(53,minmax(0,1fr))] gap-[3px] text-[#9aa4af] text-sm leading-none min-[1200px]:gap-1 max-[560px]:gap-0 max-[560px]:h-[23px]">
                        {monthLabels.map((month, index) => (
                            <span className="whitespace-nowrap" key={index}>
                                {month}
                            </span>
                        ))}
                    </div>
                    <div className="grid grid-flow-col grid-cols-[repeat(53,minmax(0,1fr))] gap-[3px] min-[1200px]:gap-1 max-[560px]:gap-0">
                        {weeks.map((week, wi) => (
                            <div
                                className="grid grid-rows-[repeat(7,12px)] gap-1 min-[1200px]:grid-rows-[repeat(7,13px)] min-[1200px]:gap-y-1 max-[560px]:grid-rows-[repeat(7,44px)] max-[560px]:gap-y-0"
                                key={wi}
                            >
                                {week.map((day, di) => {
                                    if (!day)
                                        return (
                                            <span
                                                className="w-3 h-3 p-0 block invisible border-0 min-[1200px]:w-[13px] min-[1200px]:h-[13px]"
                                                key={`gap-${wi}-${di}`}
                                                aria-hidden="true"
                                            />
                                        );
                                    const hours = Number(day.record?.focusedHours || 0);
                                    const level = hours === 0 ? 0 : hours < 2 ? 1 : hours < 4 ? 2 : hours < 6 ? 3 : 4;
                                    const levelKey =
                                        level === 0 ? (day.record ? "recorded-zero" : "no-entry") : level;
                                    return (
                                        <button
                                            className={`${baseButtonClass} w-3 min-w-[12px] h-3 p-0 block border rounded-[2px] transition-[border-color,transform] duration-100 motion-reduce:transition-none hover:border-[#a7f3b0] hover:scale-[1.16] hover:z-[1] min-[1200px]:w-[13px] min-[1200px]:min-w-[13px] min-[1200px]:h-[13px] max-[560px]:w-[44px] max-[560px]:min-w-[44px] max-[560px]:h-[44px] max-[560px]:grid max-[560px]:place-items-center max-[560px]:border-transparent max-[560px]:bg-transparent max-[560px]:transform-none max-[560px]:hover:scale-100 max-[560px]:hover:border-transparent max-[560px]:hover:bg-[#1d2b21] max-[560px]:before:content-[''] max-[560px]:before:w-3 max-[560px]:before:h-3 max-[560px]:before:block max-[560px]:before:border max-[560px]:before:rounded-[2px] ${HEAT_CELL_LEVELS[levelKey]}`}
                                            key={day.key}
                                            onClick={() => onSelect(day.key)}
                                            aria-label={`${dateLabel(day.key, { month: "long", day: "numeric", year: "numeric" })}: ${day.record ? `${hours} focused hours` : "no entry"}`}
                                            title={`${dateLabel(day.key, { month: "short", day: "numeric" })}: ${day.record ? `${hours}h focused` : "No entry"}`}
                                        />
                                    );
                                })}
                            </div>
                        ))}
                    </div>
                </div>
            </div>
            <div className="flex justify-between items-center pt-[14px] pl-10 text-[#9aa4af] text-sm">
                <span>{records.length ? `${records.length} days recorded` : "No days recorded yet"}</span>
                <div className="flex items-center gap-1">
                    <span className="mr-[3px]">No entry</span>
                    <span
                        className={`w-[10px] h-[10px] p-0 block border rounded-[2px] ${LEGEND_CELL_LEVELS[0]}`}
                        aria-hidden="true"
                    />
                    <span>0 h</span>
                    {[1, 2, 3, 4].map((level) => (
                        <span
                            key={level}
                            className={`w-[10px] h-[10px] p-0 block border rounded-[2px] ${LEGEND_CELL_LEVELS[level]}`}
                            aria-hidden="true"
                        />
                    ))}
                    <span className="ml-[3px]">More</span>
                </div>
            </div>
        </div>
    );
}

function Metric({ label, value, detail, suffix }) {
    return (
        <div className="group min-h-[76px] py-[1px] px-[18px] border-r border-[#292f37] flex flex-col items-start first:pl-0 last:border-r-0 max-[560px]:min-h-[66px] max-[560px]:py-0 max-[560px]:px-3 max-[560px]:[&:nth-child(2)]:border-r-0 max-[560px]:[&:nth-child(3)]:pl-0">
            <span className="text-[#9aa4af] text-sm">{label}</span>
            <div className="mt-2 mb-[1px] text-[#e6edf3] group-first:text-[#7ee787] text-2xl leading-none font-[550] tracking-[-0.04em] max-[560px]:mt-[6px] max-[560px]:text-xl">
                {value}
                <span className="ml-[3px] text-[#9aa4af] text-sm font-[450] tracking-normal">{suffix}</span>
            </div>
            <span className="text-[#838d98] text-sm">{detail}</span>
        </div>
    );
}

function App() {
    const [user, setUser] = useState(null);
    const [authReady, setAuthReady] = useState(false);
    const [records, setRecords] = useState([]);
    const [recordsLoading, setRecordsLoading] = useState(true);
    const [recordsError, setRecordsError] = useState("");
    const [selectedDate, setSelectedDate] = useState(null);
    const [editor, setEditor] = useState(null);
    const [priorPlan, setPriorPlan] = useState(null);
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState("");
    const [notice, setNotice] = useState("");
    const [year, setYear] = useState(today.getFullYear());
    const [timerOpen, setTimerOpen] = useState(false);
    const [timerSession, setTimerSession] = useState(loadFocusTimer);
    const { seconds: timerSeconds, running: timerRunning } = timerSession;
    const [timerTargetDate, setTimerTargetDate] = useState(todayKey);
    const [timerSaving, setTimerSaving] = useState(false);
    const [retrospectiveDays, setRetrospectiveDays] = useState(30);
    const [monthGoal, setMonthGoal] = useState(null);
    const [goalInput, setGoalInput] = useState("");
    const [goalSaving, setGoalSaving] = useState(false);
    const [goalError, setGoalError] = useState("");
    const openerRef = useRef(null);
    const recordDialogRef = useRef(null);
    const timerDialogRef = useRef(null);

    useEffect(() => {
        api("/auth/me")
            .then(({ user: current }) => setUser(current))
            .catch(() => {})
            .finally(() => setAuthReady(true));
    }, []);
    const refreshRecords = async () => {
        setRecordsLoading(true);
        setRecordsError("");
        try {
            const result = await api("/records");
            setRecords(result.records || []);
        } catch (err) {
            setRecordsError(err.message);
        } finally {
            setRecordsLoading(false);
        }
    };
    useEffect(() => {
        if (user) refreshRecords();
    }, [user, year]);
    useEffect(() => {
        if (!user) return;
        const month = `${year}-${String(today.getMonth() + 1).padStart(2, "0")}`;
        api(`/goals/${month}`)
            .then(({ goal }) => {
                setMonthGoal(goal);
                setGoalInput(goal ? String(goal.focusedHours) : "");
            })
            .catch(() => {
                setMonthGoal(null);
                setGoalInput("");
            });
    }, [user, year]);
    useEffect(() => {
        if (!notice) return;
        const timer = setTimeout(() => setNotice(""), 3600);
        return () => clearTimeout(timer);
    }, [notice]);
    useEffect(() => {
        localStorage.setItem(
            "daymark-focus-timer",
            JSON.stringify({ ...timerSession, startedAt: timerRunning ? Date.now() : null }),
        );
    }, [timerSession, timerRunning]);
    useEffect(() => {
        if (!timerRunning) return;
        const timer = setInterval(() => setTimerSession((current) => ({ ...current, seconds: current.seconds + 1 })), 1000);
        return () => clearInterval(timer);
    }, [timerRunning]);
    useEffect(() => {
        if (!selectedDate && !timerOpen) return undefined;
        const dialog = timerOpen ? timerDialogRef.current : recordDialogRef.current;
        dialog?.querySelector("h2")?.focus();
        const onKey = (event) => {
            if (event.key === "Escape") {
                event.preventDefault();
                if (timerOpen) {
                    setTimerOpen(false);
                    openerRef.current?.focus?.();
                }
                else {
                    setSelectedDate(null);
                    openerRef.current?.focus?.();
                }
            }
            if (event.key === "Tab" && dialog) {
                const focusable = [
                    ...dialog.querySelectorAll(
                        "button:not(:disabled), input:not(:disabled), textarea:not(:disabled), a[href]",
                    ),
                ];
                if (!focusable.length) return;
                const first = focusable[0];
                const last = focusable[focusable.length - 1];
                if (event.shiftKey && document.activeElement === first) {
                    event.preventDefault();
                    last.focus();
                } else if (!event.shiftKey && document.activeElement === last) {
                    event.preventDefault();
                    first.focus();
                }
            }
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [selectedDate, timerOpen]);

    const recordMap = useMemo(() => new Map(records.map((record) => [record.date, record])), [records]);
    const suggestedLogDate = useMemo(() => {
        if (!recordMap.has(todayKey)) return todayKey;
        const firstCurrentYearDate = records
            .map((record) => record.date)
            .filter((date) => date.startsWith(String(today.getFullYear())))
            .sort()[0];
        if (!firstCurrentYearDate) return todayKey;
        const cursor = new Date(`${firstCurrentYearDate}T12:00:00`);
        const currentDay = new Date(`${todayKey}T12:00:00`);
        while (cursor < currentDay) {
            if (!recordMap.has(iso(cursor))) return iso(cursor);
            cursor.setDate(cursor.getDate() + 1);
        }
        return todayKey;
    }, [recordMap, records]);
    const suggestedLogLabel = suggestedLogDate === todayKey
        ? "Log Today"
        : `Log ${dateLabel(suggestedLogDate, { month: "short", day: "numeric" })}`;
    const yearRecords = records.filter((record) => record.date.startsWith(String(year)));
    const totalHours = yearRecords.reduce((sum, record) => sum + Number(record.focusedHours || 0), 0);
    const avgHours = yearRecords.length ? totalHours / yearRecords.length : 0;
    const streak = useMemo(() => {
        const set = new Set(records.filter((record) => Number(record.focusedHours) > 0).map((record) => record.date));
        let count = 0;
        const cursor = new Date(`${todayKey}T12:00:00`);
        if (!set.has(todayKey)) cursor.setDate(cursor.getDate() - 1);
        while (set.has(iso(cursor))) {
            count += 1;
            cursor.setDate(cursor.getDate() - 1);
        }
        return count;
    }, [records]);
    const monthStats = useMemo(
        () =>
            Array.from({ length: 12 }, (_, month) => {
                const label = new Intl.DateTimeFormat("en", { month: "short" }).format(new Date(year, month, 1));
                const hrs = yearRecords
                    .filter((r) => Number(r.date.slice(5, 7)) === month + 1)
                    .reduce((sum, r) => sum + Number(r.focusedHours || 0), 0);
                return { month: label, hours: Math.round(hrs * 10) / 10 };
            }),
        [year, yearRecords],
    );
    const thisMonth = yearRecords.filter(
        (r) => r.date.slice(0, 7) === `${year}-${String(today.getMonth() + 1).padStart(2, "0")}`,
    );
    const habitTotal = thisMonth.length;
    const habitPercent = (key) =>
        habitTotal ? Math.round((thisMonth.filter((r) => r[key] === "yes").length / habitTotal) * 100) : null;
    const monthKey = `${year}-${String(today.getMonth() + 1).padStart(2, "0")}`;
    const thisMonthHours = thisMonth.reduce((sum, record) => sum + Number(record.focusedHours || 0), 0);
    const goalProgress = monthGoal ? Math.min(100, Math.round((thisMonthHours / monthGoal.focusedHours) * 100)) : 0;
    const weeklyRecords = records.filter((record) => {
        const date = new Date(`${record.date}T12:00:00`);
        const diff = Math.floor((new Date(`${todayKey}T12:00:00`) - date) / 86400000);
        return diff >= 0 && diff < 7;
    });
    const weeklyHours = weeklyRecords.reduce((sum, record) => sum + Number(record.focusedHours || 0), 0);
    const consistency = [7, 30, 90].map((days) => {
        const count = records.filter((record) => {
            const diff = Math.floor(
                (new Date(`${todayKey}T12:00:00`) - new Date(`${record.date}T12:00:00`)) / 86400000,
            );
            return diff >= 0 && diff < days && Number(record.focusedHours || 0) > 0;
        }).length;
        return { days, active: count, percent: Math.round((count / days) * 100) };
    });
    const typicalTime = (key) => {
        const values = records
            .slice(-30)
            .map((record) => record[key])
            .filter(Boolean);
        if (!values.length) return null;
        const angles = values.map((value) => {
            const [hour, minute] = value.split(":").map(Number);
            return ((hour * 60 + minute) / 1440) * Math.PI * 2;
        });
        const x = angles.reduce((sum, angle) => sum + Math.cos(angle), 0) / angles.length;
        const y = angles.reduce((sum, angle) => sum + Math.sin(angle), 0) / angles.length;
        const minute = (Math.round((((Math.atan2(y, x) / (Math.PI * 2) + 1) % 1) * 1440) / 5) * 5) % 1440;
        return new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" }).format(
            new Date(2000, 0, 1, Math.floor(minute / 60), minute % 60),
        );
    };
    const saveGoal = async (event) => {
        event.preventDefault();
        setGoalSaving(true);
        setGoalError("");
        try {
            const { goal } = await api(`/goals/${monthKey}`, {
                method: "PUT",
                body: JSON.stringify({ focusedHours: Number(goalInput) }),
            });
            setMonthGoal(goal);
            setNotice("Monthly goal saved");
        } catch (err) {
            setGoalError(err.message);
        } finally {
            setGoalSaving(false);
        }
    };
    const retrospectiveRecords = records.filter((record) => {
        const diff = Math.floor((new Date(`${todayKey}T12:00:00`) - new Date(`${record.date}T12:00:00`)) / 86400000);
        return diff >= 0 && diff < retrospectiveDays;
    });
    const priorWindow = records.filter((record) => {
        const diff = Math.floor((new Date(`${todayKey}T12:00:00`) - new Date(`${record.date}T12:00:00`)) / 86400000);
        return diff >= retrospectiveDays && diff < retrospectiveDays * 2;
    });
    const periodHours = retrospectiveRecords.reduce((sum, record) => sum + Number(record.focusedHours || 0), 0);
    const priorPeriodHours = priorWindow.reduce((sum, record) => sum + Number(record.focusedHours || 0), 0);
    const periodLabel = { 7: "1 week", 30: "30 days", 90: "90 days", 365: "1 year" }[retrospectiveDays];
    const highlights = [...retrospectiveRecords]
        .reverse()
        .filter((record) => record.work?.trim())
        .slice(0, 3);

    const openRecord = (date) => {
        openerRef.current = document.activeElement;
        setSaveError("");
        setSelectedDate(date);
        const existing = recordMap.get(date);
        setEditor({
            ...blankRecord(date),
            ...(existing || {}),
            commitments: (existing?.commitments || blankRecord(date).commitments).map((item) => ({ ...item })),
        });
        const prior = new Date(`${date}T12:00:00`);
        prior.setDate(prior.getDate() - 1);
        const priorKey = iso(prior);
        const planned = recordMap.get(priorKey)?.commitments || [];
        setPriorPlan(
            planned.some((item) => item.text?.trim())
                ? { date: priorKey, commitments: planned.map((item) => ({ ...item })) }
                : null,
        );
    };
    const updateEditor = (key, value) => setEditor((current) => ({ ...current, [key]: value }));
    const updateCommitment = (index, key, value) =>
        setEditor((current) => ({
            ...current,
            commitments: current.commitments.map((item, i) => (i === index ? { ...item, [key]: value } : item)),
        }));
    const saveRecord = async (event) => {
        event.preventDefault();
        setSaving(true);
        setSaveError("");
        try {
            const { record } = await api(`/records/${selectedDate}`, {
                method: "PUT",
                body: JSON.stringify({ ...editor, focusedHours: Number(editor.focusedHours || 0) }),
            });
            setRecords((current) =>
                [...current.filter((item) => item.date !== selectedDate), record].sort((a, b) =>
                    a.date.localeCompare(b.date),
                ),
            );
            if (priorPlan) {
                const priorRecord = recordMap.get(priorPlan.date);
                const { record: updatedPrior } = await api(`/records/${priorPlan.date}`, {
                    method: "PUT",
                    body: JSON.stringify({
                        ...(priorRecord || blankRecord(priorPlan.date)),
                        commitments: priorPlan.commitments,
                    }),
                });
                setRecords((current) =>
                    [...current.filter((item) => item.date !== priorPlan.date), updatedPrior].sort((a, b) =>
                        a.date.localeCompare(b.date),
                    ),
                );
                setPriorPlan({ ...priorPlan, commitments: updatedPrior.commitments.map((item) => ({ ...item })) });
            }
            setSelectedDate(null);
            setEditor(null);
            setPriorPlan(null);
            openerRef.current?.focus?.();
            setNotice("Record saved");
        } catch (err) {
            setSaveError(err.message);
        } finally {
            setSaving(false);
        }
    };
    const setTimerRunning = (running) => setTimerSession((current) => ({ ...current, running }));
    const resetTimer = () => setTimerSession({ seconds: 0, running: false, startedAt: null });
    const addTimerToDate = async (date) => {
        if (!timerSeconds || timerSaving) return;
        setTimerSaving(true);
        setTimerSession((current) => ({ ...current, running: false }));
        const currentRecord = recordMap.get(date) || blankRecord(date);
        const focusedHours = Number((Number(currentRecord.focusedHours || 0) + timerSeconds / 3600).toFixed(4));
        try {
            const { record } = await api(`/records/${date}`, {
                method: "PUT",
                body: JSON.stringify({ ...currentRecord, focusedHours }),
            });
            setRecords((current) =>
                [...current.filter((item) => item.date !== date), record].sort((a, b) => a.date.localeCompare(b.date)),
            );
            resetTimer();
            setTimerOpen(false);
            setNotice(`Focus time added to ${dateLabel(date, { month: "short", day: "numeric" })}`);
        } catch (err) {
            setNotice(err.message);
        } finally {
            setTimerSaving(false);
        }
    };
    const logout = async () => {
        try {
            await api("/auth/logout", { method: "POST" });
        } finally {
            setUser(null);
            setRecords([]);
        }
    };
    const focusTime = `${String(Math.floor(timerSeconds / 3600)).padStart(2, "0")}:${String(Math.floor(timerSeconds / 60) % 60).padStart(2, "0")}:${String(timerSeconds % 60).padStart(2, "0")}`;

    if (!authReady)
        return (
            <main className="min-h-screen flex flex-col items-center justify-center gap-3 text-[#9aa4af] text-sm">
                <div className={loaderClass} aria-label="Loading account" />
                <span>Opening your journal</span>
            </main>
        );
    if (!user) return <Auth onAuth={setUser} />;

    const navLinkBase = `${baseLinkClass} relative inline-flex items-center gap-2 text-sm transition-colors duration-150 motion-reduce:transition-none hover:text-[#e6edf3] max-[760px]:gap-0 max-[760px]:[&_svg]:w-[17px] max-[760px]:[&_svg]:h-[17px]`;
    const activeNavLink = `${navLinkBase} text-[#e6edf3] after:content-[''] after:absolute after:bottom-[-1px] after:left-0 after:right-0 after:h-[2px] after:bg-[#3fb950] max-[760px]:after:left-[-5px] max-[760px]:after:right-[-5px]`;
    const inactiveNavLink = `${navLinkBase} text-[#9aa4af]`;

    return (
        <div className="min-h-screen">
            <header className="h-16 border-b border-[#242a31] flex items-center px-[max(28px,calc((100vw-1120px)/2))] gap-[49px] bg-[#0d1117]/[0.96] max-[760px]:h-[59px] max-[760px]:px-[19px] max-[760px]:gap-6 max-[560px]:px-[14px] max-[560px]:gap-[14px] max-[370px]:gap-[10px]">
                <a
                    className={`${baseLinkClass} inline-flex items-center gap-[9px] text-base font-[650] tracking-[-0.04em] max-[560px]:gap-[6px] max-[560px]:text-sm`}
                    href="#overview"
                    aria-label="Daymark home"
                >
                    <img className="h-7 w-7 md:h-10 md:w-10 object-contain" src={daymarkLogo} alt="" />
                    <span className="text-sm md:text-[1.5rem]">Daymark</span>
                </a>
                <nav
                    className="flex self-stretch gap-[27px] max-[760px]:gap-[17px] max-[560px]:gap-[13px] max-[370px]:gap-[9px]"
                    aria-label="Main navigation"
                >
                    <a href="#overview" className={activeNavLink}>
                        <Icon name="chart" size={16} />
                        <span className="max-[760px]:sr-only">Overview</span>
                    </a>
                    <a href="#calendar" className={inactiveNavLink}>
                        <Icon name="calendar" size={16} />
                        <span className="max-[760px]:sr-only">Calendar</span>
                    </a>
                    <a href="#reflection" className={inactiveNavLink}>
                        <Icon name="book" size={16} />
                        <span className="max-[760px]:sr-only">Journal</span>
                    </a>
                </nav>
                <div className="flex items-center gap-[15px] ml-auto max-[560px]:gap-[7px] max-[370px]:ml-auto">
                    <button
                        className={`${baseButtonClass} min-h-[36px] px-3 inline-flex gap-2 items-center border border-[#30363d] rounded-[6px] bg-transparent text-[#e6edf3] text-sm transition-[background,border] duration-150 motion-reduce:transition-none hover:bg-[#21262d] hover:border-[#4a555f] [&_svg]:text-[#7ee787] max-[560px]:w-[44px] max-[560px]:min-w-[44px] max-[560px]:min-h-[44px] max-[560px]:p-0 max-[560px]:justify-center`}
                        aria-label="Open focus timer"
                        onClick={() => {
                            openerRef.current = document.activeElement;
                            setTimerTargetDate(todayKey);
                            setTimerOpen(true);
                        }}
                    >
                        <Icon name="timer" size={16} />
                        <span className="max-[560px]:hidden">Focus timer</span>
                    </button>
                    <button
                        className={`${baseButtonClass} flex items-center gap-2 p-[2px] border-0 bg-transparent text-[#9aa4af] text-sm hover:text-[#e6edf3] max-[560px]:min-w-[44px] max-[560px]:min-h-[44px] max-[560px]:justify-center`}
                        onClick={logout}
                        aria-label={`Sign out ${user.email}`}
                        title={`Sign out ${user.email}`}
                    >
                        <span className="w-[27px] h-[27px] grid place-items-center text-[#c6ebcd] bg-[#25382b] border border-[#3b5942] rounded-full text-sm">
                            {user.email?.[0]?.toUpperCase() || "Y"}
                        </span>
                        <span className="max-[560px]:hidden">Sign out</span>
                    </button>
                </div>
            </header>
            <main
                id="overview"
                className="w-[min(calc(100%-56px),1030px)] mx-auto max-[760px]:w-[calc(100%-38px)] max-[560px]:w-[calc(100%-30px)]"
            >
                <section className="flex justify-between items-end pt-11 pb-[31px] max-[560px]:pt-[34px] max-[560px]:pb-[25px] max-[560px]:items-start max-[560px]:gap-3">
                    <div>
                        <p className="m-0 text-[#9aa4af] text-sm font-semibold tracking-[0.09em] max-[370px]:tracking-[0.03em]">
                            YOUR PERSONAL RECORD <span className="px-[5px] text-[#3fb950]">·</span>{" "}
                            {dateLabel(todayKey, { month: "long", day: "numeric", year: "numeric" })}
                        </p>
                        <h1 className="mt-[13px] mb-[6px] mx-0 text-4xl leading-[1.15] font-[560] tracking-[-0.052em] max-[560px]:text-3xl">
                            A day at a time.
                        </h1>
                        <p className="m-0 text-[#9aa4af] text-sm max-[560px]:max-w-[190px]">
                            The useful record is the honest one.
                        </p>
                    </div>
                    <button
                        className={`${primaryBtnBase} min-w-[142px] min-h-[41px] px-[14px] text-sm max-[560px]:min-w-[44px] max-[560px]:w-[44px] max-[560px]:min-h-[44px] max-[560px]:p-0 max-[560px]:mt-[23px]`}
                        aria-label={`${suggestedLogLabel} (${dateLabel(suggestedLogDate, { month: "long", day: "numeric" })})`}
                        onClick={() => openRecord(suggestedLogDate)}
                    >
                        <Icon name="plus" size={17} />
                        <span className="max-[560px]:hidden">{suggestedLogLabel}</span>
                    </button>
                </section>
                <section
                    className="pt-[21px] pb-[17px] border-t border-b border-[#292f37] max-[560px]:pt-[17px]"
                    aria-labelledby="year-heading"
                >
                    <div className="flex justify-between items-center gap-[18px] mb-5 max-[560px]:items-start">
                        <div>
                            <div className="flex items-center gap-[10px]">
                                <h2 id="year-heading" className="m-0 text-base leading-[1.4] font-[570] tracking-[-0.02em]">
                                    Your year
                                </h2>
                                <span className="inline-flex items-center h-6 px-[7px] border border-[#303943] rounded-[4px] text-[#9aa4af] text-sm">
                                    {year}
                                </span>
                            </div>
                            <p className={sectionNoteClass}>A square for every day. Dark days count too.</p>
                        </div>
                        <div className="flex items-center gap-[11px] text-[#9aa4af] text-sm max-[560px]:gap-[7px]">
                            <button
                                className={iconBtnClass}
                                aria-label="Previous year"
                                onClick={() => setYear((value) => value - 1)}
                            >
                                ‹
                            </button>
                            <span>{year}</span>
                            <button
                                className={iconBtnClass}
                                aria-label="Next year"
                                disabled={year >= today.getFullYear()}
                                onClick={() => setYear((value) => Math.min(today.getFullYear(), value + 1))}
                            >
                                ›
                            </button>
                        </div>
                    </div>
                    {recordsError ? (
                        <div className="min-h-[120px] flex flex-col justify-center items-center gap-3 text-[#ff938a] text-sm">
                            <p className="m-0">{recordsError}</p>
                            <button className={secondaryBtnClass} onClick={refreshRecords}>
                                Try again
                            </button>
                        </div>
                    ) : recordsLoading ? (
                        <div className="min-h-[120px] flex justify-center items-center gap-3 text-[#9aa4af] text-sm">
                            <div className={loaderClass} />
                            <span>Loading your year</span>
                        </div>
                    ) : (
                        <Heatmap year={year} records={yearRecords} onSelect={openRecord} />
                    )}
                </section>
                <section
                    className="grid grid-cols-4 pt-[21px] pb-6 border-b border-[#292f37] max-[560px]:grid-cols-2 max-[560px]:py-[14px] max-[560px]:gap-y-[15px]"
                    aria-label="Yearly summary"
                >
                    <Metric
                        label="Focused hours"
                        value={totalHours.toFixed(1)}
                        suffix="h"
                        detail={`${yearRecords.length} recorded ${yearRecords.length === 1 ? "day" : "days"}`}
                    />
                    <Metric
                        label="Daily average"
                        value={yearRecords.length ? avgHours.toFixed(1) : "–"}
                        suffix={yearRecords.length ? "h" : ""}
                        detail="Across recorded days"
                    />
                    <Metric
                        label="Current streak"
                        value={streak}
                        suffix={streak === 1 ? " day" : " days"}
                        detail="Days with focused work"
                    />
                    <Metric label="Records" value={yearRecords.length} detail="No days hidden" />
                </section>
                <div className="grid grid-cols-[minmax(0,1.65fr)_minmax(250px,1fr)] gap-[18px] pt-[26px] pb-[30px] max-[760px]:grid-cols-[minmax(0,1.35fr)_minmax(215px,1fr)] max-[760px]:gap-3 max-[560px]:grid-cols-1 max-[560px]:pt-[19px] max-[560px]:pb-[23px]">
                    <section className={reportPanelClass} id="reports">
                        <div className="min-h-[38px] flex justify-between items-center gap-3">
                            <div>
                                <p className={panelOverlineClass}>THE LONG VIEW</p>
                                <h2 className="mt-1 mb-0 text-base leading-[1.4] font-[570] tracking-[-0.02em]">
                                    Hours, month by month
                                </h2>
                            </div>
                            <span className="text-[#838d98] text-sm tracking-[0.06em]">FOCUSED HOURS</span>
                        </div>
                        {yearRecords.length ? (
                            <Suspense
                                fallback={
                                    <div
                                        className="h-[192px] grid place-items-center text-[#9aa4af] text-sm"
                                        role="status"
                                    >
                                        Opening the monthly report…
                                    </div>
                                }
                            >
                                <MonthlyChart data={monthStats} />
                            </Suspense>
                        ) : (
                            <div className="h-[190px] flex flex-col items-center justify-center text-[#9aa4af] text-center">
                                <span className="grid place-items-center w-[37px] h-[37px] text-[#9aa4af] bg-[#20262e] rounded-[9px]">
                                    <Icon name="chart" size={20} />
                                </span>
                                <p className="mt-3 mb-[3px] text-[#c8d0d8] text-sm">
                                    Your monthly pattern will appear here.
                                </p>
                                <span className="text-sm text-[#9aa4af]">Add a daily record to begin.</span>
                            </div>
                        )}
                    </section>
                    <section className={reportPanelClass}>
                        <div className="min-h-[38px] flex justify-between items-center gap-3">
                            <div>
                                <p className={panelOverlineClass}>SMALL PROMISES</p>
                                <h2 className="mt-1 mb-0 text-base leading-[1.4] font-[570] tracking-[-0.02em]">
                                    This month
                                </h2>
                            </div>
                            <a
                                href="#calendar"
                                className={`${baseLinkClass} inline-flex gap-[5px] items-center border-0 bg-transparent text-[#9aa4af] text-sm transition-colors duration-150 motion-reduce:transition-none hover:text-[#7ee787] [&_svg]:text-current`}
                            >
                                See days <Icon name="arrow" size={14} />
                            </a>
                        </div>
                        <div className="grid gap-5 pt-[27px] pb-[22px] max-[560px]:py-5 max-[560px]:pb-4">
                            {[
                                ["attendance", "College"],
                                ["reset", "Reset"],
                            ].map(([key, label]) => {
                                const value = habitPercent(key);
                                return (
                                    <div
                                        className="grid grid-cols-[76px_1fr_42px] gap-[10px] items-center text-sm text-[#cbd2d9]"
                                        key={key}
                                    >
                                        <span>{label}</span>
                                        <div className="h-[5px] overflow-hidden rounded-[4px] bg-[#2c333b]">
                                            <span
                                                className={`block h-full w-[${value ?? 0}%] rounded-[inherit] bg-[#3fb950] transition-[width] duration-[250ms] motion-reduce:transition-none`}
                                            />
                                        </div>
                                        <strong className="text-[#9aa4af] text-sm font-medium text-right">
                                            {value === null ? "–" : `${value}%`}
                                        </strong>
                                    </div>
                                );
                            })}
                        </div>
                        <p className="m-0 pt-3 border-t border-[#2b323a] text-[#838d98] text-sm leading-[1.5]">
                            {habitTotal
                                ? `Based on ${habitTotal} ${habitTotal === 1 ? "recorded day" : "recorded days"} this month.`
                                : "Your entries set the pattern. No targets assumed."}
                        </p>
                        <div className="mt-[14px] pt-[14px] border-t border-[#2b323a]">
                            <div className="flex justify-between gap-2 items-center text-[#cbd2d9] text-sm">
                                <span>Focused hours goal</span>
                                {monthGoal && (
                                    <strong className="text-[#7ee787] text-sm font-[550] tabular-nums">
                                        {thisMonthHours.toFixed(1)} / {monthGoal.focusedHours} h
                                    </strong>
                                )}
                            </div>
                            {monthGoal ? (
                                <div
                                    className="h-[5px] mt-[9px] overflow-hidden rounded-[5px] bg-[#2c333b]"
                                    role="progressbar"
                                    aria-label="Monthly focused hours goal progress"
                                    aria-valuenow={goalProgress}
                                    aria-valuemin="0"
                                    aria-valuemax="100"
                                >
                                    <span className={`block h-full w-[${goalProgress}%] rounded-[inherit] bg-[#3fb950]`} />
                                </div>
                            ) : (
                                <p className="my-2 text-[#9aa4af] text-sm">Choose a target that fits this month.</p>
                            )}
                            <form className="mt-[10px] flex items-center gap-[7px]" onSubmit={saveGoal}>
                                <label className="cursor-pointer text-[#9aa4af] text-sm" htmlFor="month-goal">
                                    Monthly hours
                                </label>
                                <input
                                    className={`w-[78px] h-[30px] px-[6px] border border-[#39434d] rounded-[5px] bg-[#0c1117] text-[#e6edf3] text-sm placeholder:text-[#737d87] ${interactiveFocusClass}`}
                                    id="month-goal"
                                    type="number"
                                    min="1"
                                    max="744"
                                    step="1"
                                    value={goalInput}
                                    onChange={(event) => setGoalInput(event.target.value)}
                                    placeholder="Hours"
                                    required
                                />
                                <button
                                    className={`${baseButtonClass} min-h-[30px] px-2 border border-[#3f5545] rounded-[5px] bg-[#202a23] text-[#c5efcc] text-sm enabled:hover:bg-[#293c2d] enabled:hover:border-[#578360] max-[560px]:min-h-[40px]`}
                                    type="submit"
                                    disabled={goalSaving}
                                >
                                    {goalSaving ? "Saving…" : monthGoal ? "Update" : "Set goal"}
                                </button>
                            </form>
                            {goalError && (
                                <p className="mt-[11px] mb-0 text-[#ff938a] text-sm" role="alert">
                                    {goalError}
                                </p>
                            )}
                        </div>
                    </section>
                </div>
                <section className="grid grid-cols-[1.15fr_1.15fr_0.9fr] gap-3 pb-[27px] max-[560px]:grid-cols-1">
                    <section className={patternCardClass}>
                        <p className={panelOverlineClass}>RECENT PACE</p>
                        <h2 className="mt-[5px] mb-0 text-base leading-[1.4] font-[570] tracking-[-0.02em]">
                            Last seven days
                        </h2>
                        {weeklyRecords.length ? (
                            <>
                                <div className="mt-[14px] flex items-baseline gap-[9px]">
                                    <strong className="text-[#7ee787] text-xl font-[540] tracking-[-0.04em]">
                                        {weeklyHours.toFixed(1)}
                                        <span className="text-[#9aa4af] text-sm"> h</span>
                                    </strong>
                                    <span className="text-[#9aa4af] text-sm">
                                        {weeklyRecords.filter((record) => Number(record.focusedHours) > 0).length} days
                                        with focus
                                    </span>
                                </div>
                                <div
                                    className="h-[72px] mt-[5px] grid grid-cols-7 gap-2"
                                    aria-label="Daily hours for the past seven days"
                                >
                                    {Array.from({ length: 7 }, (_, index) => {
                                        const date = new Date(`${todayKey}T12:00:00`);
                                        date.setDate(date.getDate() - (6 - index));
                                        const record = recordMap.get(iso(date));
                                        const hours = Number(record?.focusedHours || 0);
                                        return (
                                            <button
                                                className={`${baseButtonClass} group min-w-0 p-0 flex flex-col items-center gap-1 border-0 bg-transparent max-[560px]:min-h-[44px]`}
                                                key={iso(date)}
                                                onClick={() => openRecord(iso(date))}
                                                aria-label={`${dateLabel(iso(date), { weekday: "long", month: "short", day: "numeric" })}: ${record ? `${hours} hours` : "no record"}`}
                                                title={`${dateLabel(iso(date), { weekday: "short", day: "numeric" })}: ${hours}h`}
                                            >
                                                <span className="w-full h-[47px] flex items-end justify-center border-b border-[#37404a]">
                                                    <i
                                                        className={`block min-h-[3px] w-[min(18px,70%)] rounded-t-[2px] bg-[#287c3a] group-hover:bg-[#7ee787] h-[${Math.round(Math.max(hours ? 7 : 3, Math.min(100, (hours / 8) * 100)))}%]`}
                                                    />
                                                </span>
                                                <small className="text-[#9aa4af] text-sm">
                                                    {new Intl.DateTimeFormat("en", { weekday: "narrow" }).format(date)}
                                                </small>
                                            </button>
                                        );
                                    })}
                                </div>
                            </>
                        ) : (
                            <p className="mt-6 mb-0 text-[#9aa4af] text-sm leading-[1.55]">
                                Your recorded days will build this weekly view.
                            </p>
                        )}
                    </section>
                    <section className={patternCardClass}>
                        <p className={panelOverlineClass}>CONSISTENCY</p>
                        <h2 className="mt-[5px] mb-0 text-base leading-[1.4] font-[570] tracking-[-0.02em]">
                            Days with focused work
                        </h2>
                        <div className="grid gap-4 mt-5">
                            {consistency.map(({ days, active, percent }) => (
                                <div
                                    className="grid grid-cols-[60px_minmax(0,1fr)_58px] gap-2 items-center text-[#b9c2cc] text-sm"
                                    key={days}
                                >
                                    <span>{days} days</span>
                                    <div className="h-[5px] rounded-[4px] bg-[#2c333b]">
                                        <span className={`block h-full w-[${percent}%] rounded-[inherit] bg-[#318c42]`} />
                                    </div>
                                    <strong className="text-[#d8e0e7] text-sm text-right font-medium">
                                        {active}
                                        <small className="text-[#838d98] text-sm"> / {days}</small>
                                    </strong>
                                </div>
                            ))}
                        </div>
                        <p className="mt-4 mb-0 text-[#838d98] text-sm leading-[1.5]">
                            Every calendar day stays in the denominator.
                        </p>
                    </section>
                    <section className={`${patternCardClass} max-[560px]:min-h-[125px]`}>
                        <p className={panelOverlineClass}>REST & RHYTHM</p>
                        <h2 className="mt-[5px] mb-0 text-base leading-[1.4] font-[570] tracking-[-0.02em]">
                            Typical timing
                        </h2>
                        <div className="grid gap-[13px] mt-[18px] max-[560px]:grid-cols-2 max-[560px]:mt-[15px]">
                            <div className="flex items-center justify-between gap-2">
                                <span className="flex items-center gap-[7px] text-[#c1cad2] text-sm [&_svg]:text-[#a6b8a8]">
                                    <Icon name="sun" size={15} />
                                    Wake-up
                                </span>
                                <strong className="text-[#e6edf3] text-sm tabular-nums font-medium">
                                    {typicalTime("wakeTime") || "–"}
                                </strong>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                                <span className="flex items-center gap-[7px] text-[#c1cad2] text-sm [&_svg]:text-[#a6b8a8]">
                                    <Icon name="moon" size={15} />
                                    Sleep
                                </span>
                                <strong className="text-[#e6edf3] text-sm tabular-nums font-medium">
                                    {typicalTime("sleepTime") || "–"}
                                </strong>
                            </div>
                        </div>
                        <p className="mt-4 mb-0 text-[#838d98] text-sm leading-[1.5]">
                            Circular average from your last 30 recorded days.
                        </p>
                    </section>
                </section>
                <section className="pt-[17px] pb-[27px] border-t border-[#292f37]" aria-labelledby="retrospective-title">
                    <div className="flex justify-between items-center gap-[18px] mb-[14px] max-[560px]:items-start">
                        <div>
                            <p className={panelOverlineClass}>A WIDER LENS</p>
                            <h2
                                id="retrospective-title"
                                className="mt-1 mb-0 text-base leading-[1.4] font-[570] tracking-[-0.02em]"
                            >
                                Past {periodLabel}
                            </h2>
                            <label className="mt-2 inline-flex items-center gap-2 text-sm text-[#9aa4af]">
                                <span>Show</span>
                                <select
                                    className={`h-9 rounded-md border border-[#39434d] bg-[#0c1117] px-2 text-[#e6edf3] ${interactiveFocusClass}`}
                                    value={retrospectiveDays}
                                    onChange={(event) => setRetrospectiveDays(Number(event.target.value))}
                                    aria-label="Retrospective period"
                                >
                                    <option value={7}>Past 1 week</option>
                                    <option value={30}>Past 30 days</option>
                                    <option value={90}>Past 90 days</option>
                                    <option value={365}>Past 1 year</option>
                                </select>
                            </label>
                            <p className={sectionNoteClass}>
                                Through {dateLabel(todayKey, { month: "long", day: "numeric" })}. Unrecorded days remain
                                part of the period.
                            </p>
                        </div>
                    </div>
                    <div className="grid grid-cols-[minmax(0,1.25fr)_minmax(250px,0.75fr)] gap-[13px] max-[560px]:grid-cols-1">
                        <section className="min-w-0 p-4 border border-[#2b323a] rounded-[8px] bg-[#12181f]">
                            <p className={panelOverlineClass}>WORK & CONSISTENCY</p>
                            {retrospectiveRecords.length ? (
                                <>
                                    <div className="grid grid-cols-3 gap-[9px] pt-[18px] pb-[14px] max-[560px]:gap-1">
                                        <div className="flex flex-col gap-1">
                                            <strong className="text-[#7ee787] text-2xl leading-none font-[540] tabular-nums tracking-[-0.04em] max-[560px]:text-xl">
                                                {periodHours.toFixed(1)}
                                                <span className="text-[#9aa4af] text-sm font-[450] tracking-normal">
                                                    {" "}
                                                    h
                                                </span>
                                            </strong>
                                            <small className="text-[#9aa4af] text-sm">focused work</small>
                                        </div>
                                        <div className="flex flex-col gap-1">
                                            <strong className="text-[#7ee787] text-2xl leading-none font-[540] tabular-nums tracking-[-0.04em] max-[560px]:text-xl">
                                                {retrospectiveRecords.filter((record) => Number(record.focusedHours) > 0).length}
                                                <span className="text-[#9aa4af] text-sm font-[450] tracking-normal">
                                                    {" "}
                                                    / {retrospectiveDays}
                                                </span>
                                            </strong>
                                            <small className="text-[#9aa4af] text-sm">days with focus</small>
                                        </div>
                                        <div className="flex flex-col gap-1">
                                            <strong className="text-[#7ee787] text-2xl leading-none font-[540] tabular-nums tracking-[-0.04em] max-[560px]:text-xl">
                                                {retrospectiveRecords.length}
                                                <span className="text-[#9aa4af] text-sm font-[450] tracking-normal">
                                                    {" "}
                                                    / {retrospectiveDays}
                                                </span>
                                            </strong>
                                            <small className="text-[#9aa4af] text-sm">days recorded</small>
                                        </div>
                                    </div>
                                    {priorWindow.length ? (
                                        <p className="m-0 py-[10px] border-t border-[#2b323a] text-[#c2cad2] text-sm leading-[1.5]">
                                            Compared with the previous {periodLabel}: {periodHours - priorPeriodHours > 0 ? "+" : ""}
                                            {(periodHours - priorPeriodHours).toFixed(1)} focused hours. The earlier window
                                            has {priorWindow.length} recorded {priorWindow.length === 1 ? "day" : "days"}.
                                        </p>
                                    ) : (
                                        <p className="m-0 py-[10px] border-t border-[#2b323a] text-[#c2cad2] text-sm leading-[1.5]">
                                            No earlier {periodLabel} window has records to compare.
                                        </p>
                                    )}
                                    <div className="mt-[5px] flex items-center gap-[11px] flex-wrap text-[#838d98] text-sm max-[560px]:gap-[9px]">
                                        <span className="mr-[1px] text-[#9aa4af]">Habit entries</span>
                                        {[
                                            ["attendance", "College"],
                                            ["reset", "Reset"],
                                        ].map(([key, label]) => {
                                            const yes = retrospectiveRecords.filter((record) => record[key] === "yes").length;
                                            const answered = retrospectiveRecords.filter(
                                                (record) => record[key] === "yes" || record[key] === "no",
                                            ).length;
                                            return (
                                                <div className="flex gap-1 items-baseline" key={key}>
                                                    <span>{label}</span>
                                                    <strong className="text-[#d5dde4] text-sm font-medium">
                                                        {answered ? `${yes} yes / ${answered}` : "–"}
                                                    </strong>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </>
                            ) : (
                                <div className="min-h-[116px] flex flex-col justify-center">
                                    <p className="mt-0 mb-[5px] text-[#cbd3db] text-sm">
                                        No days in this period have been recorded.
                                    </p>
                                    <span className="max-w-[380px] text-[#9aa4af] text-sm leading-[1.5]">
                                        When you start logging, this view will compare your entries with the preceding
                                        {periodLabel}.
                                    </span>
                                </div>
                            )}
                        </section>
                        <section className="min-w-0 p-4 border border-[#2b323a] rounded-[8px] bg-[#12181f]">
                            <p className={panelOverlineClass}>RECENT HIGHLIGHTS</p>
                            <h3 className="mt-1 mb-[10px] text-base font-[540]">What you worked on</h3>
                            {highlights.length ? (
                                <div className="grid">
                                    {highlights.map((record) => (
                                        <button
                                            className={`${baseButtonClass} min-h-[43px] py-[6px] grid grid-cols-[54px_minmax(0,1fr)_16px] items-center gap-[7px] text-left border-0 border-b border-[#2b323a] last:border-b-0 bg-transparent [&_svg]:text-[#838d98]`}
                                            key={record.date}
                                            onClick={() => openRecord(record.date)}
                                        >
                                            <span className="text-[#9aa4af] text-sm whitespace-nowrap">
                                                {dateLabel(record.date, { month: "short", day: "numeric" })}
                                            </span>
                                            <strong className="truncate text-[#d4dce3] text-sm font-medium">
                                                {record.work.split("\n")[0]}
                                            </strong>
                                            <Icon name="arrow" size={14} />
                                        </button>
                                    ))}
                                </div>
                            ) : (
                                <p className="mt-6 mb-0 text-[#9aa4af] text-sm leading-[1.55]">
                                    Add a note about what you worked on. It will show up here.
                                </p>
                            )}
                        </section>
                    </div>
                </section>
                <section className="pt-5 border-t border-[#292f37]" id="calendar">
                    <div className="flex justify-between items-center gap-[18px] mb-[13px] max-[560px]:items-start">
                        <div>
                            <div className="flex items-center gap-[10px]">
                                <h2 className="m-0 text-base leading-[1.4] font-[570] tracking-[-0.02em]">
                                    Recent days
                                </h2>
                            </div>
                            <p className={sectionNoteClass}>Open any day to read or edit its record.</p>
                        </div>
                        <button
                            className={`${secondaryBtnBase} min-h-[33px] px-[14px] text-sm max-[560px]:min-h-[44px] max-[560px]:px-[9px]`}
                            onClick={() => openRecord(suggestedLogDate)}
                        >
                            Open last unrecorded day
                        </button>
                    </div>
                    {!yearRecords.length ? (
                        <div className="min-h-[106px] py-[18px] px-4 flex items-center gap-[13px] border border-dashed border-[#343d46] rounded-[7px] max-[560px]:flex-wrap max-[560px]:gap-[10px] max-[560px]:py-[14px] max-[560px]:px-3">
                            <div className="shrink-0 grow-0 basis-[35px] w-[35px] h-[35px] grid place-items-center text-[#9aa4af] rounded-[7px] bg-[#1b2128]">
                                <Icon name="book" size={20} />
                            </div>
                            <div className="max-[560px]:flex-1 max-[560px]:min-w-[170px]">
                                <h3 className="mt-0 mb-[3px] text-base font-[550]">
                                    Your first entry can be small.
                                </h3>
                                <p className="m-0 text-[#9aa4af] text-sm">
                                    Record what happened, even if it was not the day you planned.
                                </p>
                            </div>
                            <button
                                className={`${textBtnClass} ml-auto text-[#7ee787] whitespace-nowrap max-[560px]:ml-[45px]`}
                            onClick={() => openRecord(suggestedLogDate)}
                            >
                                Write the next unrecorded day
                            </button>
                        </div>
                    ) : (
                        <div className="border-t border-[#292f37]">
                            {[...yearRecords]
                                .sort((a, b) => b.date.localeCompare(a.date))
                                .slice(0, 5)
                                .map((record) => (
                                    <button
                                        key={record.date}
                                        className={`${baseButtonClass} w-full min-h-[60px] py-2 pr-2 pl-1 flex items-center gap-[14px] border-0 border-b border-[#252b32] bg-transparent text-left transition-[background] duration-[120ms] motion-reduce:transition-none hover:bg-[#151a20] [&_svg]:text-[#838d98] max-[560px]:gap-2`}
                                        onClick={() => openRecord(record.date)}
                                    >
                                        <span className="w-9 flex flex-col items-center leading-[1.15]">
                                            <strong className="text-base font-medium">
                                                {new Intl.DateTimeFormat("en", { day: "2-digit" }).format(
                                                    new Date(`${record.date}T12:00:00`),
                                                )}
                                            </strong>
                                            <small className="mt-[2px] text-[#9aa4af] text-sm">
                                                {new Intl.DateTimeFormat("en", { month: "short" }).format(
                                                    new Date(`${record.date}T12:00:00`),
                                                )}
                                            </small>
                                        </span>
                                        <span className="min-w-0 flex-1 flex flex-col gap-[3px] max-[560px]:max-w-[calc(100%-150px)]">
                                            <strong className="truncate text-[#d7dee5] text-sm font-medium">
                                                {record.work?.split("\n")[0] || "A day recorded"}
                                            </strong>
                                            <small className="text-[#9aa4af] text-sm">
                                                {dateLabel(record.date, { weekday: "short", year: "numeric" })}
                                            </small>
                                        </span>
                                        <span className="text-[#7ee787] text-sm tabular-nums">
                                            {Number(record.focusedHours || 0).toFixed(1)} h
                                        </span>
                                        {record.edited && (
                                            <span className={`${editedBadgeClass} max-[560px]:hidden`}>Edited</span>
                                        )}
                                        <Icon name="arrow" size={16} />
                                    </button>
                                ))}
                        </div>
                    )}
                </section>
                <section
                    className="min-h-[60px] mt-[26px] flex items-center gap-[10px] border-t border-[#252b32] text-[#9aa4af] max-[560px]:gap-[7px]"
                    id="reflection"
                >
                    <span className="text-[#9aa4af]">
                        <Icon name="book" size={16} />
                    </span>
                    <p className="m-0 text-sm">
                        Reflection belongs to the day it came from.
                    </p>
                    <button
                        className={`${textBtnClass} ml-auto max-[560px]:min-h-[44px] max-[560px]:whitespace-nowrap`}
                                onClick={() => openRecord(suggestedLogDate)}
                    >
                        Open your journal <Icon name="arrow" size={14} />
                    </button>
                </section>
            </main>
            <footer className="min-h-[55px] mt-[17px] px-[max(28px,calc((100vw-1030px)/2))] flex gap-[13px] items-center border-t border-[#242a31] text-[#838d98] text-sm max-[760px]:px-[19px] max-[560px]:min-h-[49px] max-[560px]:mt-[7px] max-[560px]:px-[15px]">
                <span className="text-[#96a0aa] text-sm tracking-[0.08em]">DAYMARK</span>
                <span className="pl-3 border-l border-[#343b44]">A record of your own making</span>
                <button
                    className={`${baseButtonClass} ml-auto border-0 bg-transparent text-[#838d98] text-sm enabled:hover:text-[#e6edf3] max-[560px]:min-h-[44px]`}
                    onClick={logout}
                >
                    Sign out
                </button>
            </footer>

            {notice && (
                <div
                    className="fixed z-30 right-6 bottom-[22px] min-h-[40px] px-[14px] flex items-center gap-2 border border-[#3c4b40] rounded-[6px] bg-[#17231a] text-[#dceee0] shadow-[0_7px_24px_rgba(0,0,0,0.25)] text-sm max-[560px]:right-3 max-[560px]:bottom-3"
                    role="status"
                >
                    <span className="w-[6px] h-[6px] rounded-full bg-[#3fb950]" />
                    <span>{notice}</span>
                </div>
            )}
            {selectedDate && editor && (
                <div
                    className="fixed z-20 inset-0 overflow-auto p-6 flex justify-center items-start bg-[#020508]/[0.74] backdrop-blur-[2px] max-[560px]:p-2"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget && !timerOpen) {
                            setSelectedDate(null);
                            openerRef.current?.focus?.();
                        }
                    }}
                >
                    <section
                        ref={recordDialogRef}
                        className="w-[min(100%,610px)] max-h-[calc(100vh-48px)] m-auto flex flex-col border border-[#3a424b] rounded-[10px] bg-[#11171e] shadow-[0_16px_45px_rgba(0,0,0,0.3)] max-[560px]:max-h-[calc(100dvh-16px)] max-[560px]:rounded-[8px]"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="record-title"
                    >
                        <header className="shrink-0 grow-0 basis-auto pt-5 px-[22px] pb-[15px] flex justify-between items-center border-b border-[#2a3139] max-[560px]:pt-4 max-[560px]:px-[15px] max-[560px]:pb-[13px]">
                            <div>
                                <p className={panelOverlineClass}>DAILY RECORD</p>
                                <h2
                                    id="record-title"
                                    tabIndex="-1"
                                    className={`mt-[5px] mb-0 text-xl leading-[1.4] font-[540] tracking-[-0.035em] ${focusRingClass}`}
                                >
                                    {dateLabel(selectedDate)}
                                </h2>
                            </div>
                            <button
                                className={`${iconBtnBase} w-[31px] h-[31px]`}
                                onClick={() => {
                                    setSelectedDate(null);
                                    setTimerOpen(false);
                                    openerRef.current?.focus?.();
                                }}
                                aria-label="Close daily record"
                            >
                                <Icon name="close" size={19} />
                            </button>
                        </header>
                        <form className="min-h-0 flex flex-1 flex-col" onSubmit={saveRecord}>
                            <div className="overflow-auto pt-[19px] px-[22px] pb-6 max-[560px]:pt-[15px] max-[560px]:px-[15px] max-[560px]:pb-[18px] max-[370px]:px-[11px]">
                                <div className="min-h-[40px] flex items-center gap-[10px]">
                                    <label
                                        className="cursor-pointer block m-0 mr-auto text-[#d8dfe6] text-sm font-[550]"
                                        htmlFor="focused-hours"
                                    >
                                        Focused work
                                    </label>
                                    <div className="relative w-[116px]">
                                        <input
                                            className={`w-full h-[37px] pr-[48px] pl-[10px] border border-[#39434d] rounded-[6px] bg-[#0c1117] text-[#e6edf3] text-sm tabular-nums placeholder:text-[#737d87] ${interactiveFocusClass}`}
                                            id="focused-hours"
                                            type="number"
                                            min="0"
                                            max="24"
                                            step="0.1"
                                            value={editor.focusedHours}
                                            onChange={(event) => updateEditor("focusedHours", event.target.value)}
                                            placeholder="Hours"
                                        />
                                        <span className="absolute right-2 top-[9px] text-[#9aa4af] text-sm">hours</span>
                                    </div>
                                </div>
                                <label
                                    className="block mt-[2px] mb-2 text-[#d8dfe6] text-sm font-[550]"
                                    htmlFor="work-notes"
                                >
                                    What did you work on or finish?
                                </label>
                                <textarea
                                    className={textareaClass}
                                    id="work-notes"
                                    rows="3"
                                    value={editor.work}
                                    onChange={(event) => updateEditor("work", event.target.value)}
                                    placeholder="The assignment, the errand, the small thing you finally finished…"
                                />
                                {priorPlan && (
                                    <fieldset className="min-w-0 mt-[17px] mx-0 mb-0 p-0 border-0">
                                        <legend className="mb-[7px] text-[#d8dfe6] text-sm font-[550]">
                                            Yesterday’s commitments
                                        </legend>
                                        <p className="mt-0 mb-2 text-[#9aa4af] text-sm">
                                            Mark what happened. Your notes above are the context.
                                        </p>
                                        {priorPlan.commitments
                                            .map((item, index) => ({ item, index }))
                                            .filter(({ item }) => item.text?.trim())
                                            .map(({ item, index }) => (
                                                <label
                                                    className="cursor-pointer min-h-[39px] flex items-center gap-[9px] border-b border-[#272e36] text-[#cbd3db] text-sm max-[560px]:min-h-[44px]"
                                                    key={index}
                                                >
                                                    <input
                                                        className={`cursor-pointer w-4 h-4 accent-[#3fb950] ${interactiveFocusClass} max-[560px]:w-5 max-[560px]:h-5`}
                                                        type="checkbox"
                                                        checked={item.completed}
                                                        onChange={(event) =>
                                                            setPriorPlan((current) => ({
                                                                ...current,
                                                                commitments: current.commitments.map((commitment, i) =>
                                                                    i === index
                                                                        ? {
                                                                              ...commitment,
                                                                              completed: event.target.checked,
                                                                          }
                                                                        : commitment,
                                                                ),
                                                            }))
                                                        }
                                                    />
                                                    <span>{item.text}</span>
                                                </label>
                                            ))}
                                    </fieldset>
                                )}
                                <fieldset className="min-w-0 mt-5 mx-0 mb-0 p-0 border-0">
                                    <legend className="mb-[7px] text-[#d8dfe6] text-sm font-[550]">Day markers</legend>
                                    {[
                                        ["attendance", "College"],
                                        ["reset", "Reset"],
                                    ].map(([key, label]) => (
                                        <div
                                            className="min-h-[42px] flex justify-between items-center gap-[10px] border-b border-[#272e36] text-[#bbc4ce] text-sm"
                                            key={key}
                                        >
                                            <span>{label}</span>
                                            <div className="flex gap-[5px] max-[560px]:gap-1 max-[370px]:gap-[3px]">
                                                {[["yes", "Yes"], ["no", "No"]].map(([value, text]) => (
                                                    <button
                                                        key={value}
                                                        type="button"
                                                        className={`${baseButtonClass} min-h-[30px] px-[10px] border rounded-[5px] text-sm transition-[background,color,border] duration-[140ms] motion-reduce:transition-none enabled:hover:text-[#e6edf3] enabled:hover:border-[#68737e] max-[560px]:min-h-[44px] max-[560px]:px-2 max-[370px]:px-[6px] ${
                                                            editor[key] === value
                                                                ? "text-[#c5f4cb] bg-[#183421] border-[#376b40]"
                                                                : "bg-transparent border-[#3a424a] text-[#9aa4af]"
                                                        }`}
                                                        aria-pressed={editor[key] === value}
                                                        onClick={() =>
                                                            updateEditor(key, editor[key] === value ? "" : value)
                                                        }
                                                    >
                                                        {text}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    ))}
                                </fieldset>
                                <div className="grid grid-cols-2 gap-[10px] mt-[18px] max-[560px]:gap-[7px]">
                                    <label className="cursor-pointer text-[#d8dfe6] text-sm">
                                        Wake-up time
                                        <input
                                            className={timeInputClass}
                                            type="time"
                                            value={editor.wakeTime}
                                            onChange={(event) => updateEditor("wakeTime", event.target.value)}
                                        />
                                    </label>
                                    <label className="cursor-pointer text-[#d8dfe6] text-sm">
                                        Went to sleep
                                        <input
                                            className={timeInputClass}
                                            type="time"
                                            value={editor.sleepTime}
                                            onChange={(event) => updateEditor("sleepTime", event.target.value)}
                                        />
                                    </label>
                                </div>
                                <label
                                    className="block mt-[18px] mb-2 text-[#d8dfe6] text-sm font-[550]"
                                    htmlFor="journal-notes"
                                >
                                    A note about the day
                                </label>
                                <textarea
                                    className={textareaClass}
                                    id="journal-notes"
                                    rows="4"
                                    value={editor.journal}
                                    onChange={(event) => updateEditor("journal", event.target.value)}
                                    placeholder="What had your attention? What would you like to remember?"
                                />
                                <fieldset className="min-w-0 mt-5 mx-0 mb-0 p-0 border-0">
                                    <legend className="mb-[7px] text-[#d8dfe6] text-sm font-[550]">
                                        Tomorrow’s commitments
                                    </legend>
                                    <p className="mt-[-1px] mb-[10px] text-[#9aa4af] text-sm">
                                        Add anything you want to carry into tomorrow.
                                    </p>
                                    {editor.commitments.map((item, index) => (
                                        <div
                                            className="min-h-[41px] flex items-center gap-[9px] border-b border-[#272e36]"
                                            key={index}
                                        >
                                            <span className="w-6 text-[#838d98] text-sm tabular-nums">
                                                {String(index + 1).padStart(2, "0")}
                                            </span>
                                            <input
                                                className="w-full h-8 px-2 border border-transparent rounded-[6px] bg-transparent text-[#e6edf3] text-sm outline-none transition-[border,box-shadow] duration-150 motion-reduce:transition-none placeholder:text-[#737d87] focus:border-[#39434d] focus:bg-[#0c1117] focus:shadow-[0_0_0_2px_rgba(63,185,80,0.13)] focus-visible:rounded-[4px]"
                                                value={item.text}
                                                onChange={(event) =>
                                                    updateCommitment(index, "text", event.target.value)
                                                }
                                                aria-label={`Commitment ${index + 1}`}
                                                placeholder="What do you plan to do?"
                                            />
                                            {item.text && (
                                                <input
                                                    className={`cursor-pointer accent-[#3fb950] w-[15px] h-[15px] ${interactiveFocusClass} max-[560px]:w-5 max-[560px]:h-5`}
                                                    type="checkbox"
                                                    aria-label={`Mark commitment ${index + 1} complete`}
                                                    checked={item.completed}
                                                    onChange={(event) =>
                                                        updateCommitment(index, "completed", event.target.checked)
                                                    }
                                                />
                                            )}
                                        </div>
                                    ))}
                                    <button
                                        type="button"
                                        className={`${secondaryBtnBase} mt-3 min-h-[38px] px-3 text-sm`}
                                        disabled={editor.commitments.length >= 20}
                                        onClick={() => updateEditor("commitments", [...editor.commitments, { text: "", completed: false }])}
                                    >
                                        <Icon name="plus" size={15} /> Add item
                                    </button>
                                </fieldset>
                                {editor.edited && (
                                    <div className="mt-[15px] flex items-center gap-[9px] text-[#9aa4af] text-sm">
                                        <span className={editedBadgeClass}>Edited</span>
                                        <span>Last changed {new Date(editor.lastModifiedAt).toLocaleString()}</span>
                                    </div>
                                )}
                                {saveError && (
                                    <p className="mt-[11px] mb-0 text-[#ff938a] text-sm" role="alert">
                                        {saveError}
                                    </p>
                                )}
                            </div>
                            <footer className="py-[13px] px-[22px] flex justify-end gap-2 border-t border-[#2a3139] max-[560px]:py-[10px] max-[560px]:px-[15px]">
                                <button
                                    type="button"
                                    className={`${secondaryBtnBase} min-h-[35px] px-[14px] text-sm max-[560px]:min-h-[44px]`}
                                    onClick={() => {
                                        setSelectedDate(null);
                                        openerRef.current?.focus?.();
                                    }}
                                >
                                    Close
                                </button>
                                <button
                                    className={`${primaryBtnBase} min-h-[35px] px-[14px] text-sm max-[560px]:min-h-[44px]`}
                                    type="submit"
                                    disabled={saving}
                                >
                                    {saving
                                        ? "Saving…"
                                        : editor.edited || recordMap.has(selectedDate)
                                          ? "Save changes"
                                          : "Save record"}
                                </button>
                            </footer>
                        </form>
                    </section>
                </div>
            )}
            {timerOpen && (
                <div className="fixed z-40 inset-0 flex items-center justify-center p-4 bg-[#020508]/[0.72] backdrop-blur-[4px]">
                    <section
                        ref={timerDialogRef}
                        className="w-[min(calc(100%-34px),390px)] p-5 border border-[#414b55] rounded-[10px] bg-[#171e26] shadow-[0_18px_60px_rgba(0,0,0,0.5)] max-[560px]:p-[17px]"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="timer-title"
                    >
                        <header className="flex justify-between items-center">
                            <div>
                                <p className={panelOverlineClass}>FOCUS SESSION</p>
                                <h2 id="timer-title" tabIndex="-1" className={`mt-[5px] mb-0 text-base leading-[1.4] font-[570] tracking-[-0.02em] ${focusRingClass}`}>
                                    Stay with one thing.
                                </h2>
                            </div>
                            <button className={iconBtnClass} onClick={() => { setTimerOpen(false); openerRef.current?.focus?.(); }} aria-label="Close focus timer">
                                <Icon name="close" size={18} />
                            </button>
                        </header>
                        <p className="mt-[25px] mb-[5px] text-[#7ee787] text-4xl tabular-nums tracking-[-0.045em] text-center" aria-live="off">
                            {focusTime}
                        </p>
                        <div className="mt-5 flex justify-center gap-3">
                            {timerRunning ? (
                                <button className={`${secondaryBtnBase} min-w-[112px] min-h-[40px] px-[14px] text-sm`} onClick={() => setTimerRunning(false)}>Pause</button>
                            ) : (
                                <button className={`${primaryBtnBase} min-w-[112px] min-h-[40px] px-[14px] text-sm`} onClick={() => setTimerSession((current) => ({ ...current, running: true, startedAt: Date.now() }))}>
                                    {timerSeconds ? "Resume session" : "Start session"}
                                </button>
                            )}
                            <button className={`${textBtnClass} min-h-[40px]`} onClick={resetTimer} disabled={timerSaving}>Reset</button>
                        </div>
                        <div className="mt-5 grid gap-3 border-t border-[#30363d] pt-4">
                            <button className={`${primaryBtnBase} min-h-[42px] px-3 text-sm`} onClick={() => addTimerToDate(todayKey)} disabled={!timerSeconds || timerSaving}>
                                {timerSaving ? "Saving…" : "Add time to today’s record"}
                            </button>
                            <div className="grid gap-2 text-sm text-[#9aa4af]">
                                <label htmlFor="timer-target-date">Another day</label>
                                <div className="flex gap-2">
                                    <input id="timer-target-date" className={`h-10 min-w-0 flex-1 rounded-md border border-[#39434d] bg-[#0c1117] px-2 text-[#e6edf3] ${interactiveFocusClass}`} type="date" value={timerTargetDate} max={todayKey} onChange={(event) => setTimerTargetDate(event.target.value)} />
                                    <button type="button" className={`${secondaryBtnBase} min-h-[40px] px-3 text-sm`} onClick={() => addTimerToDate(timerTargetDate)} disabled={!timerSeconds || !timerTargetDate || timerSaving}>Add time to another day</button>
                                </div>
                            </div>
                        </div>
                    </section>
                </div>
            )}
        </div>
    );
}

export default App;
