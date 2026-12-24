"use client";

import React from "react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";

export interface ChartDataPoint {
  label: string;
  primary: number;
  secondary?: number;
}

export function TrendLineChart({
  title,
  data,
  primaryLabel = "Sales (INR)",
}: {
  title: string;
  data: ChartDataPoint[];
  primaryLabel?: string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="h-64 pt-4">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#94A3B8" opacity={0.25} vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 12 }} stroke="#7B8AA3" />
            <YAxis tick={{ fontSize: 12 }} stroke="#7B8AA3" />
            <Tooltip
              cursor={{ fill: "#2563EB", opacity: 0.08 }}
              contentStyle={{ background: "#101621", border: "1px solid #243044", borderRadius: 10, color: "#F1F5FC" }}
            />
            <Line
              type="monotone"
              dataKey="primary"
              name={primaryLabel}
              stroke="#2563EB"
              strokeWidth={2.5}
              dot={{ r: 3 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

export function RevenueBarChart({
  title,
  data,
  primaryLabel = "Revenue",
  secondaryLabel = "Collections",
}: {
  title: string;
  data: ChartDataPoint[];
  primaryLabel?: string;
  secondaryLabel?: string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="h-64 pt-4">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#94A3B8" opacity={0.25} vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 12 }} stroke="#7B8AA3" />
            <YAxis tick={{ fontSize: 12 }} stroke="#7B8AA3" />
            <Tooltip
              cursor={{ fill: "#2563EB", opacity: 0.08 }}
              contentStyle={{ background: "#101621", border: "1px solid #243044", borderRadius: 10, color: "#F1F5FC" }}
            />
            <Bar dataKey="primary" name={primaryLabel} fill="#2563EB" radius={[4, 4, 0, 0]} />
            {data.some((d) => d.secondary !== undefined) && (
              <Bar dataKey="secondary" name={secondaryLabel} fill="#38BDF8" radius={[4, 4, 0, 0]} />
            )}
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
