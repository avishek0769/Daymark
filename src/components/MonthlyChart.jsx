import React from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export default function MonthlyChart({ data }) {
    return (
        <div className="chart-wrap">
            <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data} margin={{ top: 14, right: 2, left: -18, bottom: 0 }}>
                    <defs>
                        <linearGradient id="hoursFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#3fb950" stopOpacity={0.26} />
                            <stop offset="90%" stopColor="#3fb950" stopOpacity={0.01} />
                        </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} stroke="#262d35" strokeDasharray="2 5" />
                    <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: "#838d98", fontSize: 11 }} />
                    <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: "#838d98", fontSize: 11 }}
                        allowDecimals={false}
                    />
                    <Tooltip
                        contentStyle={{
                            background: "#1c222a",
                            border: "1px solid #39424b",
                            borderRadius: 7,
                            color: "#e6edf3",
                        }}
                        labelStyle={{ color: "#e6edf3" }}
                        formatter={(value) => [`${value} h`, "Focused"]}
                    />
                    <Area
                        type="monotone"
                        dataKey="hours"
                        stroke="#3fb950"
                        strokeWidth={2}
                        fill="url(#hoursFill)"
                        activeDot={{ r: 4, fill: "#7ee787", stroke: "#0d1117", strokeWidth: 2 }}
                    />
                </AreaChart>
            </ResponsiveContainer>
        </div>
    );
}
