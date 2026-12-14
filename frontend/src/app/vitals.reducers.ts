import { Alert, AlertAcknowledgedData, AlertCreatedData, CommandStatus, CommandUpdatedData, EventEnvelope, MeasurementRecordedData, MonitorCommand, VitalSign } from './models';

export type LatestVitals = Record<string, Partial<Record<VitalSign, MeasurementRecordedData>>>;

/** Fonctions pures : faciles à tester, et idempotentes (un événement reçu deux fois ne change rien). */
export function applyAlertCreated(alerts: Alert[], event: EventEnvelope<AlertCreatedData>): Alert[] {
  const d = event.data;
  if (alerts.some((a) => a.id === d.alertId)) return alerts;
  const alert: Alert = {
    id: d.alertId,
    measurementId: d.measurementId,
    patientId: d.patientId,
    sign: d.sign,
    value: d.value,
    severity: d.severity,
    message: d.message,
    createdAt: d.createdAt,
    acknowledgedAt: null,
    acknowledgedBy: null,
  };
  return [alert, ...alerts];
}

export function applyAlertAcknowledged(alerts: Alert[], event: EventEnvelope<AlertAcknowledgedData>): Alert[] {
  return alerts.filter((a) => a.id !== event.data.alertId);
}

export function applyMeasurement(latest: LatestVitals, event: EventEnvelope<MeasurementRecordedData>): LatestVitals {
  const m = event.data;
  const current = latest[m.patientId]?.[m.sign];
  // Synchronisation différée : une mesure ancienne arrivée en retard ne doit pas écraser une plus récente.
  if (current && current.measuredAt >= m.measuredAt) return latest;
  return { ...latest, [m.patientId]: { ...latest[m.patientId], [m.sign]: m } };
}

/** Dernière commande connue par moniteur. */
export type LatestCommands = Record<string, MonitorCommand>;

const STATUS_RANK: Record<CommandStatus, number> = { PENDING: 0, SENT: 1, ACKNOWLEDGED: 2, REJECTED: 2 };

/**
 * Les événements peuvent arriver dans le désordre (réponse HTTP après l'événement « appliquée »).
 * On ne revient jamais en arrière dans le cycle de vie d'une même commande.
 */
export function applyCommand(latest: LatestCommands, command: MonitorCommand): LatestCommands {
  const current = latest[command.deviceId];
  if (current?.id === command.id && STATUS_RANK[current.status] >= STATUS_RANK[command.status]) return latest;
  return { ...latest, [command.deviceId]: command };
}

export function applyCommandUpdated(latest: LatestCommands, event: EventEnvelope<CommandUpdatedData>): LatestCommands {
  const d = event.data;
  const current = latest[d.deviceId];
  if (current && current.id !== d.commandId) return latest; // événement d'une commande plus ancienne
  return applyCommand(latest, { id: d.commandId, deviceId: d.deviceId, type: d.type, params: current?.params ?? {}, status: d.status, reason: d.reason });
}