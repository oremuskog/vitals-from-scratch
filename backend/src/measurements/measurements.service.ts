import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { Alert } from '../alerts/alert.entity.js';
import { evaluateMeasurement } from '../alerts/alert-rules.js';
import { addOutboxEvent } from '../outbox/add-outbox-event.js';
import { CreateMeasurementDto } from './dto/create-measurement.dto.js';
import { Measurement } from './measurement.entity.js';
import { VITAL_SIGN_META } from './vital-sign.js';

export type IngestionOutcome = 'inserted' | 'duplicate';

@Injectable()
export class MeasurementsService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  /**
   * Enregistre une mesure dans UNE transaction :
   * mesure (idempotente) → évaluation des seuils → alerte éventuelle → événements dans l'outbox.
   */
  async ingest(dto: CreateMeasurementDto): Promise<IngestionOutcome> {
    this.assertPlausible(dto);

    return this.dataSource.transaction(async (manager) => {
      const measurement = await this.insertIfNew(manager, dto);
      if (!measurement) return 'duplicate';

      await addOutboxEvent(manager, 'measurement.recorded', {
        measurementId: measurement.id,
        patientId: measurement.patientId,
        deviceId: measurement.deviceId,
        sign: measurement.sign,
        value: measurement.value,
        unit: VITAL_SIGN_META[measurement.sign].unit,
        measuredAt: measurement.measuredAt.toISOString(),
      });

      const decision = evaluateMeasurement(measurement.sign, measurement.value);
      if (decision) {
        const repo = manager.getRepository(Alert);
        const alert = await repo.save(
          repo.create({
            measurementId: measurement.id,
            patientId: measurement.patientId,
            sign: measurement.sign,
            value: measurement.value,
            severity: decision.severity,
            message: decision.message,
          }),
        );
        await addOutboxEvent(manager, 'alert.created', {
          alertId: alert.id,
          measurementId: measurement.id,
          patientId: alert.patientId,
          sign: alert.sign,
          value: alert.value,
          severity: alert.severity,
          message: alert.message,
          measuredAt: measurement.measuredAt.toISOString(),
          createdAt: alert.createdAt.toISOString(),
        });
      }
      return 'inserted';
    });
  }

  /** INSERT … ON CONFLICT DO NOTHING : renvoie null si la mesure a déjà été reçue. */
  private async insertIfNew(manager: EntityManager, dto: CreateMeasurementDto): Promise<Measurement | null> {
    const insert = await manager
      .createQueryBuilder()
      .insert()
      .into(Measurement)
      .values({
        patientId: dto.patientId,
        deviceId: dto.deviceId,
        sign: dto.sign,
        value: dto.value,
        measuredAt: new Date(dto.measuredAt),
        idempotencyKey: dto.idempotencyKey,
      })
      .orIgnore()
      .returning(['id'])
      .execute();

    const id: string | undefined = insert.raw?.[0]?.id;
    return id ? manager.getRepository(Measurement).findOneByOrFail({ id }) : null;
  }

  /** Rejette les valeurs impossibles (capteur défaillant) avant toute écriture. */
  private assertPlausible(dto: CreateMeasurementDto) {
    const { min, max, unit } = VITAL_SIGN_META[dto.sign];
    if (dto.value < min || dto.value > max) {
      throw new BadRequestException(
        `Valeur impossible pour ${dto.sign} : ${dto.value} ${unit} (plage acceptée ${min}–${max}). Clé : ${dto.idempotencyKey}`,
      );
    }
    if (new Date(dto.measuredAt).getTime() > Date.now() + 5 * 60_000) {
      throw new BadRequestException(`Date de mesure dans le futur. Clé : ${dto.idempotencyKey}`);
    }
  }
}