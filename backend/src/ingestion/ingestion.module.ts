import { Module } from '@nestjs/common';
import { CommandsModule } from '../commands/commands.module.js';
import { MeasurementsModule } from '../measurements/measurements.module.js';
import { MqttIngestionService } from './mqtt-ingestion.service.js';

@Module({
  imports: [MeasurementsModule, CommandsModule],
  providers: [MqttIngestionService],
})
export class IngestionModule {}