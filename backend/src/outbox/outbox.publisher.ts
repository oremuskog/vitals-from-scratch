import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { EventEnvelope, OutboxEvent } from './outbox-event.entity.js';

/**
 * Lit l'outbox à intervalle régulier et diffuse les événements non publiés.
 * FOR UPDATE SKIP LOCKED : plusieurs instances du service peuvent tourner sans publier deux fois le même lot.
 * Livraison « au moins une fois » : les consommateurs doivent être idempotents (ils dédoublonnent sur `id`).
 */
@Injectable()
export class OutboxPublisher implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(OutboxPublisher.name);
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly events: EventEmitter2,
  ) {}

  onApplicationBootstrap() {
    const intervalMs = Number(process.env.OUTBOX_INTERVAL_MS ?? 300);
    this.timer = setInterval(() => void this.publishPending(), intervalMs);
  }

  onApplicationShutdown() {
    if (this.timer) clearInterval(this.timer);
  }

  async publishPending(batchSize = 100): Promise<number> {
    if (this.running) return 0;
    this.running = true;
    try {
      return await this.dataSource.transaction(async (manager) => {
        const pending = await manager
          .getRepository(OutboxEvent)
          .createQueryBuilder('e')
          .where('e.published_at IS NULL')
          .orderBy('e.occurred_at', 'ASC')
          .limit(batchSize)
          .setLock('pessimistic_write')
          .setOnLocked('skip_locked')
          .getMany();

        for (const event of pending) {
          const envelope: EventEnvelope = {
            id: event.id,
            type: event.type,
            version: event.version,
            occurredAt: event.occurredAt.toISOString(),
            data: event.payload,
          };
          try {
            await this.events.emitAsync(event.type, envelope);
            event.publishedAt = new Date();
          } catch (err) {
            this.logger.warn(`Échec de publication de ${event.type} ${event.id} : ${(err as Error).message}`);
          }
          event.attempts += 1;
        }
        if (pending.length) await manager.getRepository(OutboxEvent).save(pending);
        return pending.length;
      });
    } catch (err) {
      this.logger.error(`Outbox : ${(err as Error).message}`);
      return 0;
    } finally {
      this.running = false;
    }
  }
}
