export type VitalSign = 'SPO2' | 'TEMPERATURE' | 'HEART_RATE';
export type Severity = 'WARNING' | 'CRITICAL';

export interface Alert {
  id: string;
  measurementId: string;
  patientId: string;
  sign: VitalSign;
  value: number;
  severity: Severity;
  message: string;
  createdAt: string;
  acknowledgedAt: string | null;
  acknowledgedBy: string | null;
}

/** Enveloppe versionnée publiée par le back-end (pattern outbox). */
export interface EventEnvelope<T> {
  id: string;
  type: string;
  version: number;
  occurredAt: string;
  data: T;
}

export interface AlertCreatedData {
  alertId: string;
  measurementId: string;
  patientId: string;
  sign: VitalSign;
  value: number;
  severity: Severity;
  message: string;
  createdAt: string;
}

export interface AlertAcknowledgedData {
  alertId: string;
  acknowledgedBy: string;
  acknowledgedAt: string;
}

export interface MeasurementRecordedData {
  measurementId: string;
  patientId: string;
  deviceId: string;
  sign: VitalSign;
  value: number;
  unit: string;
  measuredAt: string;
}

export type CommandType = 'MEASURE_NOW' | 'SET_INTERVAL';
export type CommandStatus = 'PENDING' | 'SENT' | 'ACKNOWLEDGED' | 'REJECTED';

export interface MonitorCommand {
  id: string;
  deviceId: string;
  type: CommandType;
  params: { seconds?: number };
  status: CommandStatus;
  reason: string | null;
}

export interface CommandUpdatedData {
  commandId: string;
  deviceId: string;
  type: CommandType;
  status: CommandStatus;
  reason: string | null;
}

export const COMMAND_STATUS_LABELS: Record<CommandStatus, string> = {
  PENDING: 'en attente',
  SENT: 'envoyée',
  ACKNOWLEDGED: 'appliquée',
  REJECTED: 'refusée',
};

export const SIGN_LABELS: Record<VitalSign, string> = {
  SPO2: 'SpO₂',
  TEMPERATURE: 'Temp.',
  HEART_RATE: 'FC',
};
