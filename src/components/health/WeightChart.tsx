"use client";

import React, { useMemo, useState } from "react";
import type { WeightLog } from "@/src/types/health";
import { formatAgeAtMemory, formatDateVi } from "@/src/lib/date-utils";

interface WeightChartProps {
  logs: WeightLog[];
  petBirthDate: string | null;
}

export function WeightChart({ logs, petBirthDate }: WeightChartProps) {
  const [activeIndex, setActiveIndex] = useState<number>(Math.max(0, logs.length - 1));

  const safeIndex = Math.min(activeIndex, Math.max(0, logs.length - 1));

  const chart = useMemo(() => {
    const width = 680;
    const height = 250;
    const padLeft = 48;
    const padRight = 24;
    const padTop = 24;
    const padBottom = 38;

    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const weights = logs.map((l) => l.weight_kg);
    const rawMin = Math.min(...weights);
    const rawMax = Math.max(...weights);

    // Add gentle vertical padding so the curve looks natural even with 1 point or flat line
    const spread = rawMax - rawMin;
    const minW = Math.max(0, Number((rawMin - Math.max(0.3, spread * 0.25)).toFixed(2)));
    const maxW = Number((rawMax + Math.max(0.3, spread * 0.25)).toFixed(2));
    const rangeW = Math.max(0.5, maxW - minW);

    const points = logs.map((log, i) => {
      const x =
        logs.length === 1
          ? padLeft + plotW / 2
          : padLeft + (i / (logs.length - 1)) * plotW;
      const y = padTop + ((maxW - log.weight_kg) / rangeW) * plotH;
      return { x, y, log, index: i };
    });

    // Build smooth cubic bezier path
    let linePath = "";
    if (points.length === 1) {
      linePath = `M ${points[0].x} ${points[0].y}`;
    } else if (points.length > 1) {
      linePath = `M ${points[0].x} ${points[0].y}`;
      for (let i = 0; i < points.length - 1; i += 1) {
        const p0 = points[i];
        const p1 = points[i + 1];
        const midX = (p0.x + p1.x) / 2;
        linePath += ` C ${midX} ${p0.y}, ${midX} ${p1.y}, ${p1.x} ${p1.y}`;
      }
    }

    const baseLineY = padTop + plotH;
    const areaPath =
      points.length > 1
        ? `${linePath} L ${points[points.length - 1].x} ${baseLineY} L ${points[0].x} ${baseLineY} Z`
        : "";

    // 4 horizontal gridlines
    const yTicks = [0, 0.33, 0.66, 1].map((t) => {
      const val = maxW - t * rangeW;
      const y = padTop + t * plotH;
      return { val: val.toFixed(1), y };
    });

    // Select up to 6 readable X-axis labels
    const labelStep = Math.max(1, Math.ceil(points.length / 6));
    const xTicks = points.filter(
      (_, idx) => idx === 0 || idx === points.length - 1 || idx % labelStep === 0
    );

    return { width, height, padLeft, padRight, baseLineY, points, linePath, areaPath, yTicks, xTicks };
  }, [logs]);

  if (logs.length === 0) return null;

  const selectedPoint = chart.points[safeIndex];
  const prevLog = safeIndex > 0 ? logs[safeIndex - 1] : null;
  const delta = prevLog
    ? Number((selectedPoint.log.weight_kg - prevLog.weight_kg).toFixed(2))
    : null;
  const ageLabel = formatAgeAtMemory(petBirthDate, selectedPoint.log.measured_at);

  return (
    <div className="space-y-3">
      {/* Selected Point Inspector Pill */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-[#FFFBF5] border border-[#F0DDD0]">
        <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
          <span className="font-display font-extrabold text-base text-[#D94A6B]">
            {selectedPoint.log.weight_kg.toFixed(2)} kg
          </span>
          <span className="text-[#8B756A] font-bold">
            • {formatDateVi(selectedPoint.log.measured_at)}
          </span>
          {ageLabel && (
            <span className="px-2 py-0.5 rounded-full bg-[#FFF8E1] border border-[#FFE699] text-[11px] font-bold text-[#7A5D18]">
              Lúc {ageLabel}
            </span>
          )}
          {delta !== null && (
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                delta > 0
                  ? "bg-[#E8FAF3] text-[#2D6A4F]"
                  : delta < 0
                    ? "bg-[#FFF0F3] text-[#B53D56]"
                    : "bg-[#F3EFEA] text-[#7A6458]"
              }`}
            >
              {delta > 0 ? `+${delta} kg` : delta < 0 ? `${delta} kg` : "Giữ nguyên"}
            </span>
          )}
        </div>
        {selectedPoint.log.note && (
          <span className="text-xs font-semibold text-[#6E5A4F] italic">
            “{selectedPoint.log.note}”
          </span>
        )}
      </div>

      {/* Interactive SVG Chart */}
      <div className="w-full overflow-x-auto no-scrollbar">
        <svg
          viewBox={`0 0 ${chart.width} ${chart.height}`}
          className="w-full h-auto min-w-[320px] select-none"
          role="img"
          aria-label="Biểu đồ cân nặng theo thời gian"
        >
          <defs>
            <linearGradient id="weightAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FF9EAA" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#FFE4EC" stopOpacity="0.03" />
            </linearGradient>
          </defs>

          {/* Horizontal Gridlines & Y Labels */}
          {chart.yTicks.map((tick, idx) => (
            <g key={idx}>
              <line
                x1={chart.padLeft}
                x2={chart.width - chart.padRight}
                y1={tick.y}
                y2={tick.y}
                stroke="#F2E4DA"
                strokeDasharray="4 4"
                strokeWidth="1"
              />
              <text
                x={chart.padLeft - 8}
                y={tick.y + 4}
                textAnchor="end"
                fontSize="11"
                fontWeight="700"
                fill="#9C8275"
              >
                {tick.val}
              </text>
            </g>
          ))}

          {/* Area fill */}
          {chart.areaPath && (
            <path d={chart.areaPath} fill="url(#weightAreaGrad)" />
          )}

          {/* Curve line */}
          {chart.points.length > 1 && (
            <path
              d={chart.linePath}
              fill="none"
              stroke="#FF7A95"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Vertical guide for active point */}
          <line
            x1={selectedPoint.x}
            x2={selectedPoint.x}
            y1={selectedPoint.y}
            y2={chart.baseLineY}
            stroke="#FFB5C2"
            strokeDasharray="3 3"
            strokeWidth="1.5"
          />

          {/* X-Axis Labels */}
          {chart.xTicks.map((pt) => {
            const parts = pt.log.measured_at.split("-");
            const shortDate = parts.length === 3 ? `${parts[2]}/${parts[1]}` : pt.log.measured_at;
            return (
              <text
                key={pt.log.id}
                x={pt.x}
                y={chart.height - 10}
                textAnchor="middle"
                fontSize="11"
                fontWeight="700"
                fill="#9C8275"
              >
                {shortDate}
              </text>
            );
          })}

          {/* Data Points */}
          {chart.points.map((pt) => {
            const isSelected = pt.index === safeIndex;
            return (
              <g
                key={pt.log.id}
                className="cursor-pointer"
                onMouseEnter={() => setActiveIndex(pt.index)}
                onClick={() => setActiveIndex(pt.index)}
              >
                {/* Invisible larger hit area for mobile taps */}
                <circle cx={pt.x} cy={pt.y} r="16" fill="transparent" />
                {isSelected && (
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r="10"
                    fill="#FFB5C2"
                    opacity="0.45"
                  />
                )}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isSelected ? "6" : "4.5"}
                  fill={isSelected ? "#D94A6B" : "#FFFFFF"}
                  stroke="#FF7A95"
                  strokeWidth="3"
                />
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
