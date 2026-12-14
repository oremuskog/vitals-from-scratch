import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, IsNull } from 'typeorm';
import { addOutboxEvent } from '../outbox/add-outbox-event.js';
import { Alert } from './alert.entity.js';

@Injectable()
export class AlertsService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  list(status: 'open' | 'all', patientId?: string): Promise<Alert[]> {
    return this.dataSource.getRepository(Alert).find({
      where: {
        ...(status === 'open' ? { acknowledgedAt: IsNull() } : {}),
        ...(patientId ? { patientId } : {}),
      },
      order: { createdAt: 'DESC' },
      take: 200,
    });
  }

  /** Acquittement idempotent : acquitter deux fois ne change rien et ne republie pas d'événement. */
  async acknowledge(id: string, by: string): Promise<Alert> {
    return this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(Alert);
      const alert = await repo.findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!alert) throw new NotFoundException(`Alerte ${id} introuvable`);
      if (alert.acknowledgedAt) return alert;

      alert.acknowledgedAt = new Date();
      alert.acknowledgedBy = by;
      await repo.save(alert);
      await addOutboxEvent(manager, 'alert.acknowledged', {
        alertId: alert.id,
        acknowledgedBy: by,
        acknowledgedAt: alert.acknowledgedAt.toISOString(),
      });
      return alert;
    });
  }
}
