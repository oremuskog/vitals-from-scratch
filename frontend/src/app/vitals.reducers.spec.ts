import { applyAlertAcknowledged, applyAlertCreated, applyCommand, applyCommandUpdated, applyMeasurement } from './vitals.reducers';
import { AlertCreatedData, EventEnvelope, MeasurementRecordedData } from './models';

const alertEvent: EventEnvelope<AlertCreatedData> = {
  id: 'evt-1', type: 'alert.created', version: 1, occurredAt: '2026-12-09T08:00:00Z',
  data: { alertId: 'a1', measurementId: 'm1', patientId: 'P1', sign: 'SPO2', value: 86, severity: 'CRITICAL',
          message: 'SpO2 basse', createdAt: '2026-12-09T08:00:00Z' },
};

const measurement = (value: number, measuredAt: string): EventEnvelope<MeasurementRecordedData> => ({
  id: `evt-${measuredAt}`, type: 'measurement.recorded', version: 1, occurredAt: measuredAt,
  data: { measurementId: `m-${measuredAt}`, patientId: 'P1', deviceId: 'MON-01', sign: 'SPO2', value, unit: '%', measuredAt },
});

describe('vitals reducers', () => {
  it('ajoute une alerte, et ignore un doublon du même événement', () => {
    const once = applyAlertCreated([], alertEvent);
    const twice = applyAlertCreated(once, alertEvent);
    expect(once).toHaveLength(1);
    expect(twice).toBe(once);
  });

  it("retire l'alerte acquittée", () => {
    const list = applyAlertCreated([], alertEvent);
    const ack = { id: 'evt-2', type: 'alert.acknowledged', version: 1, occurredAt: '', data: { alertId: 'a1', acknowledgedBy: 'X', acknowledgedAt: '' } };
    expect(applyAlertAcknowledged(list, ack)).toHaveLength(0);
  });

  it("une mesure ancienne arrivée en retard n'écrase pas la plus récente", () => {
    let latest = applyMeasurement({}, measurement(80, '2026-12-09T08:05:00Z'));
    latest = applyMeasurement(latest, measurement(60, '2026-12-09T08:01:00Z'));
    expect(latest['P1'].SPO2?.value).toBe(80);
  });

  it("une commande ne revient pas en arrière si la réponse HTTP arrive après l'accusé", () => {
    const pending = { id: 'c1', deviceId: 'MON-01', type: 'MEASURE_NOW' as const, params: {}, status: 'PENDING' as const, reason: null };
    const ack = { id: 'e1', type: 'command.updated', version: 1, occurredAt: '',
      data: { commandId: 'c1', deviceId: 'MON-01', type: 'MEASURE_NOW' as const, status: 'ACKNOWLEDGED' as const, reason: null } };
    let latest = applyCommandUpdated({ 'MON-01': pending }, ack);
    latest = applyCommand(latest, pending); // réponse HTTP tardive
    expect(latest['MON-01'].status).toBe('ACKNOWLEDGED');
  });
});