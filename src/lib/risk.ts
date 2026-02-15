export interface RiskFactor {
  reason: string;
  score: number;
  severity: "critical" | "high" | "medium" | "low";
}

export interface RiskAssessment {
  totalScore: number;
  level: "critical" | "high" | "medium" | "low" | "safe";
  factors: RiskFactor[];
}

interface TxSummary {
  method: string;
  isUnlimitedApproval?: boolean;
  spenderKnown?: boolean;
  timestamp: number;
}

/**
 * Calculate risk score for a set of transactions in a session.
 * Score 0-100.
 */
export function calculateRisk(txSummaries: TxSummary[]): RiskAssessment {
  const factors: RiskFactor[] = [];

  // Count active approvals
  let activeApprovals = 0;
  let hasUnlimited = false;
  let hasUnknownSpender = false;
  let lastApprovalTs = 0;
  let hasTransferAfterApproval = false;

  for (const tx of txSummaries) {
    if (tx.method === "approve") {
      activeApprovals++;
      if (tx.isUnlimitedApproval) hasUnlimited = true;
      if (!tx.spenderKnown) hasUnknownSpender = true;
      lastApprovalTs = Math.max(lastApprovalTs, tx.timestamp);
    }

    if (
      (tx.method === "transfer" || tx.method === "transferFrom") &&
      lastApprovalTs > 0 &&
      tx.timestamp - lastApprovalTs < 120_000 // within 2 minutes
    ) {
      hasTransferAfterApproval = true;
    }
  }

  // Unlimited approval +70
  if (hasUnlimited) {
    factors.push({
      reason: "Unlimited (MAX_UINT256) token approval detected – spender can drain entire balance at any time",
      score: 70,
      severity: "critical",
    });
  }

  // Unknown spender +30
  if (hasUnknownSpender) {
    factors.push({
      reason: "Approval granted to unknown/unlabeled spender address",
      score: 30,
      severity: "high",
    });
  }

  // >3 active approvals +20
  if (activeApprovals > 3) {
    factors.push({
      reason: `${activeApprovals} active approvals detected in session – high exposure surface`,
      score: 20,
      severity: "medium",
    });
  }

  // Immediate drain heuristic +50
  if (hasTransferAfterApproval) {
    factors.push({
      reason: "Transfer detected within 2 minutes of approval – possible immediate drain pattern",
      score: 50,
      severity: "critical",
    });
  }

  const totalScore = Math.min(100, factors.reduce((sum, f) => sum + f.score, 0));

  let level: RiskAssessment["level"] = "safe";
  if (totalScore >= 80) level = "critical";
  else if (totalScore >= 60) level = "high";
  else if (totalScore >= 30) level = "medium";
  else if (totalScore >= 10) level = "low";

  return { totalScore, level, factors };
}

/**
 * Risk level color mapping.
 */
export function riskColor(level: RiskAssessment["level"]): string {
  switch (level) {
    case "critical": return "#ff3366";
    case "high": return "#ff6644";
    case "medium": return "#ffcc00";
    case "low": return "#66ccff";
    case "safe": return "#00ff88";
  }
}
