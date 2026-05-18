export type MetricDirection = 'MIN' | 'MAX' | 'ZERO';
export type UomKind = 'NUMERIC' | 'PERCENT';
export type CheckInStatus = 'NOT_STARTED' | 'ON_TRACK' | 'COMPLETED';

export interface ParsedUnit {
  direction: MetricDirection;
  displayUnit: string;
  kind: UomKind;
}

/** Parse metric direction from key result unit (e.g. min|%, max|USD, zero|incidents). */
export function parseMetricFromUnit(unit: string): ParsedUnit {
  const trimmed = unit.trim();
  const lower = trimmed.toLowerCase();

  let direction: MetricDirection = 'MIN';
  let displayUnit = trimmed;

  if (lower.startsWith('max:') || lower.startsWith('max|')) {
    direction = 'MAX';
    displayUnit = trimmed.split(/[:|]/).slice(1).join(':') || trimmed;
  } else if (lower.startsWith('min:') || lower.startsWith('min|')) {
    direction = 'MIN';
    displayUnit = trimmed.split(/[:|]/).slice(1).join(':') || trimmed;
  } else if (lower.startsWith('zero:') || lower.startsWith('zero|')) {
    direction = 'ZERO';
    displayUnit = trimmed.split(/[:|]/).slice(1).join(':') || trimmed;
  }

  const kind: UomKind =
    displayUnit === '%' || displayUnit.toLowerCase().includes('percent') ? 'PERCENT' : 'NUMERIC';

  return { direction, displayUnit, kind };
}

/**
 * System-computed progress score (0–100).
 * - MIN: Achievement ÷ Target
 * - MAX: Target ÷ Achievement
 * - ZERO: Achievement === 0 → 100%, else 0%
 */
export function computeProgressScore(
  uomType: string,
  targetInput: unknown,
  achievementInput: unknown
): number {
  const target = parseFloat(String(targetInput)) || 0;
  const achievement = parseFloat(String(achievementInput)) || 0;
  if (target === 0) return 0;

  const normalizedUom = String(uomType).toUpperCase().trim();

  switch (normalizedUom) {
    case 'MIN':
      return Math.round((achievement / target) * 100);
    case 'MAX':
      return achievement === 0 ? 0 : Math.round((target / achievement) * 100);
    case 'ZERO':
      return achievement === 0 ? 100 : 0;
    default:
      return Math.round((achievement / target) * 100);
  }
}

export function resolveAchievementPercent(
  status: CheckInStatus,
  computedScore: number
): number {
  if (status === 'NOT_STARTED') return 0;
  if (status === 'COMPLETED') return 100;
  return computedScore;
}

export function computeGoalProgressPercent(
  keyResults: { targetValue: number; currentValue: number; unit: string }[],
  goalLevelAchievement?: number
): number {
  if (keyResults.length === 0) {
    const achievement = goalLevelAchievement ?? 0;
    return computeProgressScore('MIN', 100, achievement);
  }

  const scores = keyResults.map((kr) =>
    computeProgressScore(
      parseMetricFromUnit(kr.unit).direction,
      kr.targetValue,
      kr.currentValue
    )
  );

  return Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length);
}

export function getMetricDirectionLabel(direction: MetricDirection): string {
  switch (direction) {
    case 'MIN':
      return 'Min (higher is better)';
    case 'MAX':
      return 'Max (lower is better)';
    case 'ZERO':
      return 'Zero-based';
  }
}

export function getProgressFormulaHint(direction: MetricDirection): string {
  switch (direction) {
    case 'MIN':
      return 'Score = Achievement ÷ Target';
    case 'MAX':
      return 'Score = Target ÷ Achievement';
    case 'ZERO':
      return 'Score = 100% if Achievement is 0, else 0%';
  }
}
