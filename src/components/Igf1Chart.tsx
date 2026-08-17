"use client";

import { useMemo } from "react";
import { getLMS, sdsToValue, AGE_MIN, type Sex } from "@/lib/igf1";

export interface ChartPoint {
  age: number;
  value: number | null;
  sds: number | null;
  label: string;
  color: string;
}

interface Props {
  sex: Sex;
  ageYears: number | null;
  measuredValue: number | null;
  sds: number | null;
  additionalPoints?: ChartPoint[];
  onPointClick?: (label: string) => void;
  selectedLabel?: string | null;
}

const CHART = {
  vb: { w: 620, h: 380 },
  pad: { top: 24, right: 64, bottom: 48, left: 56 },
} as const;

const plotW = CHART.vb.w - CHART.pad.left - CHART.pad.right;
const plotH = CHART.vb.h - CHART.pad.top - CHART.pad.bottom;
const plotX0 = CHART.pad.left;
const plotY0 = CHART.pad.top;
const plotX1 = plotX0 + plotW;
const plotY1 = plotY0 + plotH;

const DEFAULT_CHART_MAX = 25;
const HARD_MAX = 77;

const SD_LINES = [
  { z: 2.0, label: "+2 SD", color: "#f59e0b", dash: "4,2" },
  { z: 1.0, label: "+1 SD", color: "#94a3b8", dash: "3,2" },
  { z: 0, label: "中央値", color: "#22c55e", dash: "" },
  { z: -1.0, label: "−1 SD", color: "#94a3b8", dash: "3,2" },
  { z: -2.0, label: "−2 SD", color: "#f59e0b", dash: "4,2" },
];

function toPath(pts: { x: number; y: number }[]): string {
  return pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" ");
}

function toBandPath(top: { x: number; y: number }[], bot: { x: number; y: number }[]): string {
  const fwd = toPath(top);
  const rev = [...bot].reverse().map((p) => `L${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" ");
  return `${fwd} ${rev} Z`;
}

export default function Igf1Chart({
  sex,
  ageYears,
  measuredValue,
  sds,
  additionalPoints = [],
  onPointClick,
  selectedLabel,
}: Props) {
  const chartMax = useMemo(() => {
    const ages = [ageYears, ...additionalPoints.map((p) => p.age)].filter(
      (a): a is number => a !== null && !isNaN(a)
    );
    const maxAge = ages.length > 0 ? Math.max(...ages) : 0;
    return Math.min(HARD_MAX, Math.max(DEFAULT_CHART_MAX, Math.ceil(maxAge) + 3));
  }, [ageYears, additionalPoints]);

  const { curves, toX, toY, yTicks, xTicks } = useMemo(() => {
    const ages = Array.from({ length: chartMax - AGE_MIN + 1 }, (_, i) => AGE_MIN + i);

    const curveData = ages.map((age) => {
      const { L, M, S } = getLMS(sex, age);
      return {
        age,
        p20: sdsToValue(2.0, L, M, S),
        p10: sdsToValue(1.0, L, M, S),
        med: M,
        m10: sdsToValue(-1.0, L, M, S),
        m20: sdsToValue(-2.0, L, M, S),
      };
    });

    const allVals = curveData.flatMap((c) => [c.m20, c.p20]);
    if (measuredValue !== null) allVals.push(measuredValue);
    for (const p of additionalPoints) {
      if (p.value !== null) allVals.push(p.value);
    }

    const rawMin = Math.min(...allVals);
    const rawMax = Math.max(...allVals);
    const pad = (rawMax - rawMin) * 0.08 || 10;
    const yMin = Math.max(0, rawMin - pad);
    const yMax = rawMax + pad;

    const toX = (age: number) => plotX0 + ((age - AGE_MIN) / (chartMax - AGE_MIN)) * plotW;
    const toY = (val: number) => plotY1 - ((val - yMin) / (yMax - yMin)) * plotH;

    const step = (yMax - yMin) / 5;
    const yTicks = Array.from({ length: 6 }, (_, i) => yMin + step * i);
    const xStep = chartMax <= 25 ? 5 : chartMax <= 50 ? 10 : 20;
    const xTicks: number[] = [];
    for (let a = AGE_MIN; a <= chartMax; a += xStep) xTicks.push(a);
    if (xTicks[xTicks.length - 1] !== chartMax) xTicks.push(chartMax);

    return { curves: curveData, toX, toY, yTicks, xTicks };
  }, [sex, chartMax, measuredValue, additionalPoints]);

  const connectLine = useMemo(() => {
    const pts: { x: number; y: number }[] = [];
    if (ageYears !== null && measuredValue !== null && ageYears >= AGE_MIN && ageYears <= chartMax) {
      pts.push({ x: toX(ageYears), y: toY(measuredValue) });
    }
    for (const p of additionalPoints) {
      if (p.value !== null && p.age >= AGE_MIN && p.age <= chartMax) {
        pts.push({ x: toX(p.age), y: toY(p.value) });
      }
    }
    pts.sort((a, b) => a.x - b.x);
    return pts.length >= 2 ? toPath(pts) : null;
  }, [ageYears, measuredValue, additionalPoints, toX, toY, chartMax]);

  const gridColor = "rgba(100,116,139,0.2)";
  const axisColor = "#94a3b8";
  const textColor = "#64748b";

  const patientX = ageYears !== null ? toX(ageYears) : null;
  const patientY = measuredValue !== null ? toY(measuredValue) : null;
  const hasMultiple = additionalPoints.length > 0;

  return (
    <svg viewBox={`0 0 ${CHART.vb.w} ${CHART.vb.h}`} className="w-full h-auto" aria-label="血中IGF-I標準曲線">
      {yTicks.map((val, i) => (
        <line key={i} x1={plotX0} y1={toY(val)} x2={plotX1} y2={toY(val)} stroke={gridColor} strokeWidth={1} />
      ))}
      {xTicks.map((age) => (
        <line key={age} x1={toX(age)} y1={plotY0} x2={toX(age)} y2={plotY1} stroke={gridColor} strokeWidth={1} />
      ))}

      {/* ±1 SD band — green */}
      <path
        d={toBandPath(
          curves.map((c) => ({ x: toX(c.age), y: toY(c.p10) })),
          curves.map((c) => ({ x: toX(c.age), y: toY(c.m10) }))
        )}
        fill="rgba(34,197,94,0.10)"
        stroke="none"
      />
      {/* ±1–2 SD bands — amber */}
      <path
        d={toBandPath(
          curves.map((c) => ({ x: toX(c.age), y: toY(c.p20) })),
          curves.map((c) => ({ x: toX(c.age), y: toY(c.p10) }))
        )}
        fill="rgba(245,158,11,0.12)"
        stroke="none"
      />
      <path
        d={toBandPath(
          curves.map((c) => ({ x: toX(c.age), y: toY(c.m10) })),
          curves.map((c) => ({ x: toX(c.age), y: toY(c.m20) }))
        )}
        fill="rgba(245,158,11,0.12)"
        stroke="none"
      />

      {/* Reference curves */}
      {SD_LINES.map(({ z, label, color, dash }) => {
        const key = ({ 2: "p20", 1: "p10", 0: "med", [-1]: "m10", [-2]: "m20" } as Record<
          number,
          keyof (typeof curves)[0]
        >)[z];
        const path = toPath(curves.map((c) => ({ x: toX(c.age), y: toY(c[key] as number) })));
        const last = curves[curves.length - 1];
        const ly = toY(last[key] as number);
        return (
          <g key={label}>
            <path d={path} fill="none" stroke={color} strokeWidth={z === 0 ? 2 : 1.5} strokeDasharray={dash || undefined} />
            <text x={plotX1 + 4} y={ly + 4} fontSize={9} fill={color} fontWeight={500}>
              {label}
            </text>
          </g>
        );
      })}

      {/* Connecting line */}
      {connectLine && <path d={connectLine} fill="none" stroke="#3b82f6" strokeWidth={1.5} opacity={0.6} />}

      {/* Additional points */}
      {additionalPoints.map((pt) => {
        if (pt.value === null || pt.age < AGE_MIN || pt.age > chartMax) return null;
        const cx = toX(pt.age);
        const cy = toY(pt.value);
        const isSelected = selectedLabel === pt.label;
        return (
          <g key={pt.label} onClick={() => onPointClick?.(pt.label)} style={{ cursor: onPointClick ? "pointer" : undefined }}>
            <circle cx={cx} cy={cy} r={14} fill="transparent" />
            <circle cx={cx} cy={cy} r={isSelected ? 7 : 5} fill="#3b82f6" stroke="white" strokeWidth={isSelected ? 3 : 2} />
            <text x={cx + 8} y={cy - 6} fontSize={10} fontWeight={700} fill="#3b82f6">
              {pt.label}
            </text>
            {pt.sds !== null && (
              <text x={cx + 8} y={cy + 6} fontSize={9} fill="#3b82f6">
                SDS={pt.sds >= 0 ? "+" : ""}
                {pt.sds.toFixed(2)}
              </text>
            )}
          </g>
        );
      })}

      {/* Main patient point */}
      {patientX !== null && patientY !== null && (
        <g onClick={() => onPointClick?.("1")} style={{ cursor: onPointClick ? "pointer" : undefined }}>
          <circle cx={patientX} cy={patientY} r={14} fill="transparent" />
          <circle
            cx={patientX}
            cy={patientY}
            r={selectedLabel === "1" || selectedLabel == null ? 7 : 5}
            fill="#3b82f6"
            stroke="white"
            strokeWidth={selectedLabel === "1" || selectedLabel == null ? 3 : 2}
          />
          {hasMultiple && (
            <text x={patientX + 8} y={patientY - 6} fontSize={10} fontWeight={700} fill="#3b82f6">
              1
            </text>
          )}
          {sds !== null && (
            <text
              x={hasMultiple ? patientX + 8 : patientX}
              y={hasMultiple ? patientY + 6 : patientY - 10}
              textAnchor={hasMultiple ? "start" : "middle"}
              fontSize={hasMultiple ? 9 : 11}
              fontWeight={700}
              fill="#3b82f6"
            >
              SDS={sds >= 0 ? "+" : ""}
              {sds.toFixed(2)}
            </text>
          )}
        </g>
      )}

      {/* Axes */}
      <line x1={plotX0} y1={plotY0} x2={plotX0} y2={plotY1} stroke={axisColor} strokeWidth={1} />
      <line x1={plotX0} y1={plotY1} x2={plotX1} y2={plotY1} stroke={axisColor} strokeWidth={1} />

      {/* X ticks */}
      {xTicks.map((age) => (
        <g key={age}>
          <line x1={toX(age)} y1={plotY1} x2={toX(age)} y2={plotY1 + 4} stroke={axisColor} strokeWidth={1} />
          <text x={toX(age)} y={plotY1 + 16} textAnchor="middle" fontSize={11} fill={textColor}>
            {age}
          </text>
        </g>
      ))}
      <text x={plotX0 + plotW / 2} y={CHART.vb.h - 6} textAnchor="middle" fontSize={11} fill={textColor}>
        年齢（歳）
      </text>

      {/* Y ticks */}
      {yTicks.map((val, i) => (
        <g key={i}>
          <line x1={plotX0 - 4} y1={toY(val)} x2={plotX0} y2={toY(val)} stroke={axisColor} strokeWidth={1} />
          <text x={plotX0 - 8} y={toY(val) + 4} textAnchor="end" fontSize={10} fill={textColor}>
            {val.toFixed(0)}
          </text>
        </g>
      ))}
      <text
        x={16}
        y={plotY0 + plotH / 2}
        textAnchor="middle"
        fontSize={11}
        fill={textColor}
        transform={`rotate(-90, 16, ${plotY0 + plotH / 2})`}
      >
        IGF-I (ng/mL)
      </text>
    </svg>
  );
}
