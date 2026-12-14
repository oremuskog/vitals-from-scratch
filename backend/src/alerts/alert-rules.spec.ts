import { AlertSeverity, evaluateMeasurement } from './alert-rules.js';
import { VitalSign } from '../measurements/vital-sign.js';

describe('evaluateMeasurement', () => {
  it('ne déclenche rien pour une valeur normale', () => {
    expect(evaluateMeasurement(VitalSign.TEMPERATURE, 37)).toBeNull();
    expect(evaluateMeasurement(VitalSign.SPO2, 98)).toBeNull();
    expect(evaluateMeasurement(VitalSign.HEART_RATE, 75)).toBeNull();
  });

  it('déclenche un avertissement entre le seuil d’alerte et le seuil critique', () => {
    expect(evaluateMeasurement(VitalSign.SPO2, 92)?.severity).toBe(AlertSeverity.WARNING);
    expect(evaluateMeasurement(VitalSign.TEMPERATURE, 38.6)?.severity).toBe(AlertSeverity.WARNING);
    expect(evaluateMeasurement(VitalSign.HEART_RATE, 55)?.severity).toBe(AlertSeverity.WARNING);
  });

  it('déclenche une alerte critique au-delà du seuil critique', () => {
    const decision = evaluateMeasurement(VitalSign.SPO2, 85);
    expect(decision?.severity).toBe(AlertSeverity.CRITICAL);
    expect(decision?.message).toContain('85 %');
    expect(evaluateMeasurement(VitalSign.HEART_RATE, 145)?.severity).toBe(AlertSeverity.CRITICAL);
  });

  it('traite les seuils comme des bornes strictes', () => {
    expect(evaluateMeasurement(VitalSign.SPO2, 90)?.severity).toBe(AlertSeverity.WARNING);
    expect(evaluateMeasurement(VitalSign.SPO2, 94)).toBeNull();
    expect(evaluateMeasurement(VitalSign.TEMPERATURE, 39.5)?.severity).toBe(AlertSeverity.WARNING);
    expect(evaluateMeasurement(VitalSign.TEMPERATURE, 39.6)?.severity).toBe(AlertSeverity.CRITICAL);
    expect(evaluateMeasurement(VitalSign.HEART_RATE, 40)?.severity).toBe(AlertSeverity.WARNING);
    expect(evaluateMeasurement(VitalSign.HEART_RATE, 140)?.severity).toBe(AlertSeverity.WARNING);
    expect(evaluateMeasurement(VitalSign.HEART_RATE, 141)?.severity).toBe(AlertSeverity.CRITICAL);
  });
});