"use client";

import * as React from "react";
import { Info } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import {
  buildLeverChartItems,
  sumLeverChartItems,
  type LeverChartItem,
} from "@/lib/results/insights";
import { formatUsd } from "@/lib/utils";
import type { LeverSavingsBreakdown } from "@/types/workload";

interface LeverContributionChartProps {
  levers: LeverSavingsBreakdown;
  currentMonthlySpendUsd: number;
  monthlySavingsUsd: number;
}

const ORDER_OF_OPERATIONS = [
  "1. Downgrade",
  "2. Caching (target model)",
  "3. Batch (post-cache)",
  "4. Routing (post-batch)",
  "5. Meterline 20% committed",
] as const;

export function LeverContributionChart({
  levers,
  currentMonthlySpendUsd,
  monthlySavingsUsd,
}: LeverContributionChartProps) {
  const [selectedKey, setSelectedKey] = React.useState<string | null>(null);

  const items = React.useMemo(
    () => buildLeverChartItems(levers, currentMonthlySpendUsd),
    [levers, currentMonthlySpendUsd],
  );

  const coreItems = React.useMemo(
    () => items.filter((item) => !item.isCommittedDiscount),
    [items],
  );
  const committedItem = React.useMemo(
    () => items.find((item) => item.isCommittedDiscount) ?? null,
    [items],
  );

  const totalFromLevers = sumLeverChartItems(items);
  const coreSavingsTotal = sumLeverChartItems(coreItems);
  const maxBarValue = Math.max(
    ...items.map((item) => item.amountUsd),
    1,
  );

  const activeItem: LeverChartItem | null = selectedKey
    ? (items.find((i) => i.key === selectedKey) ?? null)
    : null;

  return (
    <Card className="border-[#cbd5e1] bg-white">
      <CardHeader className="border-b border-[#f1f5f9] bg-[#f8fafc]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="text-lg">
              Savings Contribution by Lever
            </CardTitle>
            <CardDescription className="mt-1">
              Each lever is applied strictly to the remaining cost from the step
              before it—no savings are double-counted.
            </CardDescription>
          </div>
          <Badge variant="emerald">Deterministic Waterfall</Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-6 pt-6">
        {/* Stacked summary bar */}
        {totalFromLevers > 0 ? (
          <div className="space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
              <span className="font-mono font-semibold uppercase tracking-wider text-[#475569]">
                Share of Monthly Savings ({formatUsd(monthlySavingsUsd)} / mo)
              </span>
              <span className="font-mono text-[#64748b] tabular-nums">
                Core levers: {formatUsd(coreSavingsTotal)} · Committed:{" "}
                {formatUsd(committedItem?.amountUsd ?? 0)}
              </span>
            </div>

            <div
              className="flex h-5 w-full overflow-hidden rounded-full border border-[#e2e8f0] bg-[#f1f5f9]"
              role="img"
              aria-label={`Monthly savings distribution across optimization levers totaling ${formatUsd(monthlySavingsUsd)}`}
            >
              {items.map((item) => {
                if (item.amountUsd <= 0) return null;
                const widthPercent = (item.amountUsd / totalFromLevers) * 100;
                return (
                  <div
                    key={item.key}
                    style={{
                      width: `${Math.max(widthPercent, 0.8)}%`,
                      backgroundColor: item.hexColor,
                    }}
                    title={`${item.label}: ${formatUsd(item.amountUsd)} (${item.shareOfSavingsPercent}%)`}
                    className="h-full transition-opacity first:rounded-l-full last:rounded-r-full"
                  />
                );
              })}
            </div>
          </div>
        ) : (
          <div className="rounded-lg border border-[#e2e8f0] bg-[#faf9f6] p-4 text-sm text-[#475569]">
            No savings were identified across downgrade, caching, batching,
            routing, or committed capacity for this workload.
          </div>
        )}

        {/* Accessible horizontal bar chart (SVG-aligned HTML bars) */}
        <div
          className="space-y-3"
          role="list"
          aria-label="Savings breakdown per optimization lever"
        >
          {items.map((item) => {
            const widthPercent =
              totalFromLevers > 0 ? (item.amountUsd / maxBarValue) * 100 : 0;
            const isSelected = selectedKey === item.key;

            return (
              <div key={item.key} role="listitem">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedKey((prev) =>
                      prev === item.key ? null : item.key,
                    )
                  }
                  onMouseEnter={() => setSelectedKey(item.key)}
                  onMouseLeave={() => setSelectedKey(null)}
                  onFocus={() => setSelectedKey(item.key)}
                  onBlur={() => setSelectedKey(null)}
                  className={`w-full rounded-lg border px-3.5 py-2.5 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857] ${
                    isSelected
                      ? "border-[#94a3b8] bg-[#f8fafc]"
                      : "border-transparent hover:bg-[#f8fafc]"
                  }`}
                >
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-sm"
                        style={{ backgroundColor: item.hexColor }}
                        aria-hidden="true"
                      />
                      <span className="text-sm font-semibold text-[#0b1220]">
                        {item.label}
                      </span>
                      {item.isCommittedDiscount ? (
                        <Badge variant="neutral">Additive Offer</Badge>
                      ) : null}
                    </div>

                    <div className="flex items-baseline gap-2.5 font-mono tabular-nums">
                      <span className="text-sm font-bold text-[#0b1220]">
                        {formatUsd(item.amountUsd)}
                      </span>
                      <span className="w-12 text-right text-xs text-[#64748b]">
                        {item.shareOfSavingsPercent.toFixed(1)}%
                      </span>
                    </div>
                  </div>

                  <div className="h-3 w-full overflow-hidden rounded-md bg-[#f1f5f9]">
                    <div
                      className="h-full rounded-md transition-all duration-300"
                      style={{
                        width: `${item.amountUsd > 0 ? Math.max(widthPercent, 1.2) : 0}%`,
                        backgroundColor: item.hexColor,
                      }}
                    />
                  </div>
                </button>
              </div>
            );
          })}
        </div>

        {/* Interactive lever explanation */}
        <div className="flex items-start gap-2.5 rounded-lg border border-[#e2e8f0] bg-[#faf9f6] p-3.5 text-xs text-[#334155]">
          <Info
            className="mt-0.5 h-4 w-4 shrink-0 text-[#047857]"
            aria-hidden="true"
          />
          {activeItem ? (
            <p>
              <span className="font-semibold text-[#0b1220]">
                {activeItem.label}:
              </span>{" "}
              {activeItem.description} Saves{" "}
              <span className="font-mono font-semibold tabular-nums">
                {formatUsd(activeItem.amountUsd)}/mo
              </span>{" "}
              ({activeItem.shareOfBaselinePercent.toFixed(1)}% of baseline
              spend).
            </p>
          ) : (
            <div className="space-y-1.5">
              <p className="font-semibold text-[#0b1220]">
                Strict order of operations (no double-counting):
              </p>
              <p className="flex flex-wrap gap-x-2 gap-y-1 font-mono text-[11px] text-[#475569]">
                {ORDER_OF_OPERATIONS.map((step, idx) => (
                  <span key={step}>
                    {step}
                    {idx < ORDER_OF_OPERATIONS.length - 1 ? " →" : ""}
                  </span>
                ))}
              </p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
