import React, { useState } from 'react';
import { formatPKR } from '../../utils/formatters';

export interface BarChartDatum {
  label: string;
  value: number;
  secondaryValue?: number;
  subLabel?: string;
}

interface RevenueBarChartProps {
  data: BarChartDatum[];
  currencySymbol?: string;
  primaryLabel?: string;
  secondaryLabel?: string;
  height?: number;
}

export const RevenueBarChart: React.FC<RevenueBarChartProps> = ({
  data,
  currencySymbol = 'Rs.',
  primaryLabel = 'Revenue',
  secondaryLabel = 'Profit',
  height = 240,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div className="h-56 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
        No chart data available for this period.
      </div>
    );
  }

  const maxVal = Math.max(
    100,
    ...data.map((d) => Math.max(d.value, d.secondaryValue ?? 0)),
  );
  const niceMax = Math.ceil(maxVal / 1000) * 1000 || 1000;

  const chartWidth = 680;
  const chartHeight = height;
  const padLeft = 64;
  const padRight = 16;
  const padTop = 20;
  const padBottom = 34;
  const innerWidth = chartWidth - padLeft - padRight;
  const innerHeight = chartHeight - padTop - padBottom;

  const slotWidth = innerWidth / data.length;
  const hasSecondary = data.some((d) => typeof d.secondaryValue === 'number');
  const barWidth = Math.min(hasSecondary ? 18 : 30, Math.max(10, slotWidth * 0.42));

  const ticks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="relative w-full">
      <svg
        viewBox={`0 0 ${chartWidth} ${chartHeight}`}
        className="w-full h-auto overflow-visible select-none"
        role="img"
        aria-label="Revenue chart"
      >
        {/* Grid lines & Y-axis labels */}
        {ticks.map((t) => {
          const y = padTop + innerHeight - t * innerHeight;
          const tickVal = Math.round(niceMax * t);
          return (
            <g key={t}>
              <line
                x1={padLeft}
                y1={y}
                x2={chartWidth - padRight}
                y2={y}
                className="stroke-slate-200 dark:stroke-slate-800"
                strokeWidth={1}
                strokeDasharray={t === 0 ? undefined : '3 3'}
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono"
              >
                {tickVal >= 1000 ? `${(tickVal / 1000).toFixed(0)}k` : tickVal}
              </text>
            </g>
          );
        })}

        {/* Bars */}
        {data.map((d, idx) => {
          const cx = padLeft + idx * slotWidth + slotWidth / 2;
          const h1 = (d.value / niceMax) * innerHeight;
          const y1 = padTop + innerHeight - h1;

          const h2 =
            typeof d.secondaryValue === 'number'
              ? (Math.max(0, d.secondaryValue) / niceMax) * innerHeight
              : 0;
          const y2 = padTop + innerHeight - h2;

          const isHovered = hoveredIdx === idx;

          return (
            <g
              key={d.label}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-pointer"
            >
              {/* Hover column backdrop */}
              <rect
                x={padLeft + idx * slotWidth + 2}
                y={padTop}
                width={Math.max(8, slotWidth - 4)}
                height={innerHeight}
                rx={6}
                className={`transition-opacity duration-150 ${
                  isHovered
                    ? 'fill-slate-100 dark:fill-slate-800/60 opacity-100'
                    : 'opacity-0'
                }`}
              />

              {/* Primary Bar */}
              <rect
                x={hasSecondary ? cx - barWidth - 2 : cx - barWidth / 2}
                y={y1}
                width={barWidth}
                height={Math.max(2, h1)}
                rx={4}
                className={`transition-all duration-150 ${
                  isHovered
                    ? 'fill-emerald-600 dark:fill-emerald-400'
                    : 'fill-emerald-600/85 dark:fill-emerald-500/85'
                }`}
              />

              {/* Secondary Bar (e.g. Gross Profit or Expenses) */}
              {hasSecondary && (
                <rect
                  x={cx + 2}
                  y={y2}
                  width={barWidth}
                  height={Math.max(2, h2)}
                  rx={4}
                  className={`transition-all duration-150 ${
                    isHovered
                      ? 'fill-sky-600 dark:fill-sky-400'
                      : 'fill-sky-500/80 dark:fill-sky-500/75'
                  }`}
                />
              )}

              {/* X-axis label */}
              <text
                x={cx}
                y={chartHeight - 10}
                textAnchor="middle"
                className={`text-[10px] font-medium ${
                  isHovered
                    ? 'fill-slate-900 dark:fill-slate-100'
                    : 'fill-slate-500 dark:fill-slate-400'
                }`}
              >
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Interactive Tooltip */}
      {hoveredIdx !== null && data[hoveredIdx] && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs">
          <div className="font-semibold text-slate-900 dark:text-slate-100">
            {data[hoveredIdx].subLabel ?? data[hoveredIdx].label}
          </div>
          <div className="flex items-center gap-4 font-mono tabular-nums">
            <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
              {primaryLabel}: {formatPKR(data[hoveredIdx].value, currencySymbol)}
            </span>
            {typeof data[hoveredIdx].secondaryValue === 'number' && (
              <span className="text-sky-700 dark:text-sky-400 font-semibold">
                {secondaryLabel}:{' '}
                {formatPKR(data[hoveredIdx].secondaryValue ?? 0, currencySymbol)}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

interface BreakdownBarItem {
  label: string;
  amount: number;
  count: number;
  colorClass: string;
}

export const PaymentBreakdownChart: React.FC<{
  items: BreakdownBarItem[];
  currencySymbol?: string;
}> = ({ items, currencySymbol = 'Rs.' }) => {
  const total = items.reduce((s, i) => s + i.amount, 0);

  if (total <= 0) {
    return (
      <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
        No payment records in this period.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Stacked distribution bar */}
      <div className="h-3 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
        {items.map((item) => {
          const pct = (item.amount / total) * 100;
          if (pct <= 0) return null;
          return (
            <div
              key={item.label}
              style={{ width: `${pct}%` }}
              className={`${item.colorClass} transition-all duration-300`}
              title={`${item.label}: ${pct.toFixed(1)}%`}
            />
          );
        })}
      </div>

      {/* Rows */}
      <div className="space-y-2.5">
        {items.map((item) => {
          const pct = total > 0 ? (item.amount / total) * 100 : 0;
          return (
            <div key={item.label} className="flex items-center justify-between gap-3 text-sm">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className={`w-2.5 h-2.5 rounded-xs shrink-0 ${item.colorClass}`} />
                <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                  {item.label}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  · {item.count} {item.count === 1 ? 'order' : 'orders'}
                </span>
              </div>
              <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {pct.toFixed(1)}%
                </span>
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {formatPKR(item.amount, currencySymbol)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
