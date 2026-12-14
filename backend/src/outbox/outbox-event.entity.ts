import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/**
 * Pattern « outbox » : l'événement est écrit dans la MÊME transaction que les données métier.
 * Un publieur le diffuse ensuite. Résultat : jamais d'alerte enregistrée sans événement,
 * ni d'événement publié pour une alerte qui n'existe pas.
 */
@Entity({ name: 'outbox_events' })
@Index('idx_outbox_unpublished', ['occurredAt'], { where: 'published_at IS NULL' })
export class OutboxEvent {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 100 })
  type: string;

  /** Version du contrat : on l'incrémente si la forme de `payload` change de façon incompatible. */
  @Column({ type: 'int', default: 1 })
  version: number;

  @Column({ type: 'jsonb' })
  payload: Record<string, unknown>;

  @CreateDateColumn({ name: 'occurred_at', type: 'timestamptz' })
  occurredAt: Date;

  @Column({ name: 'published_at', type: 'timestamptz', nullable: true })
  publishedAt: Date | null;

  @Column({ type: 'int', default: 0 })
  attempts: number;
}

/** Enveloppe commune à tous les événements diffusés (contrat versionné). */
export interface EventEnvelope<T = Record<string, unknown>> {
  id: string;
  type: string;
  version: number;
  occurredAt: string;
  data: T;
}