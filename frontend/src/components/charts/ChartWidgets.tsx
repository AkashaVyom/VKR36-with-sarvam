"use client";

import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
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
            <CartesianGrid strokeDasharray="3 3" stroke="#CBD5E1" opacity={0.4} />
            <XAxis dataKey="label" tick={{ fontSize: 12 }} stroke="#64748B" />
            <YAxis tick={{ fontSize: 12 }} stroke="#64748B" />
            <Tooltip />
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
            <CartesianGrid strokeDasharray="3 3" stroke="#CBD5E1" opacity={0.4} />
            <XAxis dataKey="label" tick={{ fontSize: 12 }} stroke="#64748B" />
            <YAxis tick={{ fontSize: 12 }} stroke="#64748B" />
            <Tooltip />
            <Bar dataKey="primary" name={primaryLabel} fill="#0B1F3A" radius={[4, 4, 0, 0]} />
            {data.some((d) => d.secondary !== undefined) && (
              <Bar dataKey="secondary" name={secondaryLabel} fill="#10B981" radius={[4, 4, 0, 0]} />
            )}
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

