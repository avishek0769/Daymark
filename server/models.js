import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
    {
        email: { type: String, unique: true, required: true, lowercase: true, trim: true },
        owner: { type: Boolean, default: true, unique: true },
        passwordHash: { type: String, required: true },
    },
    { timestamps: true },
);

const commitmentSchema = new mongoose.Schema(
    {
        text: { type: String, trim: true, default: "" },
        completed: { type: Boolean, default: false },
    },
    { _id: false },
);

const dailyRecordSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        date: { type: String, required: true },
        focusedHours: { type: Number, min: 0, max: 24, default: 0 },
        work: { type: String, default: "" },
        attendance: { type: String, enum: ["yes", "no", ""], default: "" },
        exercise: { type: String, enum: ["yes", "no", ""], default: "" },
        release: { type: String, enum: ["yes", "no", "prefer-not-to-say", ""], default: "" },
        wakeTime: { type: String, default: "" },
        phoneAwayTime: { type: String, default: "" },
        sleepTime: { type: String, default: "" },
        journal: { type: String, default: "" },
        commitments: { type: [commitmentSchema], default: [] },
        edited: { type: Boolean, default: false },
        lastModifiedAt: { type: Date, default: Date.now },
    },
    { timestamps: true },
);

dailyRecordSchema.index({ userId: 1, date: 1 }, { unique: true });

const monthlyGoalSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        month: { type: String, required: true },
        focusedHours: { type: Number, min: 1, max: 744, required: true },
    },
    { timestamps: true },
);
monthlyGoalSchema.index({ userId: 1, month: 1 }, { unique: true });

export const User = mongoose.model("User", userSchema);
export const DailyRecord = mongoose.model("DailyRecord", dailyRecordSchema);
export const MonthlyGoal = mongoose.model("MonthlyGoal", monthlyGoalSchema);
