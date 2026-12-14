import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CreateMeasurementDto } from '../measurements/dto/create-measurement.dto.js';
import { InvalidMessageError } from './invalid-message.error.js';

/**
 * Charge utile publiée par un moniteur sur `monitors/{deviceId}/vitals` :
 *   { "measurementId": "MON-01-b7f3-000042", "patientId": "PAT-0001",
 *     "sign": "SPO2", "value": 96, "measuredAt": "2026-12-12T08:00:00.000Z" }
 *
 * `measurementId` est généré par le moniteur et ne change pas en cas de renvoi :
 * c'est la clé d'idempotence (un compteur seul ne suffit pas : il repart à 0 au redémarrage de l'appareil).
 */
export function parseVitalsMessage(deviceId: string, payload: Buffer): CreateMeasurementDto {
  let raw: unknown;
  try {
    raw = JSON.parse(payload.toString('utf8'));
  } catch {
    throw new InvalidMessageError('JSON invalide');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new InvalidMessageError('Objet JSON attendu');
  }

  const { measurementId, patientId, sign, value, measuredAt } = raw as Record<string, unknown>;
  const dto = plainToInstance(CreateMeasurementDto, {
    patientId,
    deviceId, // vient du topic, pas du message : un moniteur ne peut pas parler au nom d'un autre
    sign,
    value,
    measuredAt,
    idempotencyKey: measurementId,
  });

  const errors = validateSync(dto, { whitelist: true, forbidUnknownValues: true });
  if (errors.length) {
    const details = errors.map((e) => `${e.property}: ${Object.values(e.constraints ?? {}).join(', ')}`).join(' ; ');
    throw new InvalidMessageError(`Message invalide (${details})`);
  }
  return dto;
}