"use client";

import {
    LineChart,
    Line,
    ResponsiveContainer,
    YAxis,
    XAxis,
    Tooltip,
} from "recharts";

// 1. STANDARD CHART
export function CryptoChart({
    data,
    symbol,
}: {
    data: any[];
    symbol: string;
}) {
    return (
        <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data}>
                <XAxis dataKey="time" hide />
                <YAxis domain={["auto", "auto"]} hide />
                <Tooltip
                    contentStyle={{
                        backgroundColor: "#020617",
                        border: "1px solid #1e293b",
                        color: "#f8fafc",
                    }}
                    itemStyle={{ color: "#f8fafc" }}
                    labelStyle={{ display: "none" }}
                    formatter={(value: any) => [`$${Number(value).toFixed(2)}`, "Price"]}
                />
                <Line
                    type="monotone"
                    dataKey="price"
                    stroke="#22c55e"
                    strokeWidth={2}
                    dot={false}
                    isAnimationActive={false}
                />
            </LineChart>
        </ResponsiveContainer>
    );
}

// 2. GLITCH: FLATLINE (Data stays static)
export function GlitchChart_Flatline({
    data,
    symbol,
}: {
    data: any[];
    symbol: string;
}) {
    // Take the last price and repeat it
    const lastPrice = data.length > 0 ? data[data.length - 1].price : 100;
    const flatData = data.map((d) => ({ ...d, price: lastPrice }));

    return (
        <div className="w-full h-full relative">
            <div className="absolute inset-0 bg-red-900/10 z-0 animate-pulse" />
            <ResponsiveContainer width="100%" height="100%">
                <LineChart data={flatData}>
                    <XAxis dataKey="time" hide />
                    <YAxis domain={["auto", "auto"]} hide />
                    <Line
                        type="step"
                        dataKey="price"
                        stroke="#ef4444"
                        strokeWidth={2}
                        dot={false}
                    />
                </LineChart>
            </ResponsiveContainer>
        </div>
    );
}

// 3. GLITCH: NO AXIS / CONFUSING SCALING
export function GlitchChart_NoAxis({
    data,
    symbol,
}: {
    data: any[];
    symbol: string;
}) {
    return (
        <div className="w-full h-full relative overflow-hidden">
            <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data}>
                    {/* Inverted Y Axis to confuse user */}
                    <YAxis reversed hide />
                    <Line
                        type="monotone"
                        dataKey="price"
                        stroke="#eab308" // Yellow warning color
                        strokeWidth={3}
                        dot={false}
                        strokeDasharray="5 5"
                    />
                </LineChart>
            </ResponsiveContainer>
            <div className="absolute top-2 right-2 text-xs text-yellow-500 font-mono">
                ⚠ SYNC ERROR
            </div>
        </div>
    );
}

// 4. GLITCH: GREEN (But logic is wrong - handled in game engine)
// Visually looks normal but maybe slightly off color
export function GlitchChart_Green({
    data,
    symbol,
}: {
    data: any[];
    symbol: string;
}) {
    return (
        <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data}>
                <YAxis domain={["auto", "auto"]} hide />
                <Line
                    type="monotone"
                    dataKey="price"
                    stroke="#4ade80" // Slightly lighter green
                    strokeWidth={1}
                    dot={true} // Dots make it look "suspiciously" detailed
                />
            </LineChart>
        </ResponsiveContainer>
    );
}
