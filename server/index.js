import "dotenv/config";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { User, DailyRecord, MonthlyGoal } from "./models.js";

const app = express();
const port = Number(process.env.PORT || 4000);
const jwtSecret = process.env.JWT_SECRET;
const __dirname = path.dirname(fileURLToPath(import.meta.url));

app.use(cors({ origin: process.env.APP_ORIGIN || "http://localhost:5173", credentials: true }));
app.use(express.json({ limit: "64kb" }));
app.use(cookieParser());

function requireAuth(req, res, next) {
    const token = req.cookies.daymark_session;
    if (!token || !jwtSecret) return res.status(401).json({ error: "Sign in to view your records." });
    try {
        req.userId = jwt.verify(token, jwtSecret).sub;
        next();
    } catch {
        res.clearCookie("daymark_session");
        return res.status(401).json({ error: "Your session expired. Please sign in again." });
    }
}

function sessionCookie(res, userId) {
    const token = jwt.sign({ sub: userId }, jwtSecret, { expiresIn: "14d" });
    res.cookie("daymark_session", token, {
        httpOnly: true,
        sameSite: "strict",
        secure: process.env.NODE_ENV === "production",
        maxAge: 14 * 86400000,
    });
}

app.get("/api/health", (_req, res) =>
    res.json({ status: mongoose.connection.readyState === 1 ? "ready" : "database unavailable" }),
);

app.post("/api/auth/register", async (req, res) => {
    if (!jwtSecret) return res.status(503).json({ error: "Set JWT_SECRET before creating an account." });
    if (await User.exists({})) return res.status(403).json({ error: "An account already exists. Sign in instead." });
    const email = String(req.body.email || "")
        .trim()
        .toLowerCase();
    const password = String(req.body.password || "");
    if (!/^\S+@\S+\.\S+$/.test(email) || password.length < 10)
        return res.status(400).json({ error: "Enter a valid email and a password with at least 10 characters." });
    try {
        const user = await User.create({ email, passwordHash: await bcrypt.hash(password, 12) });
        sessionCookie(res, user.id);
        return res.status(201).json({ user: { email: user.email } });
    } catch (error) {
        if (error.code === 11000) return res.status(409).json({ error: "An account already exists. Sign in instead." });
        return res.status(500).json({ error: "Account could not be created." });
    }
});

app.post("/api/auth/login", async (req, res) => {
    if (!jwtSecret) return res.status(503).json({ error: "Set JWT_SECRET before signing in." });
    const user = await User.findOne({
        email: String(req.body.email || "")
            .trim()
            .toLowerCase(),
    });
    if (!user || !(await bcrypt.compare(String(req.body.password || ""), user.passwordHash)))
        return res.status(401).json({ error: "Email or password did not match." });
    sessionCookie(res, user.id);
    return res.json({ user: { email: user.email } });
});

app.post("/api/auth/logout", (_req, res) => {
    res.clearCookie("daymark_session");
    res.status(204).end();
});
app.get("/api/auth/me", requireAuth, async (req, res) => {
    const user = await User.findById(req.userId).select("email");
    if (!user) return res.status(401).json({ error: "Sign in to continue." });
    res.json({ user });
});

app.get("/api/records", requireAuth, async (req, res) => {
    const year = Number(req.query.year);
    const filter = { userId: req.userId };
    if (year) {
        filter.date = { $gte: `${year}-01-01`, $lte: `${year}-12-31` };
    }
    res.json({ records: await DailyRecord.find(filter).sort({ date: 1 }).lean() });
});

app.get("/api/records/:date", requireAuth, async (req, res) => {
    const record = await DailyRecord.findOne({ userId: req.userId, date: req.params.date }).lean();
    if (!record) return res.status(404).json({ error: "No record for this day yet." });
    res.json({ record });
});

app.put("/api/records/:date", requireAuth, async (req, res) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(req.params.date)) return res.status(400).json({ error: "Choose a valid date." });
    const body = req.body || {};
    const hours = Number(body.focusedHours || 0);
    if (!Number.isFinite(hours) || hours < 0 || hours > 24)
        return res.status(400).json({ error: "Focused hours must be between 0 and 24." });
    const fields = {
        focusedHours: hours,
        work: String(body.work || "").slice(0, 5000),
        attendance: ["yes", "no", ""].includes(body.attendance) ? body.attendance : "",
        reset: ["yes", "no", ""].includes(body.reset) ? body.reset : "",
        wakeTime: String(body.wakeTime || "").slice(0, 5),
        sleepTime: String(body.sleepTime || "").slice(0, 5),
        journal: String(body.journal || "").slice(0, 5000),
        commitments: Array.isArray(body.commitments)
            ? body.commitments
                  .slice(0, 20)
                  .map((item) => ({ text: String(item.text || "").slice(0, 240), completed: Boolean(item.completed) }))
            : [],
        lastModifiedAt: new Date(),
    };
    const existing = await DailyRecord.findOne({ userId: req.userId, date: req.params.date });
    if (existing) {
        existing.set({ ...fields, edited: true });
        await existing.save();
        return res.json({ record: existing.toObject() });
    }
    const record = await DailyRecord.create({ ...fields, userId: req.userId, date: req.params.date });
    return res.status(201).json({ record });
});

app.get("/api/goals/:month", requireAuth, async (req, res) => {
    if (!/^\d{4}-\d{2}$/.test(req.params.month)) return res.status(400).json({ error: "Choose a valid month." });
    const goal = await MonthlyGoal.findOne({ userId: req.userId, month: req.params.month }).lean();
    res.json({ goal: goal || null });
});

app.put("/api/goals/:month", requireAuth, async (req, res) => {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(req.params.month))
        return res.status(400).json({ error: "Choose a valid month." });
    const focusedHours = Number(req.body.focusedHours);
    if (!Number.isFinite(focusedHours) || focusedHours < 1 || focusedHours > 744)
        return res.status(400).json({ error: "Set a goal between 1 and 744 focused hours." });
    const goal = await MonthlyGoal.findOneAndUpdate(
        { userId: req.userId, month: req.params.month },
        { $set: { focusedHours } },
        { new: true, upsert: true, runValidators: true },
    ).lean();
    res.json({ goal });
});

if (process.env.NODE_ENV === "production") {
    const distPath = path.resolve(__dirname, "../dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => res.sendFile(path.join(distPath, "index.html")));
}

if (!process.env.MONGODB_URI || !jwtSecret) {
    console.error("Set MONGODB_URI and JWT_SECRET in .env before starting the server.");
    process.exit(1);
}

mongoose
    .connect(process.env.MONGODB_URI)
    .then(async () => {
        const migration = await DailyRecord.collection.updateMany(
            { release: { $exists: true } },
            [
                { $set: { reset: { $ifNull: ["$reset", "$release"] } } },
                { $unset: "release" },
            ],
        );
        if (migration.modifiedCount) console.log(`Renamed the habit field on ${migration.modifiedCount} records.`);
        app.listen(port, () => console.log(`Daymark API listening on ${port}`));
    })
    .catch((error) => {
        console.error("MongoDB connection failed:", error.message);
        process.exit(1);
    });
