import { Alert } from './models';

export type AlarmLevel = 'HIGH' | 'MEDIUM' | 'NONE';

/** Niveau sonore à jouer : la pire alerte non acquittée l'emporte. Fonction pure, testée à part. */
export function alarmLevel(alerts: readonly Alert[]): AlarmLevel {
  if (alerts.some((a) => a.severity === 'CRITICAL' && !a.acknowledgedAt)) return 'HIGH';
  if (alerts.some((a) => a.severity === 'WARNING' && !a.acknowledgedAt)) return 'MEDIUM';
  return 'NONE';
}

/**
 * Motifs sonores inspirés de la norme IEC 60601-1-8 (alarmes médicales) :
 * priorité haute = salve rapide de notes aiguës, répétée souvent ; priorité moyenne = 3 notes, plus espacées.
 */
export const ALARM_PATTERNS: Record<Exclude<AlarmLevel, 'NONE'>, { frequency: number; beeps: number; beepMs: number; gapMs: number; repeatMs: number }> = {
  HIGH: { frequency: 880, beeps: 5, beepMs: 120, gapMs: 80, repeatMs: 2500 },
  MEDIUM: { frequency: 660, beeps: 3, beepMs: 180, gapMs: 120, repeatMs: 6000 },
};