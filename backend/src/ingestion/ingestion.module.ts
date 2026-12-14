import { Module } from '@nestjs/common';
import { MeasurementsModule } from '../measurements/measurements.module.js';
import { MqttIngestionService } from './mqtt-ingestion.service.js';

@Module({
  imports: [MeasurementsModule],
  providers: [MqttIngestionService],
})
export class IngestionModule {}