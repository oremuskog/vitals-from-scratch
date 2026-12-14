import { IsDateString, IsEnum, IsNumber, IsString, Length, Matches } from 'class-validator';
import { VitalSign } from '../vital-sign.js';

/** Mesure validée, prête à être enregistrée. */
export class CreateMeasurementDto {
  @IsString()
  @Length(1, 64)
  patientId: string;

  @IsString()
  @Length(1, 64)
  deviceId: string;

  @IsEnum(VitalSign)
  sign: VitalSign;

  @IsNumber({ allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 })
  value: number;

  @IsDateString()
  measuredAt: string;

  /** Identifiant unique de la mesure, généré par le moniteur : la clé d'idempotence. */
  @IsString()
  @Length(1, 128)
  @Matches(/^[A-Za-z0-9._:-]+$/)
  idempotencyKey: string;
}