import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

export enum CommandType {
  /** Le moniteur prend une mesure immédiatement. */
  MEASURE_NOW = 'MEASURE_NOW',
  /** Change la période d'envoi : params.seconds (1 à 60). */
  SET_INTERVAL = 'SET_INTERVAL',
}

/**
 * PENDING → SENT (PUBACK du broker) → ACKNOWLEDGED | REJECTED (réponse du moniteur).
 * SENT veut dire « le broker l'a », pas « le moniteur l'a appliquée » : seul l'accusé du moniteur le prouve.
 */
export enum CommandStatus {
  PENDING = 'PENDING',
  SENT = 'SENT',
  ACKNOWLEDGED = 'ACKNOWLEDGED',
  REJECTED = 'REJECTED',
}

@Entity({ name: 'monitor_commands' })
@Index('idx_monitor_commands_device_time', ['deviceId', 'createdAt'])
export class MonitorCommand {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'device_id', type: 'varchar', length: 64 })
  deviceId: string;

  @Column({ type: 'enum', enum: CommandType, enumName: 'command_type' })
  type: CommandType;

  @Column({ type: 'jsonb', default: () => `'{}'` })
  params: Record<string, unknown>;

  @Column({ type: 'enum', enum: CommandStatus, enumName: 'command_status', default: CommandStatus.PENDING })
  status: CommandStatus;

  @Column({ name: 'requested_by', type: 'varchar', length: 100 })
  requestedBy: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @Column({ name: 'sent_at', type: 'timestamptz', nullable: true })
  sentAt: Date | null;

  @Column({ name: 'answered_at', type: 'timestamptz', nullable: true })
  answeredAt: Date | null;

  @Column({ type: 'text', nullable: true })
  reason: string | null;
}