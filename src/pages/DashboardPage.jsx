import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";

const MonthlyChart = lazy(() => import("../components/MonthlyChart.jsx"));

const today = new Date();
const iso = (date) => {
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 10);
};
const todayKey = iso(today);
const previousDay = new Date(today);
previousDay.setDate(previousDay.getDate() - 1);
const previousKey = iso(previousDay);
const blankRecord = (date) => ({
    date,
    focusedHours: "",
    work: "",
    attendance: "",
    exercise: "",
    release: "",
    wakeTime: "",
    phoneAwayTime: "",
    sleepTime: "",
    journal: "",
    commitments: Array.from({ length: 3 }, () => ({ text: "", completed: false })),
});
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
    return (
        <div className="auth-wrap">
            <header className="auth-header">
                <span className="auth-wordmark">daymark</span>
            </header>
            <main className="auth-panel">
                <p className="kicker">A PRIVATE RECORD</p>
                <h1>{mode === "register" ? "Make room for the truth." : "Welcome back."}</h1>
                <p className="auth-sub">A quiet place to keep track of where your days go.</p>
                <form className="auth-form" onSubmit={submit}>
                    <label>
                        Email address
                        <input
                            type="email"
                            autoComplete="email"
                            value={email}
                            onChange={(event) => setEmail(event.target.value)}
                            required
                        />
                    </label>
                    <label>
                        Password
                        <input
                            type="password"
                            autoComplete={mode === "register" ? "new-password" : "current-password"}
                            minLength={mode === "register" ? 10 : 1}
                            value={password}
                            onChange={(event) => setPassword(event.target.value)}
                            required
                        />
                        <small>
                            {mode === "register" ? "Use at least 10 characters." : "Your password stays private."}
                        </small>
                    </label>
                    {error && (
                        <p className="form-error" role="alert">
                            {error}
                        </p>
                    )}
                    <button className="primary-btn auth-submit" type="submit" disabled={busy}>
                        {busy ? "Please wait…" : mode === "register" ? "Create your account" : "Sign in"}
                    </button>
                </form>
                <p className="auth-switch">
                    {mode === "register" ? "Already have an account?" : "New to Daymark?"}{" "}
                    <button
                        className="text-btn"
                        onClick={() => {
                            setMode(mode === "register" ? "login" : "register");
                            setError("");
                        }}
                    >
                        {mode === "register" ? "Sign in" : "Create an account"}
                    </button>
                </p>
                <div className="privacy-note">
                    <Icon name="lock" size={15} />
                    <span>Your entries are tied to your account.</span>
                </div>
            </main>
            <footer className="auth-foot">
                DAYMARK <span>·</span> A record of your own making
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
        <div className="heatmap-scroll" role="group" aria-label={`${year} daily focused work heatmap`}>
            <div className="heatmap-layout">
                <div className="weekday-labels">
                    <span></span>
                    <span>Mon</span>
                    <span></span>
                    <span>Wed</span>
                    <span></span>
                    <span>Fri</span>
                    <span></span>
                </div>
                <div className="heatmap-content">
                    <div className="month-labels">
                        {monthLabels.map((month, index) => (
                            <span key={index}>{month}</span>
                        ))}
                    </div>
                    <div className="heatmap-grid">
                        {weeks.map((week, wi) => (
                            <div className="heat-week" key={wi}>
                                {week.map((day, di) => {
                                    if (!day)
                                        return (
                                            <span
                                                className="heat-cell heat-gap"
                                                key={`gap-${wi}-${di}`}
                                                aria-hidden="true"
                                            />
                                        );
                                    const hours = Number(day.record?.focusedHours || 0);
                                    const level = hours === 0 ? 0 : hours < 2 ? 1 : hours < 4 ? 2 : hours < 6 ? 3 : 4;
                                    return (
                                        <button
                                            className={`heat-cell level-${level} ${hours === 0 ? (day.record ? "recorded-zero" : "no-entry") : ""}`}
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
            <div className="heatmap-foot">
                <span>{records.length ? `${records.length} days recorded` : "No days recorded yet"}</span>
                <div className="legend">
                    <span>No entry</span>
                    <span className="heat-cell level-0 no-entry" aria-hidden="true" />
                    <span>0 h</span>
                    {[1, 2, 3, 4].map((level) => (
                        <span key={level} className={`heat-cell level-${level}`} aria-hidden="true" />
                    ))}
                    <span>More</span>
                </div>
            </div>
        </div>
    );
}

function Metric({ label, value, detail, suffix }) {
    return (
        <div className="metric">
            <span className="metric-label">{label}</span>
            <div className="metric-value">
                {value}
                <span>{suffix}</span>
            </div>
            <span className="metric-detail">{detail}</span>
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
    const [timerRunning, setTimerRunning] = useState(false);
    const [timerSeconds, setTimerSeconds] = useState(0);
    const [monthGoal, setMonthGoal] = useState(null);
    const [goalInput, setGoalInput] = useState("");
    const [goalSaving, setGoalSaving] = useState(false);
    const [goalError, setGoalError] = useState("");
    const openerRef = useRef(null);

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
        if (!timerRunning) return;
        const timer = setInterval(() => setTimerSeconds((n) => n + 1), 1000);
        return () => clearInterval(timer);
    }, [timerRunning]);
    useEffect(() => {
        if (!selectedDate) return undefined;
        const dialogSelector = timerOpen ? ".timer-dialog" : ".record-dialog";
        const dialog = document.querySelector(dialogSelector);
        dialog?.querySelector("h2")?.focus();
        const onKey = (event) => {
            if (event.key === "Escape") {
                event.preventDefault();
                if (timerOpen) setTimerOpen(false);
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
    const last90 = records.filter((record) => {
        const diff = Math.floor((new Date(`${todayKey}T12:00:00`) - new Date(`${record.date}T12:00:00`)) / 86400000);
        return diff >= 0 && diff < 90;
    });
    const prior90 = records.filter((record) => {
        const diff = Math.floor((new Date(`${todayKey}T12:00:00`) - new Date(`${record.date}T12:00:00`)) / 86400000);
        return diff >= 90 && diff < 180;
    });
    const last90Hours = last90.reduce((sum, record) => sum + Number(record.focusedHours || 0), 0);
    const prior90Hours = prior90.reduce((sum, record) => sum + Number(record.focusedHours || 0), 0);
    const highlights = [...last90]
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
            setEditor({ ...record, commitments: record.commitments.map((item) => ({ ...item })) });
            setNotice("Record saved");
        } catch (err) {
            setSaveError(err.message);
        } finally {
            setSaving(false);
        }
    };
    const addTimerHours = () => {
        const hours = timerSeconds / 3600;
        setEditor((current) => ({ ...current, focusedHours: (Number(current.focusedHours || 0) + hours).toFixed(2) }));
        setTimerRunning(false);
        setTimerOpen(false);
        setTimerSeconds(0);
        setNotice("Focus time added to this record");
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
            <main className="loading-page">
                <div className="loader" aria-label="Loading account" />
                <span>Opening your journal</span>
            </main>
        );
    if (!user) return <Auth onAuth={setUser} />;

    return (
        <div className="app-shell">
            <header className="topbar">
                <a className="brand" href="#overview" aria-label="Daymark home">
                    <span>daymark</span>
                </a>
                <nav className="top-nav" aria-label="Main navigation">
                    <a href="#overview" className="nav-link active">
                        <Icon name="chart" size={16} />
                        Overview
                    </a>
                    <a href="#calendar" className="nav-link">
                        <Icon name="calendar" size={16} />
                        Calendar
                    </a>
                    <a href="#reflection" className="nav-link">
                        <Icon name="book" size={16} />
                        Journal
                    </a>
                </nav>
                <div className="top-actions">
                    <button
                        className="timer-button"
                        aria-label="Open focus timer"
                        onClick={() => {
                            setSelectedDate(previousKey);
                            setEditor({ ...blankRecord(previousKey), ...(recordMap.get(previousKey) || {}) });
                            setTimerOpen(true);
                        }}
                    >
                        <Icon name="timer" size={16} />
                        <span>Focus timer</span>
                    </button>
                    <button
                        className="user-menu"
                        onClick={logout}
                        aria-label={`Sign out ${user.email}`}
                        title={`Sign out ${user.email}`}
                    >
                        <span className="user-initial">{user.email?.[0]?.toUpperCase() || "Y"}</span>
                        <span className="signout-label">Sign out</span>
                    </button>
                </div>
            </header>
            <main id="overview" className="main-content">
                <section className="page-intro">
                    <div>
                        <p className="date-overline">
                            YOUR PERSONAL RECORD <span>·</span>{" "}
                            {dateLabel(todayKey, { month: "long", day: "numeric", year: "numeric" })}
                        </p>
                        <h1>A day at a time.</h1>
                        <p className="intro-copy">The useful record is the honest one.</p>
                    </div>
                    <button
                        className="primary-btn log-button"
                        aria-label="Log yesterday"
                        onClick={() => openRecord(previousKey)}
                    >
                        <Icon name="plus" size={17} />
                        <span>Log yesterday</span>
                    </button>
                </section>
                <section className="year-section" aria-labelledby="year-heading">
                    <div className="section-head">
                        <div>
                            <div className="section-title">
                                <h2 id="year-heading">Your year</h2>
                                <span className="year-tag">{year}</span>
                            </div>
                            <p className="section-note">A square for every day. Dark days count too.</p>
                        </div>
                        <div className="year-controls">
                            <button
                                className="icon-button"
                                aria-label="Previous year"
                                onClick={() => setYear((value) => value - 1)}
                            >
                                ‹
                            </button>
                            <span>{year}</span>
                            <button
                                className="icon-button"
                                aria-label="Next year"
                                disabled={year >= today.getFullYear()}
                                onClick={() => setYear((value) => Math.min(today.getFullYear(), value + 1))}
                            >
                                ›
                            </button>
                        </div>
                    </div>
                    {recordsError ? (
                        <div className="state-box error-state">
                            <p>{recordsError}</p>
                            <button className="secondary-btn" onClick={refreshRecords}>
                                Try again
                            </button>
                        </div>
                    ) : recordsLoading ? (
                        <div className="state-box loading-state">
                            <div className="loader" />
                            <span>Loading your year</span>
                        </div>
                    ) : (
                        <Heatmap year={year} records={yearRecords} onSelect={openRecord} />
                    )}
                </section>
                <section className="metrics-strip" aria-label="Yearly summary">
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
                <div className="lower-grid">
                    <section className="report-panel" id="reports">
                        <div className="panel-heading">
                            <div>
                                <p className="panel-overline">THE LONG VIEW</p>
                                <h2>Hours, month by month</h2>
                            </div>
                            <span className="panel-unit">FOCUSED HOURS</span>
                        </div>
                        {yearRecords.length ? (
                            <Suspense
                                fallback={
                                    <div className="chart-loading" role="status">
                                        Opening the monthly report…
                                    </div>
                                }
                            >
                                <MonthlyChart data={monthStats} />
                            </Suspense>
                        ) : (
                            <div className="chart-empty">
                                <span className="empty-mark">
                                    <Icon name="chart" size={20} />
                                </span>
                                <p>Your monthly pattern will appear here.</p>
                                <span>Add a daily record to begin.</span>
                            </div>
                        )}
                    </section>
                    <section className="habit-panel">
                        <div className="panel-heading">
                            <div>
                                <p className="panel-overline">SMALL PROMISES</p>
                                <h2>This month</h2>
                            </div>
                            <a href="#calendar" className="quiet-link">
                                See days <Icon name="arrow" size={14} />
                            </a>
                        </div>
                        <div className="habit-rows">
                            {[
                                ["attendance", "College"],
                                ["exercise", "Exercise"],
                                ["release", "Release"],
                            ].map(([key, label]) => {
                                const value = habitPercent(key);
                                return (
                                    <div className="habit-row" key={key}>
                                        <span>{label}</span>
                                        <div className="habit-track">
                                            <span style={{ width: `${value ?? 0}%` }} />
                                        </div>
                                        <strong>{value === null ? "–" : `${value}%`}</strong>
                                    </div>
                                );
                            })}
                        </div>
                        <p className="habit-caption">
                            {habitTotal
                                ? `Based on ${habitTotal} ${habitTotal === 1 ? "recorded day" : "recorded days"} this month.`
                                : "Your entries set the pattern. No targets assumed."}
                        </p>
                        <div className="goal-box">
                            <div className="goal-top">
                                <span>Focused hours goal</span>
                                {monthGoal && (
                                    <strong>
                                        {thisMonthHours.toFixed(1)} / {monthGoal.focusedHours} h
                                    </strong>
                                )}
                            </div>
                            {monthGoal ? (
                                <div
                                    className="goal-progress"
                                    role="progressbar"
                                    aria-label="Monthly focused hours goal progress"
                                    aria-valuenow={goalProgress}
                                    aria-valuemin="0"
                                    aria-valuemax="100"
                                >
                                    <span style={{ width: `${goalProgress}%` }} />
                                </div>
                            ) : (
                                <p className="goal-prompt">Choose a target that fits this month.</p>
                            )}
                            <form className="goal-form" onSubmit={saveGoal}>
                                <label htmlFor="month-goal">Monthly hours</label>
                                <input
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
                                <button type="submit" disabled={goalSaving}>
                                    {goalSaving ? "Saving…" : monthGoal ? "Update" : "Set goal"}
                                </button>
                            </form>
                            {goalError && (
                                <p className="form-error" role="alert">
                                    {goalError}
                                </p>
                            )}
                        </div>
                    </section>
                </div>
                <section className="patterns-section">
                    <section className="pattern-card week-card">
                        <p className="panel-overline">RECENT PACE</p>
                        <h2>Last seven days</h2>
                        {weeklyRecords.length ? (
                            <>
                                <div className="week-stat">
                                    <strong>
                                        {weeklyHours.toFixed(1)}
                                        <span> h</span>
                                    </strong>
                                    <span>
                                        {weeklyRecords.filter((record) => Number(record.focusedHours) > 0).length} days
                                        with focus
                                    </span>
                                </div>
                                <div className="week-bars" aria-label="Daily hours for the past seven days">
                                    {Array.from({ length: 7 }, (_, index) => {
                                        const date = new Date(`${todayKey}T12:00:00`);
                                        date.setDate(date.getDate() - (6 - index));
                                        const record = recordMap.get(iso(date));
                                        const hours = Number(record?.focusedHours || 0);
                                        return (
                                            <button
                                                className="week-day"
                                                key={iso(date)}
                                                onClick={() => openRecord(iso(date))}
                                                aria-label={`${dateLabel(iso(date), { weekday: "long", month: "short", day: "numeric" })}: ${record ? `${hours} hours` : "no record"}`}
                                                title={`${dateLabel(iso(date), { weekday: "short", day: "numeric" })}: ${hours}h`}
                                            >
                                                <span className="week-bar-track">
                                                    <i
                                                        style={{
                                                            height: `${Math.max(hours ? 7 : 3, Math.min(100, (hours / 8) * 100))}%`,
                                                        }}
                                                    />
                                                </span>
                                                <small>
                                                    {new Intl.DateTimeFormat("en", { weekday: "narrow" }).format(date)}
                                                </small>
                                            </button>
                                        );
                                    })}
                                </div>
                            </>
                        ) : (
                            <p className="pattern-empty">Your recorded days will build this weekly view.</p>
                        )}
                    </section>
                    <section className="pattern-card consistency-card">
                        <p className="panel-overline">CONSISTENCY</p>
                        <h2>Days with focused work</h2>
                        <div className="consistency-rows">
                            {consistency.map(({ days, active, percent }) => (
                                <div className="consistency-row" key={days}>
                                    <span>{days} days</span>
                                    <div className="consistency-track">
                                        <span style={{ width: `${percent}%` }} />
                                    </div>
                                    <strong>
                                        {active}
                                        <small> / {days}</small>
                                    </strong>
                                </div>
                            ))}
                        </div>
                        <p className="pattern-caption">Every calendar day stays in the denominator.</p>
                    </section>
                    <section className="pattern-card sleep-card">
                        <p className="panel-overline">REST & RHYTHM</p>
                        <h2>Typical timing</h2>
                        <div className="sleep-times">
                            <div>
                                <span>
                                    <Icon name="sun" size={15} />
                                    Wake-up
                                </span>
                                <strong>{typicalTime("wakeTime") || "–"}</strong>
                            </div>
                            <div>
                                <span>
                                    <Icon name="moon" size={15} />
                                    Sleep
                                </span>
                                <strong>{typicalTime("sleepTime") || "–"}</strong>
                            </div>
                        </div>
                        <p className="pattern-caption">Circular average from your last 30 recorded days.</p>
                    </section>
                </section>
                <section className="retrospective-section" aria-labelledby="retrospective-title">
                    <div className="section-head">
                        <div>
                            <p className="panel-overline">A WIDER LENS</p>
                            <h2 id="retrospective-title">Past 90 days</h2>
                            <p className="section-note">
                                Through {dateLabel(todayKey, { month: "long", day: "numeric" })}. Unrecorded days remain
                                part of the period.
                            </p>
                        </div>
                    </div>
                    <div className="retrospective-grid">
                        <section className="retrospective-summary">
                            <p className="panel-overline">WORK & CONSISTENCY</p>
                            {last90.length ? (
                                <>
                                    <div className="retrospective-stats">
                                        <div>
                                            <strong>
                                                {last90Hours.toFixed(1)}
                                                <span> h</span>
                                            </strong>
                                            <small>focused work</small>
                                        </div>
                                        <div>
                                            <strong>
                                                {last90.filter((record) => Number(record.focusedHours) > 0).length}
                                                <span> / 90</span>
                                            </strong>
                                            <small>days with focus</small>
                                        </div>
                                        <div>
                                            <strong>
                                                {last90.length}
                                                <span> / 90</span>
                                            </strong>
                                            <small>days recorded</small>
                                        </div>
                                    </div>
                                    {prior90.length ? (
                                        <p className="comparison-note">
                                            Compared with the previous 90 days:{" "}
                                            {last90Hours - prior90Hours > 0 ? "+" : ""}
                                            {(last90Hours - prior90Hours).toFixed(1)} focused hours. The earlier window
                                            has {prior90.length} recorded {prior90.length === 1 ? "day" : "days"}.
                                        </p>
                                    ) : (
                                        <p className="comparison-note">
                                            No earlier 90-day window has records to compare.
                                        </p>
                                    )}
                                    <div className="retrospective-habits">
                                        <span>Habit entries</span>
                                        {[
                                            ["attendance", "College"],
                                            ["exercise", "Exercise"],
                                            ["release", "Release"],
                                        ].map(([key, label]) => {
                                            const yes = last90.filter((record) => record[key] === "yes").length;
                                            const answered = last90.filter(
                                                (record) => record[key] === "yes" || record[key] === "no",
                                            ).length;
                                            return (
                                                <div key={key}>
                                                    <span>{label}</span>
                                                    <strong>{answered ? `${yes} yes / ${answered}` : "–"}</strong>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </>
                            ) : (
                                <div className="retrospective-empty">
                                    <p>No days in this period have been recorded.</p>
                                    <span>
                                        When you start logging, this view will compare your entries with the preceding
                                        90 days.
                                    </span>
                                </div>
                            )}
                        </section>
                        <section className="highlights-panel">
                            <p className="panel-overline">RECENT HIGHLIGHTS</p>
                            <h3>What you worked on</h3>
                            {highlights.length ? (
                                <div className="highlight-list">
                                    {highlights.map((record) => (
                                        <button key={record.date} onClick={() => openRecord(record.date)}>
                                            <span>{dateLabel(record.date, { month: "short", day: "numeric" })}</span>
                                            <strong>{record.work.split("\n")[0]}</strong>
                                            <Icon name="arrow" size={14} />
                                        </button>
                                    ))}
                                </div>
                            ) : (
                                <p className="pattern-empty">
                                    Add a note about what you worked on. It will show up here.
                                </p>
                            )}
                        </section>
                    </div>
                </section>
                <section className="recent-section" id="calendar">
                    <div className="section-head recent-head">
                        <div>
                            <div className="section-title">
                                <h2>Recent days</h2>
                            </div>
                            <p className="section-note">Open any day to read or edit its record.</p>
                        </div>
                        <button className="secondary-btn" onClick={() => openRecord(previousKey)}>
                            Open yesterday
                        </button>
                    </div>
                    {!yearRecords.length ? (
                        <div className="empty-records">
                            <div className="empty-page-icon">
                                <Icon name="book" size={20} />
                            </div>
                            <div>
                                <h3>Your first entry can be small.</h3>
                                <p>Record what happened, even if it was not the day you planned.</p>
                            </div>
                            <button className="text-btn" onClick={() => openRecord(previousKey)}>
                                Write yesterday’s record
                            </button>
                        </div>
                    ) : (
                        <div className="recent-list">
                            {[...yearRecords]
                                .sort((a, b) => b.date.localeCompare(a.date))
                                .slice(0, 5)
                                .map((record) => (
                                    <button
                                        key={record.date}
                                        className="recent-row"
                                        onClick={() => openRecord(record.date)}
                                    >
                                        <span className="recent-date">
                                            <strong>
                                                {new Intl.DateTimeFormat("en", { day: "2-digit" }).format(
                                                    new Date(`${record.date}T12:00:00`),
                                                )}
                                            </strong>
                                            <small>
                                                {new Intl.DateTimeFormat("en", { month: "short" }).format(
                                                    new Date(`${record.date}T12:00:00`),
                                                )}
                                            </small>
                                        </span>
                                        <span className="recent-summary">
                                            <strong>{record.work?.split("\n")[0] || "A day recorded"}</strong>
                                            <small>
                                                {dateLabel(record.date, { weekday: "short", year: "numeric" })}
                                            </small>
                                        </span>
                                        <span className="recent-hours">
                                            {Number(record.focusedHours || 0).toFixed(1)} h
                                        </span>
                                        {record.edited && <span className="edited-badge">Edited</span>}
                                        <Icon name="arrow" size={16} />
                                    </button>
                                ))}
                        </div>
                    )}
                </section>
                <section className="reflection-line" id="reflection">
                    <span className="reflection-icon">
                        <Icon name="book" size={16} />
                    </span>
                    <p>Reflection belongs to the day it came from.</p>
                    <button className="text-btn" onClick={() => openRecord(previousKey)}>
                        Open your journal <Icon name="arrow" size={14} />
                    </button>
                </section>
            </main>
            <footer className="footer">
                <span>DAYMARK</span>
                <span>A record of your own making</span>
                <button onClick={logout}>Sign out</button>
            </footer>

            {notice && (
                <div className="toast" role="status">
                    <span className="toast-dot" />
                    <span>{notice}</span>
                </div>
            )}
            {selectedDate && editor && (
                <div
                    className="dialog-backdrop"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget && !timerOpen) {
                            setSelectedDate(null);
                            openerRef.current?.focus?.();
                        }
                    }}
                >
                    <section className="record-dialog" role="dialog" aria-modal="true" aria-labelledby="record-title">
                        <header className="dialog-head">
                            <div>
                                <p className="panel-overline">DAILY RECORD</p>
                                <h2 id="record-title" tabIndex="-1">
                                    {dateLabel(selectedDate)}
                                </h2>
                            </div>
                            <button
                                className="icon-button close-button"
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
                        <form className="record-form" onSubmit={saveRecord}>
                            <div className="record-scroll">
                                <div className="hours-row">
                                    <label className="field-label" htmlFor="focused-hours">
                                        Focused work
                                    </label>
                                    <div className="hours-input-wrap">
                                        <input
                                            id="focused-hours"
                                            type="number"
                                            min="0"
                                            max="24"
                                            step="0.1"
                                            value={editor.focusedHours}
                                            onChange={(event) => updateEditor("focusedHours", event.target.value)}
                                            placeholder="Hours"
                                        />
                                        <span>hours</span>
                                    </div>
                                    <button type="button" className="timer-inline" onClick={() => setTimerOpen(true)}>
                                        <Icon name="timer" size={15} /> Track time
                                    </button>
                                </div>
                                <label className="field-label" htmlFor="work-notes">
                                    What did you work on or finish?
                                </label>
                                <textarea
                                    id="work-notes"
                                    rows="3"
                                    value={editor.work}
                                    onChange={(event) => updateEditor("work", event.target.value)}
                                    placeholder="The assignment, the errand, the small thing you finally finished…"
                                />
                                {priorPlan && (
                                    <fieldset className="prior-plan">
                                        <legend>Yesterday’s commitments</legend>
                                        <p>Mark what happened. Your notes above are the context.</p>
                                        {priorPlan.commitments
                                            .map((item, index) => ({ item, index }))
                                            .filter(({ item }) => item.text?.trim())
                                            .map(({ item, index }) => (
                                                <label key={index}>
                                                    <input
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
                                <fieldset className="habit-fields">
                                    <legend>Day markers</legend>
                                    {[
                                        ["attendance", "College"],
                                        ["exercise", "Exercise"],
                                        ["release", "Release"],
                                    ].map(([key, label]) => (
                                        <div className="choice-row" key={key}>
                                            <span>{label}</span>
                                            <div className="choices">
                                                {(key === "release"
                                                    ? [
                                                          ["yes", "Yes"],
                                                          ["no", "No"],
                                                          ["prefer-not-to-say", "Prefer not to say"],
                                                      ]
                                                    : [
                                                          ["yes", "Yes"],
                                                          ["no", "No"],
                                                      ]
                                                ).map(([value, text]) => (
                                                    <button
                                                        key={value}
                                                        type="button"
                                                        className={`choice-btn ${editor[key] === value ? "selected" : ""}`}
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
                                <div className="time-fields">
                                    <label>
                                        Wake-up time
                                        <input
                                            type="time"
                                            value={editor.wakeTime}
                                            onChange={(event) => updateEditor("wakeTime", event.target.value)}
                                        />
                                    </label>
                                    <label>
                                        Phone away
                                        <input
                                            type="time"
                                            value={editor.phoneAwayTime}
                                            onChange={(event) => updateEditor("phoneAwayTime", event.target.value)}
                                        />
                                    </label>
                                    <label>
                                        Went to sleep
                                        <input
                                            type="time"
                                            value={editor.sleepTime}
                                            onChange={(event) => updateEditor("sleepTime", event.target.value)}
                                        />
                                    </label>
                                </div>
                                <label className="field-label" htmlFor="journal-notes">
                                    A note about the day
                                </label>
                                <textarea
                                    id="journal-notes"
                                    rows="4"
                                    value={editor.journal}
                                    onChange={(event) => updateEditor("journal", event.target.value)}
                                    placeholder="What had your attention? What would you like to remember?"
                                />
                                <fieldset className="commitment-fields">
                                    <legend>Tomorrow’s commitments</legend>
                                    <p>Three things you intend to do. Check them from that day’s record.</p>
                                    {editor.commitments.slice(0, 3).map((item, index) => (
                                        <label className="commitment-input" key={index}>
                                            <span>{String(index + 1).padStart(2, "0")}</span>
                                            <input
                                                value={item.text}
                                                onChange={(event) =>
                                                    updateCommitment(index, "text", event.target.value)
                                                }
                                                aria-label={`Commitment ${index + 1}`}
                                                placeholder={
                                                    [
                                                        "A thing to finish",
                                                        "A person to show up for",
                                                        "A way to look after yourself",
                                                    ][index]
                                                }
                                            />
                                            {item.text && (
                                                <input
                                                    type="checkbox"
                                                    aria-label={`Mark commitment ${index + 1} complete`}
                                                    checked={item.completed}
                                                    onChange={(event) =>
                                                        updateCommitment(index, "completed", event.target.checked)
                                                    }
                                                />
                                            )}
                                        </label>
                                    ))}
                                </fieldset>
                                {editor.edited && (
                                    <div className="modified-line">
                                        <span className="edited-badge">Edited</span>
                                        <span>Last changed {new Date(editor.lastModifiedAt).toLocaleString()}</span>
                                    </div>
                                )}
                                {saveError && (
                                    <p className="form-error" role="alert">
                                        {saveError}
                                    </p>
                                )}
                            </div>
                            <footer className="dialog-actions">
                                <button
                                    type="button"
                                    className="secondary-btn"
                                    onClick={() => {
                                        setSelectedDate(null);
                                        openerRef.current?.focus?.();
                                    }}
                                >
                                    Close
                                </button>
                                <button className="primary-btn" type="submit" disabled={saving}>
                                    {saving
                                        ? "Saving…"
                                        : editor.edited || recordMap.has(selectedDate)
                                          ? "Save changes"
                                          : "Save record"}
                                </button>
                            </footer>
                        </form>
                    </section>
                    {timerOpen && (
                        <section className="timer-dialog" role="dialog" aria-modal="true" aria-labelledby="timer-title">
                            <header>
                                <div>
                                    <p className="panel-overline">FOCUS SESSION</p>
                                    <h2 id="timer-title" tabIndex="-1">
                                        Stay with one thing.
                                    </h2>
                                </div>
                                <button
                                    className="icon-button"
                                    onClick={() => {
                                        setTimerRunning(false);
                                        setTimerOpen(false);
                                        document.querySelector(".timer-inline")?.focus();
                                    }}
                                    aria-label="Close focus timer"
                                >
                                    <Icon name="close" size={18} />
                                </button>
                            </header>
                            <p className="timer-display" aria-live="off">
                                {focusTime}
                            </p>
                            <p className="timer-note">
                                This session will add to {dateLabel(selectedDate, { month: "short", day: "numeric" })}{" "}
                                when you finish.
                            </p>
                            <div className="timer-actions">
                                {timerRunning ? (
                                    <button className="secondary-btn" onClick={() => setTimerRunning(false)}>
                                        Pause
                                    </button>
                                ) : (
                                    <button className="primary-btn" onClick={() => setTimerRunning(true)}>
                                        {timerSeconds ? "Resume session" : "Start session"}
                                    </button>
                                )}
                                <button className="text-btn" disabled={timerSeconds < 60} onClick={addTimerHours}>
                                    Add time to record
                                </button>
                            </div>
                        </section>
                    )}
                </div>
            )}
        </div>
    );
}

export default App;
