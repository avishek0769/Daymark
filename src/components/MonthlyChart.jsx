import React from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export default function MonthlyChart({ data }) {
    return (
        <div className="h-[192px] mt-[14px] mr-[-5px] mb-[-2px] ml-[-6px] max-[560px]:h-[178px]">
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
                        content={({ active, payload, label }) => active && payload?.length ? (
                            <div className="rounded-md border border-[#39424b] bg-[#1c222a] px-3 py-2 text-xs text-[#e6edf3] shadow-lg">
                                <p className="mb-1 text-[#8b949e]">{label}</p>
                                <p>{payload[0].value} h <span className="text-[#8b949e]">Focused</span></p>
                            </div>
                        ) : null}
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
