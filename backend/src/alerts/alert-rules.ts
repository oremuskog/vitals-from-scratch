import { VitalSign, VITAL_SIGN_META } from '../measurements/vital-sign.js';

export enum AlertSeverity {
  WARNING = 'WARNING',
  CRITICAL = 'CRITICAL',
}

export interface AlertDecision {
  severity: AlertSeverity;
  message: string;
}

interface Threshold {
  criticalBelow?: number;
  criticalAbove?: number;
  warningBelow?: number;
  warningAbove?: number;
}

/**
 * Seuils PÉDAGOGIQUES pour un adulte au repos — ils servent à l'entraînement,
 * ce ne sont PAS des valeurs cliniques validées.
 */
export const THRESHOLDS: Record<VitalSign, Threshold> = {
  [VitalSign.SPO2]: { criticalBelow: 90, warningBelow: 94 },
  [VitalSign.TEMPERATURE]: { criticalBelow: 35, criticalAbove: 39.5, warningAbove: 38 },
  [VitalSign.HEART_RATE]: { criticalBelow: 40, criticalAbove: 140, warningBelow: 50, warningAbove: 120 },
};

/** Fonction pure : facile à tester, aucune dépendance à la base ou au framework. */
export function evaluateMeasurement(sign: VitalSign, value: number): AlertDecision | null {
  const t = THRESHOLDS[sign];
  const { label, unit } = VITAL_SIGN_META[sign];
  const describe = (direction: string, limit: number) =>
    `${label} ${direction} : ${value} ${unit} (seuil ${limit} ${unit})`;

  if (t.criticalBelow !== undefined && value < t.criticalBelow)
    return { severity: AlertSeverity.CRITICAL, message: describe('critique basse', t.criticalBelow) };
  if (t.criticalAbove !== undefined && value > t.criticalAbove)
    return { severity: AlertSeverity.CRITICAL, message: describe('critique haute', t.criticalAbove) };
  if (t.warningBelow !== undefined && value < t.warningBelow)
    return { severity: AlertSeverity.WARNING, message: describe('basse', t.warningBelow) };
  if (t.warningAbove !== undefined && value > t.warningAbove)
    return { severity: AlertSeverity.WARNING, message: describe('haute', t.warningAbove) };
  return null;
}