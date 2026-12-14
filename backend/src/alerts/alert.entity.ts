import { Column, CreateDateColumn, Entity, Index, JoinColumn, OneToOne, PrimaryGeneratedColumn } from 'typeorm';
import { numericTransformer } from '../common/numeric.transformer.js';
import { Measurement } from '../measurements/measurement.entity.js';
import { VitalSign } from '../measurements/vital-sign.js';
import { AlertSeverity } from './alert-rules.js';

@Entity({ name: 'alerts' })
@Index('idx_alerts_open', ['createdAt'], { where: 'acknowledged_at IS NULL' })
export class Alert {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @OneToOne(() => Measurement, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'measurement_id' })
  measurement: Measurement;

  @Column({ name: 'measurement_id', type: 'uuid', unique: true })
  measurementId: string;

  @Column({ name: 'patient_id', type: 'varchar', length: 64 })
  patientId: string;

  @Column({ type: 'enum', enum: VitalSign, enumName: 'vital_sign' })
  sign: VitalSign;

  @Column({ type: 'numeric', precision: 6, scale: 2, transformer: numericTransformer })
  value: number;

  @Column({ type: 'enum', enum: AlertSeverity, enumName: 'alert_severity' })
  severity: AlertSeverity;

  @Column({ type: 'varchar', length: 255 })
  message: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @Column({ name: 'acknowledged_at', type: 'timestamptz', nullable: true })
  acknowledgedAt: Date | null;

  @Column({ name: 'acknowledged_by', type: 'varchar', length: 100, nullable: true })
  acknowledgedBy: string | null;
}