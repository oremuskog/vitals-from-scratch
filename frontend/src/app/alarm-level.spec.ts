import { alarmLevel } from './alarm-level';
import { Alert } from './models';

const alert = (severity: Alert['severity'], acknowledgedAt: string | null = null): Alert => ({
  id: `${severity}-${acknowledgedAt}`, measurementId: 'm', patientId: 'P1', sign: 'SPO2', value: 88,
  severity, message: '', createdAt: '', acknowledgedAt, acknowledgedBy: null,
});

describe('alarmLevel', () => {
  it('silence quand il n\'y a aucune alerte', () => {
    expect(alarmLevel([])).toBe('NONE');
  });

  it('priorité moyenne pour un avertissement', () => {
    expect(alarmLevel([alert('WARNING')])).toBe('MEDIUM');
  });

  it('la pire alerte l\'emporte', () => {
    expect(alarmLevel([alert('WARNING'), alert('CRITICAL')])).toBe('HIGH');
  });

  it('ignore les alertes déjà acquittées', () => {
    expect(alarmLevel([alert('CRITICAL', '2026-12-12T08:00:00Z')])).toBe('NONE');
  });
});
