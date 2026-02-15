"use client";

import { RiskAssessment, riskColor } from "@/lib/risk";

interface RiskPanelProps {
  assessment: RiskAssessment | null;
}

export default function RiskPanel({ assessment }: RiskPanelProps) {
  if (!assessment) {
    return (
      <div className="card-glow p-5 text-center">
        <div className="text-slate-500 text-sm">No risk data yet. Monitor transactions to generate risk assessment.</div>
      </div>
    );
  }

  const color = riskColor(assessment.level);

  return (
    <div className="space-y-4">
      {/* Score display */}
      <div className="card-glow p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display font-semibold">Risk Assessment</h3>
          <span
            className="text-xs font-mono font-bold px-3 py-1 rounded-full"
            style={{ color, backgroundColor: `${color}20`, border: `1px solid ${color}40` }}
          >
            {assessment.level.toUpperCase()}
          </span>
        </div>

        {/* Score bar */}
        <div className="mb-4">
          <div className="flex items-end gap-2 mb-2">
            <span className="text-4xl font-display font-bold" style={{ color }}>
              {assessment.totalScore}
            </span>
            <span className="text-slate-500 text-sm mb-1">/ 100</span>
          </div>
          <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{
                width: `${assessment.totalScore}%`,
                backgroundColor: color,
              }}
            />
          </div>
        </div>

        {/* Factors */}
        {assessment.factors.length > 0 ? (
          <div className="space-y-2">
            <div className="text-xs font-mono text-slate-500 uppercase tracking-wider mb-2">Risk Factors</div>
            {assessment.factors.map((factor, i) => (
              <div
                key={i}
                className="flex items-start gap-2 p-2.5 rounded-lg bg-slate-800/50 border border-slate-700/30"
              >
                <span
                  className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded shrink-0 mt-0.5"
                  style={{
                    color: riskColor(factor.severity),
                    backgroundColor: `${riskColor(factor.severity)}15`,
                    border: `1px solid ${riskColor(factor.severity)}30`,
                  }}
                >
                  +{factor.score}
                </span>
                <span className="text-xs text-slate-300 leading-relaxed">{factor.reason}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-xs text-slate-500">No risk factors detected</div>
        )}
      </div>
    </div>
  );
}
