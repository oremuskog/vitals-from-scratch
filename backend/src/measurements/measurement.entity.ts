import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { numericTransformer } from '../common/numeric.transformer.js';
import { VitalSign } from './vital-sign.js';

@Entity({ name: 'measurements' })
@Index('idx_measurements_patient_time', ['patientId', 'measuredAt'])
export class Measurement {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'patient_id', type: 'varchar', length: 64 })
  patientId: string;

  @Column({ name: 'device_id', type: 'varchar', length: 64 })
  deviceId: string;

  @Column({ type: 'enum', enum: VitalSign, enumName: 'vital_sign' })
  sign: VitalSign;

  @Column({ type: 'numeric', precision: 6, scale: 2, transformer: numericTransformer })
  value: number;

  /** Instant de la mesure côté moniteur (peut être ancien si l'appareil était hors-ligne). */
  @Column({ name: 'measured_at', type: 'timestamptz' })
  measuredAt: Date;

  /** Instant de réception par le serveur. */
  @CreateDateColumn({ name: 'received_at', type: 'timestamptz' })
  receivedAt: Date;

  /** Clé fournie par l'appareil : garantit qu'un renvoi (synchronisation différée) ne crée pas de doublon. */
  @Column({ name: 'idempotency_key', type: 'varchar', length: 128, unique: true })
  idempotencyKey: string;
}