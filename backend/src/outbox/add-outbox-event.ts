import { EntityManager } from 'typeorm';
import { OutboxEvent } from './outbox-event.entity.js';

/** Écrit un événement dans l'outbox, dans la transaction passée en paramètre. */
export async function addOutboxEvent(
  manager: EntityManager,
  type: string,
  payload: Record<string, unknown>,
  version = 1,
): Promise<void> {
  const repo = manager.getRepository(OutboxEvent);
  await repo.save(repo.create({ type, version, payload }));
}