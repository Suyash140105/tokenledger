"use client";

import * as React from "react";
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  RefreshCw,
  ShieldCheck,
  TrendingDown,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Input, Label } from "@/components/ui/Input";
import {
  buildLineRecommendationDisplay,
  classifyResultsOutcome,
  type LineRecommendationDisplay,
} from "@/lib/results/insights";
import { formatInteger, formatUsd } from "@/lib/utils";
import type { CostAnalysisSummary, WorkloadLineInput } from "@/types/workload";
import { LeverContributionChart } from "./LeverContributionChart";

interface ResultsDashboardProps {
  analysis: CostAnalysisSummary;
  analyzedLines: WorkloadLineInput[];
  isStale: boolean;
  onRecalculate: () => void;
  canRecalculate: boolean;
}

function qualityTierBadgeVariant(
  tier: "Frontier" | "Strong" | "Economy",
): "slate" | "emerald" | "neutral" {
  switch (tier) {
    case "Frontier":
      return "slate";
    case "Strong":
      return "emerald";
    case "Economy":
      return "neutral";
  }
}

function LineRecommendationCard({
  item,
  index,
}: {
  item: LineRecommendationDisplay;
  index: number;
}) {
  const { line, inputLine, currentModel, recommendedModel } = item;
  const topOptions = line.topOptions ?? [];

  return (
    <Card className="overflow-hidden border-[#cbd5e1] bg-white">
      <CardHeader className="border-b border-[#f1f5f9] bg-[#f8fafc] py-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#0b1220] font-mono text-xs font-semibold text-white">
                {index + 1}
              </span>
              <CardTitle className="text-base">{line.label}</CardTitle>
              {item.hasModelChange ? (
                <Badge variant="emerald">Model Switch Recommended</Badge>
              ) : (
                <Badge variant="neutral">Already Optimal Model</Badge>
              )}
            </div>

            {inputLine ? (
              <p className="font-mono text-xs text-[#64748b] tabular-nums">
                {formatInteger(inputLine.requestsPerMonth)} req/mo ·{" "}
                {formatInteger(inputLine.avgInputTokens)} in /{" "}
                {formatInteger(inputLine.avgOutputTokens)} out tokens ·{" "}
                {Math.round(inputLine.repeatedPrefixShare * 100)}% prefix ·{" "}
                {Math.round(inputLine.batchEligibleShare * 100)}% batchable
              </p>
            ) : null}
          </div>

          <div className="text-left sm:text-right">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#64748b]">
              Monthly Savings
            </p>
            <p className="font-mono text-xl font-bold tabular-nums text-[#047857]">
              {formatUsd(line.monthlySavingsUsd)}
              {line.currentMonthlyUsd > 0 ? (
                <span className="ml-1.5 text-xs font-medium text-[#065f46]">
                  (-{item.savingsPercent.toFixed(1)}%)
                </span>
              ) : null}
            </p>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-5 pt-5">
        {/* Current vs Recommended comparison */}
        <div className="grid gap-3 md:grid-cols-[1fr_auto_1fr] md:items-center">
          <div className="rounded-lg border border-[#e2e8f0] bg-[#faf9f6] p-3.5">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#64748b]">
              Current Setup
            </p>
            <p className="mt-1 text-sm font-semibold text-[#0b1220]">
              {currentModel.displayName}
            </p>
            <p className="font-mono text-[11px] text-[#64748b]">
              {currentModel.providerDisplayName} · {currentModel.modelId}
            </p>
            <p className="mt-2 font-mono text-base font-bold tabular-nums text-[#0b1220]">
              {formatUsd(line.currentMonthlyUsd)}
              <span className="text-xs font-normal text-[#64748b]"> / mo</span>
            </p>
          </div>

          <div className="hidden justify-center md:flex" aria-hidden="true">
            <ArrowRight className="h-5 w-5 text-[#047857]" />
          </div>

          <div className="rounded-lg border border-[#a7f3d0] bg-[#ecfdf5]/60 p-3.5">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#065f46]">
              Recommended Target
            </p>
            <p className="mt-1 text-sm font-semibold text-[#0b1220]">
              {recommendedModel.displayName}
            </p>
            <p className="font-mono text-[11px] text-[#065f46]">
              {recommendedModel.providerDisplayName} ·{" "}
              {recommendedModel.modelId}
            </p>
            <p className="mt-2 font-mono text-base font-bold tabular-nums text-[#065f46]">
              {formatUsd(line.optimisedMonthlyUsd)}
              <span className="text-xs font-normal text-[#065f46]/80">
                {" "}
                / mo
              </span>
            </p>
          </div>
        </div>

        {/* One-sentence explanation + per-lever pills */}
        <div className="space-y-3">
          <p className="text-sm leading-relaxed text-[#334155]">
            <span className="font-semibold text-[#0b1220]">Why:</span>{" "}
            {item.explanation}
          </p>

          <dl className="flex flex-wrap gap-2 font-mono text-[11px] tabular-nums">
            <div className="rounded-md border border-[#e2e8f0] bg-[#f8fafc] px-2.5 py-1">
              <dt className="inline text-[#64748b]">Downgrade: </dt>
              <dd className="inline font-semibold text-[#0b1220]">
                {formatUsd(line.levers.downgradeUsd)}
              </dd>
            </div>
            <div className="rounded-md border border-[#e2e8f0] bg-[#f8fafc] px-2.5 py-1">
              <dt className="inline text-[#64748b]">Caching: </dt>
              <dd className="inline font-semibold text-[#0b1220]">
                {formatUsd(line.levers.cachingUsd)}
              </dd>
            </div>
            <div className="rounded-md border border-[#e2e8f0] bg-[#f8fafc] px-2.5 py-1">
              <dt className="inline text-[#64748b]">Batch: </dt>
              <dd className="inline font-semibold text-[#0b1220]">
                {formatUsd(line.levers.batchUsd)}
              </dd>
            </div>
            <div className="rounded-md border border-[#e2e8f0] bg-[#f8fafc] px-2.5 py-1">
              <dt className="inline text-[#64748b]">Routing: </dt>
              <dd className="inline font-semibold text-[#0b1220]">
                {formatUsd(line.levers.routingUsd)}
              </dd>
            </div>
            <div className="rounded-md border border-[#e2e8f0] bg-[#f8fafc] px-2.5 py-1">
              <dt className="inline text-[#64748b]">Committed (20%): </dt>
              <dd className="inline font-semibold text-[#0b1220]">
                {formatUsd(line.levers.committedCapacityUsd)}
              </dd>
            </div>
          </dl>
        </div>

        {/* Top 3 model options */}
        {topOptions.length > 0 ? (
          <div className="space-y-2.5">
            <h4 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#475569]">
              Top {topOptions.length} Qualifying Model Options
            </h4>

            <div className="overflow-x-auto rounded-lg border border-[#e2e8f0]">
              <table className="w-full min-w-[600px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#e2e8f0] bg-[#f8fafc] font-mono text-[11px] uppercase tracking-wider text-[#64748b]">
                    <th className="px-3.5 py-2.5 font-semibold">Model</th>
                    <th className="px-3.5 py-2.5 font-semibold">Quality Tier</th>
                    <th className="px-3.5 py-2.5 text-right font-semibold">
                      List / mo
                    </th>
                    <th className="px-3.5 py-2.5 text-right font-semibold">
                      With Cache &amp; Batch
                    </th>
                    <th className="px-3.5 py-2.5 font-semibold">Trade-off</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f1f5f9]">
                  {topOptions.map((option, optIdx) => {
                    const isRecommended =
                      option.modelId === line.recommendedModelId;
                    return (
                      <tr
                        key={`${option.provider}:${option.modelId}`}
                        className={
                          isRecommended ? "bg-[#ecfdf5]/40" : "bg-white"
                        }
                      >
                        <td className="px-3.5 py-3 align-top">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-[#0b1220]">
                              {option.displayName}
                            </span>
                            {isRecommended ? (
                              <Badge variant="emerald">Target</Badge>
                            ) : optIdx === 0 ? (
                              <Badge variant="neutral">Cheapest</Badge>
                            ) : null}
                          </div>
                          <p className="font-mono text-[11px] text-[#64748b]">
                            {option.modelId}
                          </p>
                        </td>
                        <td className="px-3.5 py-3 align-top">
                          <Badge
                            variant={qualityTierBadgeVariant(
                              option.qualityTierLabel,
                            )}
                          >
                            {option.qualityTierLabel}
                          </Badge>
                        </td>
                        <td className="px-3.5 py-3 text-right align-top font-mono font-medium tabular-nums text-[#0b1220]">
                          {formatUsd(option.monthlyBaselineUsd)}
                        </td>
                        <td className="px-3.5 py-3 text-right align-top font-mono font-semibold tabular-nums text-[#065f46]">
                          {formatUsd(option.monthlyOptimisedListUsd)}
                        </td>
                        <td className="max-w-xs px-3.5 py-3 align-top text-xs leading-relaxed text-[#475569]">
                          {option.tradeOff}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <p className="rounded-lg border border-[#e2e8f0] bg-[#faf9f6] px-3.5 py-2.5 text-xs text-[#64748b]">
            No model comparison options generated because this workload line has
            zero monthly requests.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

export function ResultsDashboard({
  analysis,
  analyzedLines,
  isStale,
  onRecalculate,
  canRecalculate,
}: ResultsDashboardProps) {
  const outcome = React.useMemo(
    () => classifyResultsOutcome(analysis),
    [analysis],
  );

  const lineDisplays = React.useMemo(() => {
    const inputById = new Map(analyzedLines.map((line) => [line.id, line]));
    return analysis.lines.map((line) =>
      buildLineRecommendationDisplay(line, inputById.get(line.lineId)),
    );
  }, [analysis.lines, analyzedLines]);

  const [alertEmail, setAlertEmail] = React.useState("");
  const [alertNotice, setAlertNotice] = React.useState<string | null>(null);
  const [showMeterlineDetails, setShowMeterlineDetails] = React.useState(false);

  function handlePriceAlertPreview(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = alertEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setAlertNotice("Enter a valid email address.");
      return;
    }
    setAlertNotice(
      "Price-drop alert persistence is not connected yet — database lead capture and Resend email delivery are scheduled for the next milestone.",
    );
  }

  return (
    <section
      id="results"
      aria-labelledby="results-dashboard-heading"
      className="space-y-6 pt-2"
    >
      {/* Section Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-t border-[#e2e8f0] pt-8">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="emerald">Deterministic Cost Analysis</Badge>
            {analysis.pricingSnapshotDate ? (
              <Badge variant="neutral">
                Rates verified {analysis.pricingSnapshotDate}
              </Badge>
            ) : null}
            {isStale ? (
              <Badge variant="amber">Inputs modified — recalculate</Badge>
            ) : null}
          </div>
          <h2
            id="results-dashboard-heading"
            className="text-2xl font-extrabold tracking-tight text-[#0b1220] sm:text-3xl"
          >
            Your LLM Cost Optimization Report
          </h2>
          <p className="text-sm text-[#475569]">
            Computed from verified per-token provider pricing in{" "}
            <span className="font-mono text-xs text-[#334155]">
              engine v{analysis.engineVersion ?? "1.0.0"}
            </span>
            . Zero LLM arithmetic.
          </p>
        </div>

        {isStale ? (
          <Button
            type="button"
            variant="secondary"
            size="md"
            disabled={!canRecalculate}
            onClick={onRecalculate}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Recalculate Results
          </Button>
        ) : null}
      </div>

      {/* Headline KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-[#cbd5e1] bg-white">
          <CardContent className="p-5">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#64748b]">
              Current Monthly Spend
            </p>
            <p className="mt-2 font-mono text-2xl font-extrabold tabular-nums text-[#0b1220] sm:text-3xl">
              {formatUsd(analysis.currentMonthlySpendUsd)}
            </p>
            <p className="mt-1 text-xs text-[#64748b]">
              Uncached, synchronous list rates
            </p>
          </CardContent>
        </Card>

        <Card className="border-[#cbd5e1] bg-white">
          <CardContent className="p-5">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#64748b]">
              Optimized Monthly Spend
            </p>
            <p className="mt-2 font-mono text-2xl font-extrabold tabular-nums text-[#0b1220] sm:text-3xl">
              {formatUsd(analysis.optimisedMonthlySpendUsd)}
            </p>
            <p className="mt-1 text-xs text-[#64748b]">
              After levers &amp; 20% committed discount
            </p>
          </CardContent>
        </Card>

        <Card className="border-[#a7f3d0] bg-[#ecfdf5]">
          <CardContent className="p-5">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#065f46]">
              Monthly Savings
            </p>
            <p className="mt-2 font-mono text-2xl font-extrabold tabular-nums text-[#047857] sm:text-3xl">
              {formatUsd(analysis.monthlySavingsUsd)}
            </p>
            <p className="mt-1 flex items-center gap-1 text-xs font-medium text-[#065f46]">
              <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
              {outcome.savingsPercentOfSpend.toFixed(1)}% below current bill
            </p>
          </CardContent>
        </Card>

        <Card className="border-[#0b1220] bg-[#0b1220] text-white">
          <CardContent className="p-5">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#94a3b8]">
              Annual Savings
            </p>
            <p className="mt-2 font-mono text-2xl font-extrabold tabular-nums text-[#34d399] sm:text-3xl">
              {formatUsd(analysis.annualSavingsUsd)}
            </p>
            <p className="mt-1 text-xs text-[#cbd5e1]">
              12× monthly net projection
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Conditional Offer: High Savings (> $1,000/month) */}
      {outcome.showMeterlineOffer ? (
        <Card className="border-[#047857] bg-[#0b1220] text-white">
          <CardContent className="flex flex-col justify-between gap-5 p-6 lg:flex-row lg:items-center">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge className="border-[#34d399]/40 bg-[#047857]/30 text-[#a7f3d0]">
                  <Zap className="h-3 w-3" aria-hidden="true" />
                  High-Impact Opportunity (&gt; $1,000/mo)
                </Badge>
              </div>
              <h3 className="text-xl font-bold tracking-tight text-white">
                Capture {formatUsd(analysis.monthlySavingsUsd)}/mo with Meterline
              </h3>
              <p className="max-w-2xl text-sm leading-relaxed text-[#cbd5e1]">
                Your workload qualifies for Meterline&apos;s smart routing
                gateway and flat{" "}
                <strong className="text-white">
                  20% committed-capacity discount
                </strong>
                , contributing{" "}
                <span className="font-mono font-semibold text-[#34d399] tabular-nums">
                  {formatUsd(analysis.meterlineCommittedSavingsUsd)}/mo
                </span>{" "}
                in additional savings on top of{" "}
                <span className="font-mono font-semibold text-white tabular-nums">
                  {formatUsd(outcome.listOptimizationSavingsUsd)}/mo
                </span>{" "}
                in list-price optimizations.
              </p>
            </div>

            <div className="flex shrink-0 flex-col items-stretch gap-2 sm:items-end">
              <Button
                type="button"
                variant="secondary"
                size="lg"
                onClick={() => setShowMeterlineDetails((prev) => !prev)}
              >
                {showMeterlineDetails
                  ? "Hide Offer Details"
                  : "Review Committed Offer"}
              </Button>
              <span className="text-xs text-[#94a3b8]">
                Booking &amp; lead capture endpoint pending next milestone.
              </span>
            </div>
          </CardContent>

          {showMeterlineDetails ? (
            <div className="border-t border-white/10 bg-white/5 px-6 py-4 text-xs leading-relaxed text-[#cbd5e1]">
              <p>
                <strong className="text-white">How this is computed:</strong>{" "}
                Meterline&apos;s flat 20% committed-capacity discount is applied
                last to post-downgrade, post-cache, post-batch, post-routing
                spend. It is never applied to list rates you already replaced.
                Direct booking / lead storage is not yet enabled in this build.
              </p>
            </div>
          ) : null}
        </Card>
      ) : null}

      {/* Conditional Honest Messaging: Zero Spend / Already Efficient / < $50/month */}
      {outcome.showPriceAlertAlternative ? (
        <Card className="border-[#cbd5e1] bg-[#f8fafc]">
          <CardContent className="space-y-4 p-6">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#ecfdf5] text-[#047857]">
                {outcome.isZeroSpend ? (
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                )}
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-[#0b1220]">
                  {outcome.isZeroSpend
                    ? "Zero monthly spend — no savings to estimate"
                    : outcome.isAlreadyEfficient
                      ? "Your model and configuration are already cost-optimal"
                      : "Your projected savings are under $50/month"}
                </h3>
                <p className="text-sm leading-relaxed text-[#475569]">
                  {outcome.isZeroSpend
                    ? "Increase monthly requests above zero on any workload line to see verified per-token cost projections."
                    : outcome.isAlreadyEfficient
                      ? `We won't invent savings. Model downgrade, caching, batching, and routing yield $0.00/mo on your current setup.${
                          outcome.committedCapacitySavingsUsd > 0
                            ? ` The ${formatUsd(outcome.committedCapacitySavingsUsd)}/mo shown above comes strictly from Meterline's flat 20% committed-capacity discount.`
                            : ""
                        }`
                      : `At ${formatUsd(analysis.monthlySavingsUsd)}/mo total savings, migrating models or engineering a routing layer likely isn't worth the switching cost today. We'd rather tell you honestly than inflate the numbers.`}
                </p>
              </div>
            </div>

            <form
              onSubmit={handlePriceAlertPreview}
              className="flex flex-col gap-3 rounded-lg border border-[#e2e8f0] bg-white p-4 sm:flex-row sm:items-end"
            >
              <div className="flex-1 space-y-1.5">
                <Label
                  htmlFor="price-alert-email"
                  className="flex items-center gap-1.5"
                >
                  <Bell className="h-3.5 w-3.5 text-[#047857]" aria-hidden="true" />
                  Tell me when prices drop for my stack
                </Label>
                <Input
                  id="price-alert-email"
                  type="email"
                  placeholder="you@company.com"
                  value={alertEmail}
                  onChange={(e) => {
                    setAlertEmail(e.target.value);
                    setAlertNotice(null);
                  }}
                />
              </div>
              <Button type="submit" variant="outline" size="md">
                Notify Me (Preview)
              </Button>
            </form>
            {alertNotice ? (
              <p
                role="status"
                className="text-xs font-medium text-[#92400e]"
              >
                {alertNotice}
              </p>
            ) : (
              <p className="text-xs text-[#64748b]">
                Note: Live email storage and automated price-drop notifications
                are not yet connected in this build.
              </p>
            )}
          </CardContent>
        </Card>
      ) : null}

      {/* Lever Contribution Chart */}
      <LeverContributionChart
        levers={analysis.levers}
        currentMonthlySpendUsd={analysis.currentMonthlySpendUsd}
        monthlySavingsUsd={analysis.monthlySavingsUsd}
      />

      {/* Per-Line Recommendations & Top 3 Options */}
      <div className="space-y-4">
        <div className="space-y-1">
          <h3 className="text-xl font-bold tracking-tight text-[#0b1220]">
            Per-Line Breakdown &amp; Model Options ({lineDisplays.length})
          </h3>
          <p className="text-sm text-[#475569]">
            Comparing your current model against the cheapest qualifying
            alternative meeting each line&apos;s task type and quality floor.
          </p>
        </div>

        <div className="space-y-5">
          {lineDisplays.map((item, idx) => (
            <LineRecommendationCard
              key={item.line.lineId}
              item={item}
              index={idx}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
