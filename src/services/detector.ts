import { Transaction, Anomaly, TransactionStatus } from '../types';

// Approximate USD value of one unit of each simulated currency. Thresholds below are
// in USD, so amounts are converted first; otherwise a 5,000 JPY (~$33) payment would
// be treated like $5,000 and blocked as critical.
const USD_PER_UNIT: Record<string, number> = {
  USD: 1,
  EUR: 1.08,
  GBP: 1.27,
  JPY: 0.0067
};

export const toUsd = (amount: number, currency: string): number =>
  amount * (USD_PER_UNIT[currency] ?? 1);

export const detectAnomalies = (transaction: Transaction, history: Transaction[]): Anomaly[] => {
  const anomalies: Anomaly[] = [];

  // 1. High Amount Check (thresholds in USD)
  const amountUsd = toUsd(transaction.amount, transaction.currency);
  if (amountUsd > 1000) {
    anomalies.push({
      id: `anom_${Math.random().toString(36).substring(2, 9)}`,
      transactionId: transaction.id,
      type: 'high_amount',
      severity: amountUsd > 4000 ? 'critical' : 'high',
      description: `Transaction amount ${transaction.amount} ${transaction.currency} (~$${Math.round(amountUsd)}) exceeds normal threshold.`,
      timestamp: Date.now()
    });
  }

  // 2. Rapid Frequency Check (Velocity)
  const userHistory = history.filter(tx => tx.userId === transaction.userId);
  const recentTx = userHistory.filter(tx => (Date.now() - tx.timestamp) < 60000); // last 1 minute
  
  if (recentTx.length > 3) {
    anomalies.push({
      id: `anom_${Math.random().toString(36).substring(2, 9)}`,
      transactionId: transaction.id,
      type: 'rapid_frequency',
      severity: 'medium',
      description: `User has ${recentTx.length} transactions in the last minute.`,
      timestamp: Date.now()
    });
  }

  // 3. Unusual Merchant
  if (transaction.merchant === 'Unknown Merchant' || transaction.merchant === 'Suspicious LLC') {
    anomalies.push({
      id: `anom_${Math.random().toString(36).substring(2, 9)}`,
      transactionId: transaction.id,
      type: 'category_mismatch',
      severity: 'medium',
      description: `Transaction with high-risk merchant: ${transaction.merchant}`,
      timestamp: Date.now()
    });
  }

  return anomalies;
};

export const calculateRiskScore = (anomalies: Anomaly[]): number => {
  if (anomalies.length === 0) return Math.floor(Math.random() * 10);
  
  const severityWeights = {
    low: 10,
    medium: 30,
    high: 60,
    critical: 90
  };

  const maxSeverity = anomalies.reduce((max, curr) => {
    return severityWeights[curr.severity] > severityWeights[max] ? curr.severity : max;
  }, 'low' as Anomaly['severity']);

  return severityWeights[maxSeverity] + (anomalies.length * 2);
};

/**
 * Decides a transaction's status from the rule-based anomalies and the ML risk score.
 * Critical rule hits or a very high model score block the transaction; any other
 * anomaly, or a high score (the dashboard's red band, above 70), flags it for review.
 */
export const deriveStatus = (anomalies: Anomaly[], riskScore: number): TransactionStatus => {
  if (anomalies.some(a => a.severity === 'critical') || riskScore >= 90) return 'blocked';
  if (anomalies.length > 0 || riskScore > 70) return 'flagged';
  return 'completed';
};
